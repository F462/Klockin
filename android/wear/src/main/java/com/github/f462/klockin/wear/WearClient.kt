package com.github.f462.klockin.wear

import android.Manifest
import android.annotation.SuppressLint
import android.bluetooth.BluetoothAdapter
import android.bluetooth.BluetoothClass
import android.bluetooth.BluetoothDevice
import android.bluetooth.BluetoothManager
import android.bluetooth.BluetoothSocket
import android.content.Context
import android.content.pm.PackageManager
import android.os.Build
import androidx.core.content.ContextCompat
import java.io.BufferedReader
import java.io.BufferedWriter
import java.io.IOException
import java.io.InputStreamReader
import java.io.OutputStreamWriter
import java.util.Calendar
import java.util.UUID
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.currentCoroutineContext
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.isActive
import kotlinx.coroutines.withContext
import org.json.JSONObject

/**
 * Bridge to the Klockin phone app over Bluetooth Classic RFCOMM.
 *
 * Connects to the paired phone's `WearBridgeService` using a deterministic
 * variant-specific RFCOMM UUID, requests the current timesheet snapshot, and
 * listens for live state updates. Uses pure Android Bluetooth APIs (no Google
 * Play Services) so the APK remains F-Droid compatible.
 */
object WearClient {
  const val CMD_TOGGLE = "toggle"
  const val CMD_PAUSE = "pause"
  const val CMD_RESUME = "resume"
  const val CMD_STOP = "stop"

  private const val RETRY_DELAY_MS = 4_000L

  enum class ConnectionStatus {
    CONNECTING,
    CONNECTED,
    PERMISSION_REQUIRED,
    BLUETOOTH_OFF,
    PHONE_UNREACHABLE,
  }

  data class State(
    val active: Boolean,
    val paused: Boolean,
    val activeBeginAt: Long,
    val workedSeconds: Int,
    val workdaySeconds: Int,
    val snapshotAt: Long,
    val projectName: String = "",
    val activityName: String = "",
  )

  data class UiState(
    val status: ConnectionStatus = ConnectionStatus.CONNECTING,
    val state: State? = null,
  )

  private val _uiState = MutableStateFlow(UiState())
  val uiState: StateFlow<UiState> = _uiState.asStateFlow()

  @Volatile
  private var activeSocket: BluetoothSocket? = null

  @Volatile
  private var activeWriter: BufferedWriter? = null

  @Volatile
  private var lastConnectedAddress: String? = null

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

  /**
   * Maintains the RFCOMM connection to the paired phone until cancelled.
   * Emits connection and timesheet state updates to [uiState].
   */
  suspend fun observePhone(context: Context) = withContext(Dispatchers.IO) {
    val appContext = context.applicationContext
    while (currentCoroutineContext().isActive) {
      if (!hasBluetoothPermission(appContext)) {
        _uiState.value = UiState(ConnectionStatus.PERMISSION_REQUIRED)
        delay(RETRY_DELAY_MS)
        continue
      }

      val adapter = getBluetoothAdapter(appContext)
      if (adapter == null || !adapter.isEnabled) {
        _uiState.value = UiState(ConnectionStatus.BLUETOOTH_OFF)
        delay(RETRY_DELAY_MS)
        continue
      }

      if (_uiState.value.state == null) {
        _uiState.value = UiState(ConnectionStatus.CONNECTING)
      }

      val connected = tryConnectAndListen(adapter)
      if (!connected && currentCoroutineContext().isActive) {
        _uiState.value = UiState(ConnectionStatus.PHONE_UNREACHABLE)
      }

      if (currentCoroutineContext().isActive) {
        delay(RETRY_DELAY_MS)
      }
    }
  }

  @SuppressLint("MissingPermission")
  private suspend fun tryConnectAndListen(adapter: BluetoothAdapter): Boolean {
    val candidates = orderedCandidates(adapter)
    if (candidates.isEmpty()) return false

    val uuid = serviceUuid()
    for (device in candidates) {
      if (!currentCoroutineContext().isActive) return false
      var socket: BluetoothSocket? = null
      try {
        socket = device.createRfcommSocketToServiceRecord(uuid)
        socket.connect()

        lastConnectedAddress = device.address
        val writer = BufferedWriter(OutputStreamWriter(socket.outputStream, Charsets.UTF_8))
        val reader = BufferedReader(InputStreamReader(socket.inputStream, Charsets.UTF_8))
        activeSocket = socket
        activeWriter = writer

        sendJsonLine(writer, JSONObject().put("type", "getState"))

        while (currentCoroutineContext().isActive) {
          val line = reader.readLine() ?: break
          if (line.isBlank()) continue
          handleIncomingMessage(line)
        }
        return true
      } catch (e: CancellationException) {
        throw e
      } catch (_: IOException) {
        // Try next bonded device or retry on next loop.
      } catch (_: SecurityException) {
        _uiState.value = UiState(ConnectionStatus.PERMISSION_REQUIRED)
        return false
      } finally {
        clearActiveConnection(socket)
      }
    }
    return false
  }

