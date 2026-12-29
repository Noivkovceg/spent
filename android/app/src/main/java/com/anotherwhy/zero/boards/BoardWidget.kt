package com.anotherwhy.zero.boards

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.os.Bundle
import android.util.Log
import android.widget.RemoteViews
import com.anotherwhy.zero.habits.HabitState
import com.anotherwhy.zero.habits.HabitStore
import com.anotherwhy.zero.timer.TimerStore
import com.anotherwhy.zero.widget.Midnight
import com.anotherwhy.zero.widget.WidgetStore
import kotlin.concurrent.thread

/**
 * A widget of one thing (Spent): the task list, the schedule, the month, the diary, quick buttons, what is
 * left to spend, a week of habits, one habit, the phone. Each is a widget of its own in the picker. They keep
 * no data: they draw what the app wrote, and are redrawn when that changes, at midnight, or at [next].
 */
internal sealed class BoardWidget : AppWidgetProvider() {

  abstract fun draw(context: Context, id: Int, options: Bundle?, now: Long): RemoteViews

  /** When it has to be drawn again with nothing written meanwhile. */
  open fun next(context: Context, now: Long): Long = Midnight.next()

  /** A new day, or the clock was set. */
  open fun begin(context: Context, ids: IntArray) = Unit

  /** What takes a while to read is read beside the main thread. */
  open val slow: Boolean = false

  override fun onUpdate(context: Context, manager: AppWidgetManager, ids: IntArray) {
    render(context, manager, ids)
    arm(context)
  }

  override fun onAppWidgetOptionsChanged(context: Context, manager: AppWidgetManager, id: Int, options: Bundle) =
      render(context, manager, intArrayOf(id))

  override fun onDisabled(context: Context) = Midnight.disarm(context, wakeIntent(context))

  override fun onReceive(context: Context, intent: Intent) {
    super.onReceive(context, intent)
    when (intent.action) {
      wakeAction(context),
      Intent.ACTION_TIME_CHANGED,
      Intent.ACTION_TIMEZONE_CHANGED -> redraw(context, isWake = true)
    }
  }

  protected fun redraw(context: Context, isWake: Boolean) {
    val manager = AppWidgetManager.getInstance(context) ?: return
    val ids = manager.getAppWidgetIds(ComponentName(context, javaClass))
    if (ids.isEmpty()) return
    if (isWake) begin(context, ids)
    render(context, manager, ids)
    arm(context)
  }

  protected fun render(context: Context, manager: AppWidgetManager, ids: IntArray) {
    if (!slow) return renderNow(context, manager, ids)
    val broadcast: PendingResult? = goAsync()
    thread(name = "widget") {
      try {
        renderNow(context, manager, ids)
      } finally {
        broadcast?.finish()
      }
    }
  }

  private fun renderNow(context: Context, manager: AppWidgetManager, ids: IntArray) {
    for (id in ids) {
      try {
        manager.updateAppWidget(id, draw(context, id, manager.getAppWidgetOptions(id), System.currentTimeMillis()))
      } catch (e: RuntimeException) {
        // A host that went away mid-update; the next update redraws it.
        Log.w(TAG, "${javaClass.simpleName} $id not updated", e)
      }
    }
  }

  private fun arm(context: Context) =
      Midnight.arm(context, wakeIntent(context), minOf(Midnight.next(), next(context, System.currentTimeMillis())))

  private fun wakeIntent(context: Context): PendingIntent =
      PendingIntent.getBroadcast(
          context,
          0,
          Intent(context, javaClass).setAction(wakeAction(context)),
          PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT,
      )

