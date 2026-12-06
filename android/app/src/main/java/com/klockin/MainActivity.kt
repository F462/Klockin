package com.github.f462.klockin

import com.facebook.react.ReactActivity
import com.facebook.react.ReactActivityDelegate
import com.facebook.react.defaults.DefaultNewArchitectureEntryPoint.fabricEnabled
import com.facebook.react.defaults.DefaultReactActivityDelegate

import android.Manifest
import android.os.Build
import android.os.Bundle
import androidx.activity.result.contract.ActivityResultContracts
import com.zoontek.rnbootsplash.RNBootSplash

class MainActivity : ReactActivity() {
  private val bluetoothPermissionLauncher =
    registerForActivityResult(ActivityResultContracts.RequestPermission()) { granted ->
      if (granted) {
        WearBridgeService.startIfPermitted(this)
      }
    }

  override fun onCreate(savedInstanceState: Bundle?) {
    RNBootSplash.init(this, R.style.BootTheme)
    super.onCreate(null)
    ensureWearBridgeStarted()
  }

  private fun ensureWearBridgeStarted() {
    if (WearBridgeService.hasBluetoothPermission(this)) {
      WearBridgeService.startIfPermitted(this)
    } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
      bluetoothPermissionLauncher.launch(Manifest.permission.BLUETOOTH_CONNECT)
    }
  }

  override fun onNewIntent(intent: android.content.Intent) {
    super.onNewIntent(intent)
    setIntent(intent)
  }

  /**
   * Returns the name of the main component registered from JavaScript. This is used to schedule
   * rendering of the component.
   */
  override fun getMainComponentName(): String = "Klockin"

  /**
   * Returns the instance of the [ReactActivityDelegate]. We use [DefaultReactActivityDelegate]
   * which allows you to enable New Architecture with a single boolean flags [fabricEnabled]
   */
  override fun createReactActivityDelegate(): ReactActivityDelegate =
      DefaultReactActivityDelegate(this, mainComponentName, fabricEnabled)
}
