package com.github.f462.klockin

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.Context
import android.content.Intent
import android.widget.RemoteViews

class TimesheetWidgetProvider : AppWidgetProvider() {
  override fun onReceive(context: Context, intent: Intent) {
    if (intent.action == ACTION_TOGGLE_TIMESHEET) {
      WidgetActionWorker.enqueueToggle(context)
    } else if (intent.action == ACTION_PAUSE_TIMESHEET) {
      WidgetActionWorker.enqueueAction(context, WidgetActionWorker.ACTION_PAUSE)
    } else if (intent.action == ACTION_RESUME_TIMESHEET) {
      WidgetActionWorker.enqueueAction(context, WidgetActionWorker.ACTION_RESUME)
    } else if (intent.action == ACTION_STOP_TIMESHEET) {
      WidgetActionWorker.enqueueAction(context, WidgetActionWorker.ACTION_STOP)
    } else if (TimesheetWidgetData.isRefreshIntent(intent)) {
      TimesheetWidgetData.refreshAll(context, scheduleRefresh = false)
    } else {
      super.onReceive(context, intent)
    }
  }

  override fun onDisabled(context: Context) {
    TimesheetWidgetData.scheduleRefresh(context, false)
    super.onDisabled(context)
  }

  override fun onUpdate(context: Context, manager: AppWidgetManager, ids: IntArray) {
    val state = TimesheetWidgetData.load(context)
    render(context, manager, ids, state)
    TimesheetWidgetData.scheduleRefresh(context, state.active && ids.isNotEmpty())
  }

  companion object {
    private const val ACTION_TOGGLE_TIMESHEET = "com.github.f462.klockin.TOGGLE_TIMESHEET"
    private const val ACTION_PAUSE_TIMESHEET = "com.github.f462.klockin.PAUSE_TIMESHEET"
    private const val ACTION_RESUME_TIMESHEET = "com.github.f462.klockin.RESUME_TIMESHEET"
    private const val ACTION_STOP_TIMESHEET = "com.github.f462.klockin.STOP_TIMESHEET"

    fun render(
      context: Context,
      manager: AppWidgetManager,
      ids: IntArray,
      state: TimesheetWidgetData.State,
    ) {
      ids.forEach { widgetId ->
        val views = RemoteViews(context.packageName, R.layout.timesheet_widget)
        views.setInt(R.id.widget_root, "setBackgroundColor", state.backgroundColor)
        views.setTextViewText(R.id.static_duration, TimesheetWidgetData.formatDuration(state.displayedSeconds))

        // Idle: single play button. Active: pause + stop. Paused: resume + stop.
        val hasButtons = state.active || state.paused
        views.setImageViewResource(
          R.id.toggle_timesheet,
          if (hasButtons) R.drawable.ic_widget_stop else R.drawable.ic_widget_play,
        )
        views.setContentDescription(
          R.id.toggle_timesheet,
          context.getString(if (hasButtons) R.string.widget_stop_timesheet else R.string.widget_start_timesheet),
        )

        views.setInt(
          R.id.pause_timesheet,
          "setVisibility",
          if (hasButtons) android.view.View.VISIBLE else android.view.View.GONE,
        )
        views.setImageViewResource(
          R.id.pause_timesheet,
          if (state.active) R.drawable.ic_widget_pause else R.drawable.ic_widget_play,
        )
        views.setContentDescription(
          R.id.pause_timesheet,
          context.getString(if (state.active) R.string.widget_pause_timesheet else R.string.widget_resume_timesheet),
        )

        val openAppPendingIntent = PendingIntent.getActivity(
          context,
          3,
          TimesheetWidgetData.openAppIntent(context),
          PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
        )
        views.setOnClickPendingIntent(R.id.static_duration, openAppPendingIntent)

        val primaryAction = if (hasButtons) ACTION_STOP_TIMESHEET else ACTION_TOGGLE_TIMESHEET
        val primaryIntent = Intent(context, TimesheetWidgetProvider::class.java).setAction(primaryAction)
        val primaryPendingIntent = PendingIntent.getBroadcast(
          context,
          if (state.paused) 5 else 1,
          primaryIntent,
          PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
        )
        views.setOnClickPendingIntent(R.id.toggle_timesheet, primaryPendingIntent)

        val secondaryAction = if (state.active) ACTION_PAUSE_TIMESHEET else ACTION_RESUME_TIMESHEET
        val secondaryIntent = Intent(context, TimesheetWidgetProvider::class.java).setAction(secondaryAction)
        val secondaryPendingIntent = PendingIntent.getBroadcast(
          context,
          if (state.active) 4 else 6,
          secondaryIntent,
          PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
        )
        views.setOnClickPendingIntent(R.id.pause_timesheet, secondaryPendingIntent)
        manager.updateAppWidget(widgetId, views)
      }
    }
  }
}
