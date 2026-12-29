package com.anotherwhy.zero.habits

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Bundle
import android.util.Log
import com.anotherwhy.zero.all.AllWidgetProvider
import com.anotherwhy.zero.boards.BoardWidget
import com.anotherwhy.zero.stats.StatsWidgetProvider
import com.anotherwhy.zero.widget.Midnight

/**
 * The home-screen habits (Spent, stage 3): today's, each ticked with a tap. That works with the app
 * closed: the press is queued with its day (HabitStore) and the widget redrawn.
 */
class HabitWidgetProvider : AppWidgetProvider() {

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
      setAction(context) -> {
        HabitStore.queue(
            context,
            intent.getStringExtra(EXTRA_HABIT).orEmpty(),
            intent.getStringExtra(EXTRA_DAY).orEmpty(),
            intent.getBooleanExtra(EXTRA_DONE, true),
        )
        updateAll(context)
      }
      midnightAction(context),
      Intent.ACTION_TIME_CHANGED,
      Intent.ACTION_TIMEZONE_CHANGED -> updateAll(context)
    }
  }

  companion object {
    private const val TAG = "HabitWidget"
    const val EXTRA_HABIT = "habitId"
    const val EXTRA_DAY = "day"
    const val EXTRA_DONE = "done"

    /** Ours by the installed package's name, so a test build beside the real one never shares them. */
    fun setAction(context: Context) = "${context.packageName}.habit.SET"

    private fun midnightAction(context: Context) = "${context.packageName}.habit.MIDNIGHT"

    /** Sets a habit's [day] to [done], rather than turning it round: two quick taps do it once. */
    fun set(context: Context, habitId: String, day: String, done: Boolean): PendingIntent =
        PendingIntent.getBroadcast(
            context,
            0,
            Intent(context, HabitWidgetProvider::class.java)
                .setAction(setAction(context))
                // Its own address keeps one habit's press from another's.
                .setData(Uri.parse("zero-habit:${Uri.encode(habitId)}"))
                .putExtra(EXTRA_HABIT, habitId)
                .putExtra(EXTRA_DAY, day)
                .putExtra(EXTRA_DONE, done),
            PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT,
        )

    /** Redraws every placed list of habits, and the other widgets that show them. */
    fun updateAll(context: Context) {
      AllWidgetProvider.updateAll(context)
      StatsWidgetProvider.updateAll(context)
      BoardWidget.redraw(context, BoardWidget.HABITS)
      val manager = AppWidgetManager.getInstance(context) ?: return
      val ids = manager.getAppWidgetIds(ComponentName(context, HabitWidgetProvider::class.java))
      if (ids.isEmpty()) return
      render(context, manager, ids)
      scheduleMidnight(context)
    }

    private fun render(context: Context, manager: AppWidgetManager, ids: IntArray) {
      val state = HabitStore.state(context)
      for (id in ids) {
        try {
          manager.updateAppWidget(id, HabitRenderer.build(context, manager.getAppWidgetOptions(id), state))
        } catch (e: RuntimeException) {
          // A host that went away mid-update; the next update redraws it.
          Log.w(TAG, "habits widget $id not updated", e)
        }
      }
    }

    /** The next day's habits come just after midnight. */
    private fun scheduleMidnight(context: Context) = Midnight.arm(context, midnightIntent(context))

    private fun midnightIntent(context: Context): PendingIntent =
        PendingIntent.getBroadcast(
            context,
            0,
            Intent(context, HabitWidgetProvider::class.java).setAction(midnightAction(context)),
            PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT,
        )
  }
}