  @SuppressLint("MissingPermission")
  private fun orderedCandidates(adapter: BluetoothAdapter): List<BluetoothDevice> {
    val bonded = runCatching { adapter.bondedDevices?.toList().orEmpty() }.getOrDefault(emptyList())
    val lastAddress = lastConnectedAddress
    return bonded.sortedWith(
      compareBy<BluetoothDevice>(
        { it.address != lastAddress },
        { it.bluetoothClass?.majorDeviceClass != BluetoothClass.Device.Major.PHONE },
      ),
    )
  }

  private fun handleIncomingMessage(raw: String) {
    val json = runCatching { JSONObject(raw) }.getOrNull() ?: return
    if (json.optString("type") == "state") {
      val stateJson = json.optJSONObject("state") ?: return
      val state = State(
        active = stateJson.optBoolean("active", false),
        paused = stateJson.optBoolean("paused", false),
        activeBeginAt = stateJson.optLong("activeBeginAt", 0L),
        workedSeconds = stateJson.optInt("workedSeconds", 0).coerceAtLeast(0),
        workdaySeconds = stateJson.optInt("workdaySeconds", 0).coerceAtLeast(0),
        snapshotAt = stateJson.optLong("snapshotAt", 0L),
        projectName = stateJson.optString("projectName", "").trim(),
        activityName = stateJson.optString("activityName", "").trim(),
      )
      _uiState.value = UiState(ConnectionStatus.CONNECTED, state)
    }
  }

  suspend fun sendCommand(action: String): Boolean = withContext(Dispatchers.IO) {
    val writer = activeWriter ?: return@withContext false
    val payload = JSONObject().apply {
      put("type", "command")
      put("action", action)
    }
    val sent = sendJsonLine(writer, payload)
    if (sent) {
      delay(400L)
      activeWriter?.let { sendJsonLine(it, JSONObject().put("type", "getState")) }
    }
    sent
  }

  suspend fun requestRefresh() = withContext(Dispatchers.IO) {
    activeWriter?.let { sendJsonLine(it, JSONObject().put("type", "getState")) }
  }

  fun disconnect() {
    clearActiveConnection(activeSocket)
  }

  @Synchronized
  private fun sendJsonLine(writer: BufferedWriter, json: JSONObject): Boolean {
    return try {
      writer.write(json.toString())
      writer.newLine()
      writer.flush()
      true
    } catch (_: IOException) {
      false
    }
  }

  private fun clearActiveConnection(socket: BluetoothSocket?) {
    if (socket != null && socket == activeSocket) {
      activeWriter = null
      activeSocket = null
    }
    runCatching { socket?.close() }
  }

  private fun getBluetoothAdapter(context: Context): BluetoothAdapter? {
    val manager = context.getSystemService(Context.BLUETOOTH_SERVICE) as? BluetoothManager
    return manager?.adapter
  }

  /** Elapsed seconds of the currently running timesheet (mirrors the phone app). */
  fun currentSeconds(state: State, now: Long): Long =
    if (state.active && state.activeBeginAt > 0L) {
      ((now - state.activeBeginAt) / 1000L).coerceAtLeast(0L)
    } else {
      0L
    }

  /**
   * Total worked seconds today. Mirrors the formula in the phone app's
   * `ActiveTimesheetNotificationService`.
   */
  fun totalSecondsToday(state: State, now: Long): Long {
    if (isToday(state.snapshotAt, now)) {
      val elapsedSinceSnapshot = if (state.active) {
        ((now - state.snapshotAt) / 1000L).coerceAtLeast(0L)
      } else {
        0L
      }
      return state.workedSeconds.toLong() + elapsedSinceSnapshot
    }
    if (state.active && state.activeBeginAt > 0L) {
      val startOfToday = Calendar.getInstance().apply {
        timeInMillis = now
        set(Calendar.HOUR_OF_DAY, 0)
        set(Calendar.MINUTE, 0)
        set(Calendar.SECOND, 0)
        set(Calendar.MILLISECOND, 0)
      }.timeInMillis
      return ((now - maxOf(state.activeBeginAt, startOfToday)) / 1000L).coerceAtLeast(0L)
    }
    return 0L
  }

  fun formatDuration(seconds: Long): String {
    val totalMinutes = seconds.coerceAtLeast(0L) / 60L
    return "%02d:%02d".format(totalMinutes / 60L, totalMinutes % 60L)
  }

  private fun isToday(timestamp: Long, now: Long): Boolean {
    if (timestamp <= 0L) return false
    val timestampDate = Calendar.getInstance().apply { timeInMillis = timestamp }
    val currentDate = Calendar.getInstance().apply { timeInMillis = now }
    return timestampDate.get(Calendar.YEAR) == currentDate.get(Calendar.YEAR) &&
      timestampDate.get(Calendar.DAY_OF_YEAR) == currentDate.get(Calendar.DAY_OF_YEAR)
  }
}