  companion object {
    private const val TAG = "BoardWidget"

    /** Those that show the plans, or take their words and colours from them. */
    val PLAN: List<BoardWidget>
      get() = listOf(TasksWidget(), ScheduleWidget(), MonthWidget(), DiaryWidget(), QuickWidget(), ScreenWidget())

    val BUDGET: List<BoardWidget>
      get() = listOf(BudgetWidget())

    val HABITS: List<BoardWidget>
      get() = listOf(HabitWeekWidget(), HabitOneWidget())

    val TIMER: List<BoardWidget>
      get() = listOf(QuickWidget())

    /** Redraws those of [widgets] that are placed. */
    fun redraw(context: Context, widgets: List<BoardWidget>) = widgets.forEach { it.redraw(context, isWake = false) }

    /** Ours by the installed package's name, so a test build beside the real one never shares it. */
    fun wakeAction(context: Context) = "${context.packageName}.board.WAKE"
  }
}

internal class TasksWidget : BoardWidget() {
  override fun draw(context: Context, id: Int, options: Bundle?, now: Long) =
      TasksRenderer.build(context, options, BoardStore.plan(context), now)
}

internal class ScheduleWidget : BoardWidget() {
  override fun draw(context: Context, id: Int, options: Bundle?, now: Long) =
      ScheduleRenderer.build(context, options, BoardStore.plan(context), now)

  /** What is over leaves the list, what begins is marked. */
  override fun next(context: Context, now: Long): Long =
      ScheduleRenderer.nextChange(BoardStore.plan(context), now) ?: super.next(context, now)
}

internal class MonthWidget : BoardWidget() {
  override fun draw(context: Context, id: Int, options: Bundle?, now: Long) =
      MonthRenderer.build(context, options, id, BoardStore.plan(context), BoardStore.month(context, id), now)

  /** Back to the month it is now. */
  override fun begin(context: Context, ids: IntArray) = ids.forEach { BoardStore.setMonth(context, it, null) }

  override fun onDeleted(context: Context, ids: IntArray) = begin(context, ids)

  override fun onReceive(context: Context, intent: Intent) {
    super.onReceive(context, intent)
    if (intent.action != turnAction(context)) return
    val id = intent.getIntExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, AppWidgetManager.INVALID_APPWIDGET_ID)
    BoardStore.setMonth(context, id, intent.getStringExtra(EXTRA_MONTH))
    AppWidgetManager.getInstance(context)?.let { render(context, it, intArrayOf(id)) }
  }

  companion object {
    const val EXTRA_MONTH = "month"

    fun turnAction(context: Context) = "${context.packageName}.board.TURN"
  }
}

internal class DiaryWidget : BoardWidget() {
  override fun draw(context: Context, id: Int, options: Bundle?, now: Long) =
      DiaryRenderer.build(context, options, BoardStore.plan(context), now)
}

internal class QuickWidget : BoardWidget() {
  override fun draw(context: Context, id: Int, options: Bundle?, now: Long) =
      QuickRenderer.build(context, options, BoardStore.plan(context), TimerStore.state(context), WidgetStore.read(context))
}

internal class BudgetWidget : BoardWidget() {
  override fun draw(context: Context, id: Int, options: Bundle?, now: Long) =
      BudgetRenderer.build(context, options, BoardStore.budget(context), now)
}

internal class HabitWeekWidget : BoardWidget() {
  override fun draw(context: Context, id: Int, options: Bundle?, now: Long) =
      HabitBoards.week(context, options, HabitStore.state(context), now)
}

internal class HabitOneWidget : BoardWidget() {
  override fun draw(context: Context, id: Int, options: Bundle?, now: Long): RemoteViews =
      HabitBoards.one(context, options, id, HabitStore.state(context), BoardStore.habit(context, id), now)

  override fun onDeleted(context: Context, ids: IntArray) = ids.forEach { BoardStore.setHabit(context, it, null) }
}

internal class ScreenWidget : BoardWidget() {
  override val slow = true

  override fun draw(context: Context, id: Int, options: Bundle?, now: Long): RemoteViews =
      ScreenRenderer.build(context, options, BoardStore.plan(context), TimerStore.state(context), ScreenToday.read(context, now))
}
