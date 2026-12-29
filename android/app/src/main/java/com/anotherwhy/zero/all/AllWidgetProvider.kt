package com.anotherwhy.zero.all

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.os.Bundle
import android.util.Log
import com.anotherwhy.zero.habits.HabitStore
import com.anotherwhy.zero.timer.TimerStore
import com.anotherwhy.zero.widget.Midnight
import com.anotherwhy.zero.widget.WidgetStore

/**
 * Everything on one home-screen card (Spent): the month's money, the timer and today's habits. The
 * providers of the three widgets it is made of redraw it whenever they redraw their own, and a press on
 * it goes to them, so it works with the app closed as they do.
 */
class AllWidgetProvider : AppWidgetProvider() {

  override fun onUpdate(context: Context, manager: AppWidgetManager, ids: IntArray) {
    render(context, manager, ids)
    Midnight.arm(context, midnightIntent(context))
  }

  override fun onAppWidgetOptionsChanged(context: Context, manager: AppWidgetManager, id: Int, options: Bundle) =
      render(context, manager, intArrayOf(id))

  override fun onDisabled(context: Context) = Midnight.disarm(context, midnightIntent(context))

  override fun onReceive(context: Context, intent: Intent) {
    super.onReceive(context, intent)
    when (intent.action) {
      midnightAction(context),
      Intent.ACTION_TIME_CHANGED,
      Intent.ACTION_TIMEZONE_CHANGED,
      Intent.ACTION_LOCALE_CHANGED -> updateAll(context)
    }
  }

  companion object {
    private const val TAG = "AllWidget"

    private fun midnightAction(context: Context) = "${context.packageName}.all.MIDNIGHT"

    fun updateAll(context: Context) {
      val manager = AppWidgetManager.getInstance(context) ?: return
      val ids = manager.getAppWidgetIds(ComponentName(context, AllWidgetProvider::class.java))
      if (ids.isEmpty()) return
      render(context, manager, ids)
      Midnight.arm(context, midnightIntent(context))
    }

    private fun render(context: Context, manager: AppWidgetManager, ids: IntArray) {
      val money = WidgetStore.read(context)
      val timer = TimerStore.state(context)
      val habits = HabitStore.state(context)
      for (id in ids) {
        try {
          manager.updateAppWidget(id, AllRenderer.build(context, manager.getAppWidgetOptions(id), money, timer, habits))
        } catch (e: RuntimeException) {
          // A host that went away mid-update; the next update redraws it.
          Log.w(TAG, "widget $id not updated", e)
        }
      }
    }

    private fun midnightIntent(context: Context): PendingIntent =
        PendingIntent.getBroadcast(
            context,
            0,
            Intent(context, AllWidgetProvider::class.java).setAction(midnightAction(context)),
            PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT,
        )
  }
}
