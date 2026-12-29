package com.anotherwhy.zero.timer

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.os.Bundle
import android.util.Log
import com.anotherwhy.zero.all.AllWidgetProvider
import com.anotherwhy.zero.boards.BoardWidget
import com.anotherwhy.zero.stats.StatsWidgetProvider
import com.anotherwhy.zero.widget.Midnight

/**
 * The home-screen timer (Spent, stage 1). Its Start and Stop work with the app closed: the press is
 * queued with its time (TimerStore) and the widget redrawn. A running timer counts by itself (a
 * Chronometer), so nothing wakes the phone while it runs.
 */
class TimerWidgetProvider : AppWidgetProvider() {

  override fun onUpdate(context: Context, manager: AppWidgetManager, ids: IntArray) {
    render(context, manager, ids)
    scheduleMidnight(context)
  }

  override fun onAppWidgetOptionsChanged(context: Context, manager: AppWidgetManager, id: Int, options: Bundle) =
      render(context, manager, intArrayOf(id))

  override fun onDisabled(context: Context) = Midnight.disarm(context, midnightIntent(context))

  override fun onReceive(context: Context, intent: Intent) {
    super.onReceive(context, intent)
    when (intent.action) {
      startAction(context) -> {
        val title = intent.getStringExtra(EXTRA_TITLE).orEmpty()
        // Two quick taps: the second finds it running. The widget never offers to start what already runs.
        if (TimerStore.state(context)?.running?.title != title) {
          TimerStore.queueStart(
              context,
              title,
              intent.getStringExtra(EXTRA_TASK).orEmpty(),
              intent.getStringExtra(EXTRA_CATEGORY).orEmpty(),
          )
        }
        updateAll(context)
      }
      stopAction(context) -> {
        // Two quick taps: the second finds nothing running.
        if (TimerStore.state(context)?.running != null) TimerStore.queueStop(context)
        updateAll(context)
      }
      midnightAction(context),
      Intent.ACTION_TIME_CHANGED,
      Intent.ACTION_TIMEZONE_CHANGED -> updateAll(context)
    }
  }

  companion object {
    private const val TAG = "TimerWidget"
    const val EXTRA_TITLE = "title"
    const val EXTRA_TASK = "taskId"
    const val EXTRA_CATEGORY = "categoryId"

    /** Ours by the installed package's name, so a test build beside the real one never shares them. */
    fun startAction(context: Context) = "${context.packageName}.timer.START"

    fun stopAction(context: Context) = "${context.packageName}.timer.STOP"

    private fun midnightAction(context: Context) = "${context.packageName}.timer.MIDNIGHT"

    /** Redraws every placed timer, the card with everything on it, the running one's notification and the button in the pull-down panel. */
    fun updateAll(context: Context) {
      TimerNotice.sync(context)
      TimerTile.refresh(context)
      AllWidgetProvider.updateAll(context)
      StatsWidgetProvider.updateAll(context)
      BoardWidget.redraw(context, BoardWidget.TIMER)
      val manager = AppWidgetManager.getInstance(context) ?: return
      val ids = manager.getAppWidgetIds(ComponentName(context, TimerWidgetProvider::class.java))
      if (ids.isEmpty()) return
      render(context, manager, ids)
      scheduleMidnight(context)
    }

    private fun render(context: Context, manager: AppWidgetManager, ids: IntArray) {
      val state = TimerStore.state(context)
      for (id in ids) {
        try {
          manager.updateAppWidget(id, TimerRenderer.build(context, manager.getAppWidgetOptions(id), state))
        } catch (e: RuntimeException) {
          // A host that went away mid-update; the next update redraws it.
          Log.w(TAG, "timer widget $id not updated", e)
        }
      }
    }

    /** The day's total starts again just after midnight. */
    private fun scheduleMidnight(context: Context) = Midnight.arm(context, midnightIntent(context))

    private fun midnightIntent(context: Context): PendingIntent =
        PendingIntent.getBroadcast(
            context,
            0,
            Intent(context, TimerWidgetProvider::class.java).setAction(midnightAction(context)),
            PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT,
        )
  }
}
