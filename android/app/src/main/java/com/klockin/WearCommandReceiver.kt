package com.github.f462.klockin

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

/**
 * Accepts clock-in commands from the Wear OS companion app (`:wear` module).
 *
 * The watch sends a broadcast with action [ACTION] and an [EXTRA_ACTION] extra
 * (see `WearClient.kt` in the wear module — keep the strings in sync); this
 * receiver funnels the command into the existing [WidgetActionWorker] pipeline,
 * which runs the `KlockinWidgetAction` headless JS task and reuses the exact
 * same start/pause/resume/stop logic as the app widget and the notification
 * action buttons.
 *
 * The receiver is exported without a custom permission on purpose: Wear OS
 * companion apps live on a different device, which makes signature-level
 * permissions unreliable (the two APKs are signed with different keys, e.g. on
 * F-Droid). The commands only start/pause/stop the user's own local timesheet,
 * which matches the threat model of the already-exported widget intents.
 */
class WearCommandReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    when (intent.getStringExtra(EXTRA_ACTION)) {
      ACTION_TOGGLE -> WidgetActionWorker.enqueueAction(context, WidgetActionWorker.ACTION_TOGGLE)
      ACTION_PAUSE -> WidgetActionWorker.enqueueAction(context, WidgetActionWorker.ACTION_PAUSE)
      ACTION_RESUME -> WidgetActionWorker.enqueueAction(context, WidgetActionWorker.ACTION_RESUME)
      ACTION_STOP -> WidgetActionWorker.enqueueAction(context, WidgetActionWorker.ACTION_STOP)
    }
  }

  companion object {
    const val ACTION = "com.github.f462.klockin.WEAR_COMMAND"
    const val EXTRA_ACTION = "action"

    const val ACTION_TOGGLE = "toggle"
    const val ACTION_PAUSE = "pause"
    const val ACTION_RESUME = "resume"
    const val ACTION_STOP = "stop"
  }
}
