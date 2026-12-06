package com.github.f462.klockin

import android.Manifest
import android.annotation.SuppressLint
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.bluetooth.BluetoothAdapter
import android.bluetooth.BluetoothManager
import android.bluetooth.BluetoothServerSocket
import android.bluetooth.BluetoothSocket
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.pm.PackageManager
import android.content.pm.ServiceInfo
import android.os.Build
import android.os.IBinder
import androidx.core.app.NotificationCompat
import androidx.core.content.ContextCompat
import java.io.BufferedReader
import java.io.BufferedWriter
import java.io.IOException
import java.io.InputStreamReader
import java.io.OutputStreamWriter
import java.util.UUID
import java.util.concurrent.CopyOnWriteArrayList
import java.util.concurrent.Executors
import org.json.JSONObject

/**
 * Foreground service that exposes Klockin's timesheet state and commands to the
 * paired Wear OS companion app over Bluetooth Classic RFCOMM.
 *
 * Uses pure Android Bluetooth APIs (no Google Play Services) so both the phone
 * and watch APKs remain F-Droid compatible.
 */
class WearBridgeService : Service() {
  private val writeExecutor = Executors.newSingleThreadExecutor()

  @Volatile
  private var serverSocket: BluetoothServerSocket? = null

  @Volatile
  private var acceptThread: Thread? = null

  @Volatile
  private var running = false

  private var bluetoothReceiverRegistered = false

