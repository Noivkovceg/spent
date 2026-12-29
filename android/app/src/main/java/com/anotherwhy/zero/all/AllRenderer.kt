package com.anotherwhy.zero.all

import android.appwidget.AppWidgetManager
import android.content.Context
import android.content.res.Configuration
import android.graphics.Color
import android.os.Build
import android.os.Bundle
import android.os.SystemClock
import android.util.SizeF
import android.view.View
import android.widget.RemoteViews
import com.anotherwhy.zero.R
import com.anotherwhy.zero.habits.HabitRenderer
import com.anotherwhy.zero.habits.HabitState
import com.anotherwhy.zero.quickadd.QuickAdd
import com.anotherwhy.zero.timer.TimerRenderer
import com.anotherwhy.zero.timer.TimerState
import com.anotherwhy.zero.widget.WidgetSnapshot
import java.util.Calendar
import kotlin.math.max

/**
 * Draws the card with everything: the month's money, the timer, and as many of today's habits as its
 * size has room for. It keeps no data of its own: it reads what the app writes for the other three
 * widgets, and its buttons are theirs. Its colours are the accent colour's, as the timer's and the habits'.
 */
internal object AllRenderer {
  private const val NARROW_DP = 170f
  /** The money and the timer: 48 dp to touch each, with the space round them. */
  private const val BASE_DP = 121f
  private const val BUDGET_DP = 22f
  /** The habits' heading, and the line over it. */
  private const val HEAD_DP = 37f
  private const val MOST_ROWS = 5
  private const val BAR_MAX = 1000
  /** Two amounts longer than this together would be cut on the narrowest wide card: the month's stays. */
  private const val MOST_LETTERS = 26

  /** What a size has room for; [rows] of habits, with -1 for not even their heading. */
  private class Room(val wide: Boolean, val budget: Boolean, val rows: Int)

