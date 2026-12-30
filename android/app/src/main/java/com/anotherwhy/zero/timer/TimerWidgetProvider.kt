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
        val state = TimerStore.state(context)
        val slip = state?.slip(System.currentTimeMillis())
        when {
          isSecondTap(state, title) -> Unit
          // Stopped a moment ago, and wanted again: it was a slip, and no second entry is made of it.
          title.isNotEmpty() && slip?.title == title -> TimerStore.queueResume(context, slip.id)
          else ->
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
        val state = TimerStore.state(context)
        val id = intent.getStringExtra(EXTRA_ENTRY)
        val timer = if (id == null) state?.running else state?.timers?.find { it.id == id }
        val now = System.currentTimeMillis()
        // Two quick taps: the second finds it stopped, or the next one's button come under the finger.
        if (state != null && timer != null && now - (state.stopped?.at ?: 0L) !in 0 until ONE_PRESS_MS) {
          TimerStore.queueStop(context, timer.id)
          if (intent.getBooleanExtra(EXTRA_FROM_NOTICE, false)) TimerNotice.stopped(context, state, timer, now)
        }
        updateAll(context)
      }
      resumeAction(context) -> {
        val state = TimerStore.state(context)
        val id = intent.getStringExtra(EXTRA_ENTRY).orEmpty()
        if (state?.slip(System.currentTimeMillis())?.id == id) TimerStore.queueResume(context, id)
        TimerNotice.clearStopped(context)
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
    const val EXTRA_ENTRY = "entryId"
    const val EXTRA_FROM_NOTICE = "fromNotice"

    /** Closer together than this, two presses are one double tap. */
    private const val ONE_PRESS_MS = 700L

    /** Whether to start [title] would start what runs already; one with no name counts only as the double tap it is. */
    internal fun isSecondTap(state: TimerState?, title: String): Boolean {
      val now = System.currentTimeMillis()
      return state?.timers.orEmpty().any {
        it.title == title && (title.isNotEmpty() || now - it.startAt in 0 until ONE_PRESS_MS)
      }
    }

    /** Ours by the installed package's name, so a test build beside the real one never shares them. */
    fun startAction(context: Context) = "${context.packageName}.timer.START"

    fun stopAction(context: Context) = "${context.packageName}.timer.STOP"

    fun resumeAction(context: Context) = "${context.packageName}.timer.RESUME"

    private fun midnightAction(context: Context) = "${context.packageName}.timer.MIDNIGHT"

    /** Redraws every placed timer, the card with everything on it, the running ones' notifications and the button in the pull-down panel. */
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
