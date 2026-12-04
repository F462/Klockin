package com.github.f462.klockin.wear

import android.content.Context
import android.content.Intent
import android.net.Uri
import java.util.Calendar
import org.json.JSONObject

/**
 * Bridge to the Klockin phone app.
 *
 * Reading: queries the phone app's `WearStateProvider` (a single-row cursor
 * with a JSON document in the `state` column). The Wear framework transparently
 * serves content provider queries from the paired phone.
 *
 * Writing: sends a `com.github.f462.klockin.WEAR_COMMAND` broadcast to the
 * phone app's `WearCommandReceiver`, which funnels the command into the same
 * headless JS task pipeline as the app widget and notification actions.
 *
 * Keep the command strings, action name, extra name, and URI path in sync
 * with `WearCommandReceiver.kt` / `WearStateProvider.kt` in the `:app` module.
 */
object WearClient {
  const val CMD_TOGGLE = "toggle"
  const val CMD_PAUSE = "pause"
  const val CMD_RESUME = "resume"
  const val CMD_STOP = "stop"

  private const val ACTION_WEAR_COMMAND = "com.github.f462.klockin.WEAR_COMMAND"
  private const val EXTRA_ACTION = "action"

  private val stateUri: Uri
    get() = Uri.parse("content://${BuildConfig.WEAR_PROVIDER_AUTHORITY}/state")

  data class State(
    val active: Boolean,
    val paused: Boolean,
    val activeBeginAt: Long,
    val workedSeconds: Int,
    val workdaySeconds: Int,
    val snapshotAt: Long,
  )

  /** Returns `null` when the phone app is missing or not reachable. */
  fun readState(context: Context): State? {
    return try {
      context.contentResolver.query(stateUri, null, null, null).use { cursor ->
        if (cursor == null || !cursor.moveToFirst() || cursor.getColumnIndex("state") < 0) {
          return null
        }
        val json = JSONObject(cursor.getString(0))
        State(
          active = json.optBoolean("active", false),
          paused = json.optBoolean("paused", false),
          activeBeginAt = json.optLong("activeBeginAt", 0L),
          workedSeconds = json.optInt("workedSeconds", 0).coerceAtLeast(0),
          workdaySeconds = json.optInt("workdaySeconds", 0).coerceAtLeast(0),
          snapshotAt = json.optLong("snapshotAt", 0L),
        )
      }
    } catch (exception: Exception) {
      null
    }
  }

  fun sendCommand(context: Context, action: String): Boolean {
    return try {
      val intent = Intent(ACTION_WEAR_COMMAND).apply {
        setPackage(BuildConfig.PHONE_PACKAGE)
        putExtra(EXTRA_ACTION, action)
      }
      context.sendBroadcast(intent)
      true
    } catch (exception: Exception) {
      false
    }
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