  private val bluetoothStateReceiver = object : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
      if (intent.action != BluetoothAdapter.ACTION_STATE_CHANGED) return
      when (intent.getIntExtra(BluetoothAdapter.EXTRA_STATE, BluetoothAdapter.ERROR)) {
        BluetoothAdapter.STATE_ON -> startAcceptLoop()
        BluetoothAdapter.STATE_TURNING_OFF,
        BluetoothAdapter.STATE_OFF -> stopAcceptLoop()
      }
    }
  }

  override fun onBind(intent: Intent?): IBinder? = null

  override fun onCreate() {
    super.onCreate()
    activeInstance = this
    registerBluetoothReceiver()
  }

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    if (!hasBluetoothPermission(this)) {
      stopSelf()
      return START_NOT_STICKY
    }

    ensureChannel()
    val notification = buildNotification()
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
      startForeground(
        NOTIFICATION_ID,
        notification,
        ServiceInfo.FOREGROUND_SERVICE_TYPE_CONNECTED_DEVICE,
      )
    } else {
      startForeground(NOTIFICATION_ID, notification)
    }

    startAcceptLoop()
    return START_STICKY
  }

  override fun onDestroy() {
    activeInstance = null
    unregisterBluetoothReceiver()
    stopAcceptLoop()
    closeAllClients()
    writeExecutor.shutdownNow()
    super.onDestroy()
  }

  private fun registerBluetoothReceiver() {
    if (bluetoothReceiverRegistered) return
    val filter = IntentFilter(BluetoothAdapter.ACTION_STATE_CHANGED)
    ContextCompat.registerReceiver(
      this,
      bluetoothStateReceiver,
      filter,
      ContextCompat.RECEIVER_NOT_EXPORTED,
    )
    bluetoothReceiverRegistered = true
  }

  private fun unregisterBluetoothReceiver() {
    if (!bluetoothReceiverRegistered) return
    runCatching { unregisterReceiver(bluetoothStateReceiver) }
    bluetoothReceiverRegistered = false
  }

  @Synchronized
  private fun startAcceptLoop() {
    if (running) return
    if (!hasBluetoothPermission(this)) return
    val adapter = getBluetoothAdapter(this) ?: return
    if (!adapter.isEnabled) return

    running = true
    acceptThread = Thread({
      while (running && hasBluetoothPermission(this)) {
        try {
          @SuppressLint("MissingPermission")
          val server = adapter.listenUsingRfcommWithServiceRecord(SERVICE_NAME, serviceUuid())
          serverSocket = server

          while (running) {
            val socket = server.accept()
            if (socket != null) {
              handleClient(socket)
            }
          }
        } catch (_: IOException) {
          if (running) {
            try {
              Thread.sleep(RETRY_DELAY_MS)
            } catch (_: InterruptedException) {
              break
            }
          }
        } catch (_: SecurityException) {
          break
        } finally {
          closeQuietly(serverSocket)
          serverSocket = null
        }
      }
      running = false
    }, "KlockinWearAccept").apply {
      isDaemon = true
      start()
    }
  }

  @Synchronized
  private fun stopAcceptLoop() {
    running = false
    closeQuietly(serverSocket)
    serverSocket = null
    acceptThread?.interrupt()
    acceptThread = null
  }

  private fun handleClient(socket: BluetoothSocket) {
    val session = ClientSession(socket)
    sessions.add(session)

    Thread({
      try {
        val reader = BufferedReader(InputStreamReader(socket.inputStream, Charsets.UTF_8))
        while (running) {
          val line = reader.readLine() ?: break
          if (line.isBlank()) continue
          processMessage(session, line)
        }
      } catch (_: IOException) {
        // Client disconnected.
      } finally {
        sessions.remove(session)
        session.close()
      }
    }, "KlockinWearClient").apply {
      isDaemon = true
      start()
    }
  }

  private fun processMessage(session: ClientSession, raw: String) {
    val json = runCatching { JSONObject(raw) }.getOrNull() ?: return
    when (json.optString("type")) {
      "getState" -> {
        val response = buildStateEnvelope(this)
        writeExecutor.execute { session.sendLine(response) }
      }
      "command" -> {
        val action = json.optString("action")
        val mapped = when (action) {
          WearCommandReceiver.ACTION_TOGGLE -> WidgetActionWorker.ACTION_TOGGLE
          WearCommandReceiver.ACTION_PAUSE -> WidgetActionWorker.ACTION_PAUSE
          WearCommandReceiver.ACTION_RESUME -> WidgetActionWorker.ACTION_RESUME
          WearCommandReceiver.ACTION_STOP -> WidgetActionWorker.ACTION_STOP
          else -> null
        }
        val ok = if (mapped != null) {
          WidgetActionWorker.enqueueAction(this, mapped)
          true
        } else {
          false
        }
        val ack = JSONObject().apply {
          put("type", "ack")
          put("ok", ok)
        }.toString()
        writeExecutor.execute { session.sendLine(ack) }
      }
    }
  }

  private fun pushStateToClients() {
    if (sessions.isEmpty()) return
    val payload = buildStateEnvelope(this)
    writeExecutor.execute {
      for (session in sessions) {
        if (!session.sendLine(payload)) {
          sessions.remove(session)
          session.close()
        }
      }
    }
  }

  private fun ensureChannel() {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
    val manager = getSystemService(NotificationManager::class.java) ?: return
    if (manager.getNotificationChannel(CHANNEL_ID) != null) return
    val channel = NotificationChannel(
      CHANNEL_ID,
      getString(R.string.wear_bridge_channel_name),
      NotificationManager.IMPORTANCE_MIN,
    ).apply {
      setShowBadge(false)
    }
    manager.createNotificationChannel(channel)
  }

  private fun buildNotification(): Notification {
    val openIntent = packageManager.getLaunchIntentForPackage(packageName)
    val pendingIntent = if (openIntent != null) {
      PendingIntent.getActivity(
        this,
        0,
        openIntent,
        PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
      )
    } else {
      null
    }

    return NotificationCompat.Builder(this, CHANNEL_ID)
      .setSmallIcon(R.drawable.ic_notification)
      .setContentTitle(getString(R.string.wear_bridge_notification_title))
      .setOngoing(true)
      .setSilent(true)
      .setPriority(NotificationCompat.PRIORITY_MIN)
      .apply {
        if (pendingIntent != null) setContentIntent(pendingIntent)
      }
      .build()
  }

  private fun closeAllClients() {
    for (session in sessions) {
      session.close()
    }
    sessions.clear()
  }

  private fun closeQuietly(socket: BluetoothServerSocket?) {
    if (socket == null) return
    runCatching { socket.close() }
  }

  private class ClientSession(private val socket: BluetoothSocket) {
    private val writer = BufferedWriter(OutputStreamWriter(socket.outputStream, Charsets.UTF_8))

    @Synchronized
    fun sendLine(line: String): Boolean {
      return try {
        writer.write(line)
        writer.newLine()
        writer.flush()
        true
      } catch (_: IOException) {
        false
      }
    }

    fun close() {
      runCatching { writer.close() }
      runCatching { socket.close() }
    }
  }

  companion object {
    private const val CHANNEL_ID = "klockin_wear_bridge"
    private const val NOTIFICATION_ID = 46202
    private const val SERVICE_NAME = "KlockinWear"
    private const val RETRY_DELAY_MS = 2_000L

    @Volatile
    private var activeInstance: WearBridgeService? = null
    private val sessions = CopyOnWriteArrayList<ClientSession>()

    fun serviceUuid(): UUID =
      UUID.nameUUIDFromBytes("${BuildConfig.WEAR_PROVIDER_AUTHORITY}.rfcomm".toByteArray(Charsets.UTF_8))

    fun hasBluetoothPermission(context: Context): Boolean {
      return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
        ContextCompat.checkSelfPermission(
          context,
          Manifest.permission.BLUETOOTH_CONNECT,
        ) == PackageManager.PERMISSION_GRANTED
      } else {
        true
      }
    }

    fun startIfPermitted(context: Context) {
      if (!hasBluetoothPermission(context)) return
      if (getBluetoothAdapter(context) == null) return
      val intent = Intent(context, WearBridgeService::class.java)
      runCatching {
        ContextCompat.startForegroundService(context, intent)
      }
    }

    fun broadcastState(context: Context) {
      activeInstance?.pushStateToClients()
    }

    private fun getBluetoothAdapter(context: Context): BluetoothAdapter? {
      val manager = context.getSystemService(Context.BLUETOOTH_SERVICE) as? BluetoothManager
      return manager?.adapter
    }

    private fun buildStateEnvelope(context: Context): String {
      val stateJson = JSONObject(WearStateProvider.buildStateJson(context))
      return JSONObject().apply {
        put("type", "state")
        put("state", stateJson)
      }.toString()
    }
  }
}
