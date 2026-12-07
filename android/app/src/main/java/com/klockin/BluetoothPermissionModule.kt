package com.github.f462.klockin

import android.Manifest
import android.app.Activity
import android.os.Build
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import androidx.core.app.ActivityCompat

/**
 * Exposes the BLUETOOTH_CONNECT runtime permission (used to bridge timesheet
 * state to the Wear OS companion app) to JavaScript.
 *
 * The JS onboarding screen requests this permission with an explanation before
 * triggering the system prompt; the prompt itself must never appear unexplained.
 */
class BluetoothPermissionModule(
  private val reactApplicationContext: ReactApplicationContext,
) : ReactContextBaseJavaModule(reactApplicationContext) {

  override fun getName() = "BluetoothPermission"

  private fun currentActivityOrNull(): Activity? =
    reactApplicationContext.currentActivity as? Activity

  @ReactMethod
  fun hasPermission(promise: Promise) {
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
      promise.resolve(WearBridgeService.hasBluetoothPermission(reactApplicationContext))
    } else {
      // Permission was granted at install time on API < 31.
      promise.resolve(true)
    }
  }

  @ReactMethod
  fun shouldShowRationale(promise: Promise) {
    val activity = currentActivityOrNull()
    if (activity == null || Build.VERSION.SDK_INT < Build.VERSION_CODES.S) {
      promise.resolve(false)
      return
    }
    promise.resolve(
      ActivityCompat.shouldShowRequestPermissionRationale(
        activity,
        Manifest.permission.BLUETOOTH_CONNECT,
      ),
    )
  }

  @ReactMethod
  fun request(promise: Promise) {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S) {
      // Runtime permission not required below Android 12; still make sure the
      // Wear bridge is running.
      currentActivityOrNull()?.let { WearBridgeService.startIfPermitted(it) }
      promise.resolve(true)
      return
    }
    val activity = currentActivityOrNull()
    if (activity == null) {
      promise.reject("NO_ACTIVITY", "No activity available to request the permission")
      return
    }
    permissionResultListener = {
      if (it) {
        // Bridge to the Wear OS companion app now that permission is granted.
        WearBridgeService.startIfPermitted(reactApplicationContext)
      }
      promise.resolve(it)
    }
    ActivityCompat.requestPermissions(
      activity,
      arrayOf(Manifest.permission.BLUETOOTH_CONNECT),
      REQUEST_BLUETOOTH_CONNECT,
    )
  }

  companion object {
    const val REQUEST_BLUETOOTH_CONNECT = 46203

    @Volatile
    private var permissionResultListener: ((Boolean) -> Unit)? = null

    /**
     * Called from [MainActivity] when the system delivers the BLUETOOTH_CONNECT
     * result via `onRequestPermissionsResult`.
     */
    fun notifyPermissionResult(granted: Boolean) {
      val listener = permissionResultListener
      permissionResultListener = null
      listener?.invoke(granted)
    }
  }
}