package com.anotherwhy.zero.stats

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
import kotlin.math.min

/**
 * The week's stats on the home screen (Spent): money, time, habits, or all three, each a widget of its
 * own in the picker. The app writes the figures (StatsStore); a press on the timer's or the habits'
 * widget redraws these too, so they agree with the app closed.
 */
internal sealed class StatsWidgetProvider(private val kind: StatsKind) : AppWidgetProvider() {

  override fun onUpdate(context: Context, manager: AppWidgetManager, ids: IntArray) {
    render(context, manager, ids, kind)
    wake(context, javaClass)
  }

  override fun onAppWidgetOptionsChanged(context: Context, manager: AppWidgetManager, id: Int, options: Bundle) =
      render(context, manager, intArrayOf(id), kind)

  override fun onDisabled(context: Context) = Midnight.disarm(context, wakeIntent(context, javaClass))

  override fun onReceive(context: Context, intent: Intent) {
    super.onReceive(context, intent)
    when (intent.action) {
      wakeAction(context),
      Intent.ACTION_TIME_CHANGED,
      Intent.ACTION_TIMEZONE_CHANGED -> update(context, javaClass, kind)
    }
  }

  companion object {
    private const val TAG = "StatsWidget"
    /** How often a running timer's time is added up while the phone is awake. */
    private const val WHILE_RUNNING_MS = 10 * 60_000L

    private val PROVIDERS =
        mapOf(
            StatsKind.MONEY to MoneyStatsWidget::class.java,
            StatsKind.TIME to TimeStatsWidget::class.java,
            StatsKind.HABITS to HabitStatsWidget::class.java,
            StatsKind.ALL to AllStatsWidget::class.java,
        )

    /** Redraws every placed stats widget. */
    fun updateAll(context: Context) = PROVIDERS.forEach { (kind, provider) -> update(context, provider, kind) }

    private fun update(context: Context, provider: Class<out StatsWidgetProvider>, kind: StatsKind) {
      val manager = AppWidgetManager.getInstance(context) ?: return
      val ids = manager.getAppWidgetIds(ComponentName(context, provider))
      if (ids.isEmpty()) return
      render(context, manager, ids, kind)
      wake(context, provider)
    }

    private fun render(context: Context, manager: AppWidgetManager, ids: IntArray, kind: StatsKind) {
      val stats = StatsStore.state(context)
      val timer = TimerStore.state(context)
      val habits = HabitStore.state(context)
      val now = System.currentTimeMillis()
      for (id in ids) {
        try {
          val options = manager.getAppWidgetOptions(id)
          manager.updateAppWidget(id, StatsRenderer.build(context, options, kind, stats, timer, habits, now))
        } catch (e: RuntimeException) {
          // A host that went away mid-update; the next update redraws it.
          Log.w(TAG, "stats widget $id not updated", e)
        }
      }
    }

    /** The next day begins at midnight; a running timer's time grows before that. */
    private fun wake(context: Context, provider: Class<out StatsWidgetProvider>) {
      val running = TimerStore.state(context)?.running != null
      val grows = provider == TimeStatsWidget::class.java || provider == AllStatsWidget::class.java
      val midnight = Midnight.next()
      val at = if (running && grows) min(midnight, System.currentTimeMillis() + WHILE_RUNNING_MS) else midnight
      Midnight.arm(context, wakeIntent(context, provider), at)
    }

    private fun wakeAction(context: Context) = "${context.packageName}.stats.WAKE"

    private fun wakeIntent(context: Context, provider: Class<out StatsWidgetProvider>): PendingIntent =
        PendingIntent.getBroadcast(
            context,
            0,
            Intent(context, provider).setAction(wakeAction(context)),
            PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT,
        )
  }
}

internal class MoneyStatsWidget : StatsWidgetProvider(StatsKind.MONEY)

internal class TimeStatsWidget : StatsWidgetProvider(StatsKind.TIME)

internal class HabitStatsWidget : StatsWidgetProvider(StatsKind.HABITS)

internal class AllStatsWidget : StatsWidgetProvider(StatsKind.ALL)