  fun build(
      context: Context,
      options: Bundle?,
      stored: WidgetSnapshot?,
      timer: TimerState?,
      habits: HabitState?,
  ): RemoteViews {
    val money = stored?.asOf(Calendar.getInstance())
    if (money == null || !money.ready || timer == null || !timer.ready || habits == null) return begin(context)
    val now = System.currentTimeMillis()
    // Nothing for today: the heading alone would say nothing, the sentence under it needs a row.
    val headAlone = !habits.on(now)?.habits.isNullOrEmpty()
    val budgetDp = if (money.budget == null) 0f else BUDGET_DP

    fun heights(wide: Boolean): Map<Float, Room> = buildMap {
      put(BASE_DP, Room(wide, budget = false, rows = -1))
      put(BASE_DP + budgetDp, Room(wide, budget = true, rows = -1))
      if (headAlone) put(BASE_DP + budgetDp + HEAD_DP, Room(wide, budget = true, rows = 0))
      for (rows in 1..MOST_ROWS) {
        put(BASE_DP + budgetDp + HEAD_DP + rows * HabitRenderer.ROW_DP, Room(wide, budget = true, rows = rows))
      }
    }

    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
      // The launcher picks the largest that fits, and the smallest when none does (at most 16 of them).
      return RemoteViews(
          buildMap {
            for (wide in listOf(false, true)) {
              for ((height, room) in heights(wide)) {
                put(SizeF(if (wide) HabitRenderer.TWO_COLUMNS_DP else NARROW_DP, height), bind(context, money, timer, habits, room, now))
              }
            }
          })
    }
    val wide = (options?.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH) ?: 0) >= HabitRenderer.TWO_COLUMNS_DP
    val height = options?.getInt(AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT) ?: 0
    val rooms = heights(wide)
    val fits = rooms.keys.filter { it <= height }.maxOrNull() ?: BASE_DP
    return bind(context, money, timer, habits, rooms.getValue(fits), now)
  }

  /** Before the app has written anything, or after the phone's date went back: one sentence. */
  private fun begin(context: Context): RemoteViews =
      RemoteViews(context.packageName, R.layout.spent_all).apply {
        setOnClickPendingIntent(android.R.id.background, TimerRenderer.openApp(context))
        setViewVisibility(R.id.all_message, View.VISIBLE)
        setViewVisibility(R.id.all_parts, View.GONE)
      }

  private fun bind(
      context: Context,
      money: WidgetSnapshot,
      timer: TimerState,
      habits: HabitState,
      room: Room,
      now: Long,
  ): RemoteViews {
    val views = RemoteViews(context.packageName, R.layout.spent_all)
    val night =
        context.resources.configuration.uiMode and Configuration.UI_MODE_NIGHT_MASK == Configuration.UI_MODE_NIGHT_YES
    val face = if (night) habits.dark else habits.light
    views.setOnClickPendingIntent(android.R.id.background, TimerRenderer.openApp(context))
    views.setInt(R.id.all_card, "setColorFilter", face.card)
    // Said each time, as everything here: a redraw reuses the views.
    views.setViewVisibility(R.id.all_message, View.GONE)
    views.setViewVisibility(R.id.all_parts, View.VISIBLE)
    money(context, views, money, face, room)
    timer(context, views, timer, face, now)
    views.setInt(R.id.all_line_timer, "setColorFilter", face.raise)
    val list = if (room.rows < 0) View.GONE else View.VISIBLE
    views.setViewVisibility(R.id.all_line_habits, list)
    views.setViewVisibility(R.id.all_habits, list)
    if (room.rows >= 0) {
      views.setInt(R.id.all_line_habits, "setColorFilter", face.raise)
      views.setOnClickPendingIntent(R.id.habits_head, HabitRenderer.openAll(context))
      HabitRenderer.list(context, views, habits, face, if (room.wide) 2 else 1, room.rows)
    }
    return views
  }

  private fun money(context: Context, views: RemoteViews, money: WidgetSnapshot, face: HabitState.Face, room: Room) {
    views.setTextViewText(R.id.all_month_label, money.monthLabel)
    views.setTextColor(R.id.all_month_label, face.quiet)
    views.setTextViewText(R.id.all_month, money.spentMonth)
    // The figures are spoken only through this: with amounts hidden it says so, never the mask.
    views.setContentDescription(R.id.all_figures, money.spokenSummary())
    val bothFit = room.wide && money.spentMonth.length + money.spentToday.length <= MOST_LETTERS
    views.setViewVisibility(R.id.all_today_group, if (bothFit) View.VISIBLE else View.GONE)
    views.setTextViewText(R.id.all_today_label, money.labels.today)
    views.setTextColor(R.id.all_today_label, face.quiet)
    views.setTextViewText(R.id.all_today, money.spentToday)
    views.setInt(R.id.all_add_icon, "setColorFilter", face.card)
    views.setContentDescription(R.id.all_add, money.labels.addExpense)
    views.setOnClickPendingIntent(R.id.all_add, QuickAdd.pendingIntent(context, 0))

    val budget = money.budget.takeIf { room.budget }
    views.setViewVisibility(R.id.all_budget, if (budget == null) View.GONE else View.VISIBLE)
    if (budget != null) {
      // Beside the words a narrow one has no room for a bar that says anything.
      views.setViewVisibility(R.id.all_budget_bar, if (room.wide) View.VISIBLE else View.GONE)
      views.setProgressBar(R.id.all_budget_bar, BAR_MAX, (budget.progress * BAR_MAX).toInt(), false)
      views.setTextViewText(R.id.all_budget_text, budget.text)
      views.setTextColor(R.id.all_budget_text, if (budget.over) face.mark else face.quiet)
    }
  }

  private fun timer(context: Context, views: RemoteViews, timer: TimerState, face: HabitState.Face, now: Long) {
    val running = timer.running
    views.setInt(R.id.all_timer_icon, "setColorFilter", face.card)
    views.setViewVisibility(R.id.all_clock, if (running == null) View.GONE else View.VISIBLE)
    views.setViewVisibility(R.id.all_total, if (running == null) View.VISIBLE else View.GONE)
    views.setTextColor(R.id.all_timer_label, if (running == null) face.quiet else Color.WHITE)
    if (running != null) {
      val title = running.title.ifEmpty { timer.word("noName") }
      views.setTextViewText(R.id.all_timer_label, title)
      views.setChronometer(R.id.all_clock, SystemClock.elapsedRealtime() - max(0L, now - running.startAt), null, true)
      views.setImageViewResource(R.id.all_timer_icon, R.drawable.ic_timer_stop)
      views.setContentDescription(R.id.all_timer_action, "${timer.word("stop")}, $title")
      views.setOnClickPendingIntent(R.id.all_timer_action, TimerRenderer.stop(context, running))
    } else {
      views.setTextViewText(R.id.all_timer_label, timer.word("today"))
      views.setTextViewText(R.id.all_total, timer.length(timer.totalAt(now)))
      views.setChronometer(R.id.all_clock, SystemClock.elapsedRealtime(), null, false)
      views.setImageViewResource(R.id.all_timer_icon, R.drawable.ic_timer_play)
      views.setContentDescription(R.id.all_timer_action, timer.word("start"))
      views.setOnClickPendingIntent(R.id.all_timer_action, TimerRenderer.start(context))
    }
  }
}
