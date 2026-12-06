package com.github.f462.klockin

import android.content.ContentProvider
import android.content.ContentValues
import android.content.Context
import android.database.Cursor
import android.database.MatrixCursor
import android.net.Uri
import org.json.JSONObject

/**
 * Read-only snapshot of the active timesheet state for the Wear OS companion app
 * (`:wear` module).
 *
 * The watch app queries `content://<authority>/state` and receives a single row
 * whose `state` column contains a JSON document built from the same
 * SharedPreferences the app widgets and the active-timesheet notification are
 * fed from (see `WidgetBridgeModule`). This keeps the wear bridge completely
 * decoupled from the React Native runtime — no headless JS task is required to
 * read state.
 *
 * The provider is exported without a custom permission on purpose: Wear OS
 * companion apps live on a different device, which makes signature-level
 * permissions unreliable (the two APKs are signed with different keys, e.g. on
 * F-Droid). The exposed data (running state, worked seconds, daily target) is
 * the same data the app widget and the foreground notification already show on
 * the phone.
 */
class WearStateProvider : ContentProvider() {
  override fun onCreate(): Boolean = true

  override fun query(
    uri: Uri,
    projection: Array<out String>?,
    selection: String?,
    selectionArgs: Array<out String>?,
    sortOrder: String?,
  ): Cursor? {
    val hostContext = context ?: return null
    val cursor = MatrixCursor(arrayOf(COLUMN_STATE))
    cursor.newRow().add(buildStateJson(hostContext))
    return cursor
  }

  override fun getType(uri: Uri): String = "application/json"

  override fun insert(uri: Uri, values: ContentValues?): Uri? =
    throw UnsupportedOperationException("WearStateProvider is read-only")

  override fun delete(uri: Uri, selection: String?, selectionArgs: Array<out String>?): Int =
    throw UnsupportedOperationException("WearStateProvider is read-only")

  override fun update(
    uri: Uri,
    values: ContentValues?,
    selection: String?,
    selectionArgs: Array<out String>?,
  ): Int = throw UnsupportedOperationException("WearStateProvider is read-only")

  companion object {
    const val COLUMN_STATE = "state"

    // Authority is provided via manifest placeholder + BuildConfig so the
    // debug build (`com.github.f462.klockin.debug`) and the release build can
    // be installed side by side without a content provider authority clash.
    val STATE_URI: Uri
      get() = Uri.parse("content://${BuildConfig.WEAR_PROVIDER_AUTHORITY}/state")

    /**
     * Notifies wear-side observers (and the watch app's poller) that the state
     * changed. Called from `WidgetBridgeModule` after every state publish.
     */
    fun notifyChange(context: Context) {
      runCatching {
        // The 3-arg overload is deprecated in favor of a 4-arg API 33+ variant,
        // but this app supports minSdk 24, so we use the one available everywhere.
        @Suppress("DEPRECATION")
        context.contentResolver.notifyChange(STATE_URI, null, false)
      }
      WearBridgeService.broadcastState(context)
    }

    /**
     * Merges the widget and notification state snapshots. The notification
     * snapshot carries the extra fields (paused, workday target) and is
     * written on every active-timesheet change, so it takes precedence; the
     * widget snapshot is the fallback.
     */
    fun buildStateJson(context: Context): String {
      val widget = context.getSharedPreferences(
        TimesheetWidgetData.PREFERENCES_NAME,
        Context.MODE_PRIVATE,
      )
      val notification = context.getSharedPreferences(
        ActiveTimesheetNotificationService.PREFERENCES_NAME,
        Context.MODE_PRIVATE,
      )

      return JSONObject().apply {
        put("active", notification.getBoolean("active", widget.getBoolean("active", false)))
        put("paused", notification.getBoolean("paused", false))
        put(
          "activeBeginAt",
          notification.getLong("activeBeginAt", widget.getLong("activeBeginAt", 0L)),
        )
        put(
          "workedSeconds",
          notification.getInt("workedSeconds", widget.getInt("workedSeconds", 0))
            .coerceAtLeast(0),
        )
        put("workdaySeconds", notification.getInt("workdaySeconds", 0).coerceAtLeast(0))
        put("snapshotAt", notification.getLong("snapshotAt", widget.getLong("snapshotAt", 0L)))
        put("projectName", notification.getString("projectName", "").orEmpty())
        put("activityName", notification.getString("activityName", "").orEmpty())
      }.toString()
    }
  }
}
