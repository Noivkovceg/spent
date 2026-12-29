package com.anotherwhy.zero.boards

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.content.Context
import android.content.Intent
import android.graphics.Color
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.util.SizeF
import android.view.View
import android.widget.RemoteViews
import com.anotherwhy.zero.R
import com.anotherwhy.zero.habits.HabitRenderer
import com.anotherwhy.zero.habits.HabitState

/**
 * Draws a month, in the manner of Google Calendar's: today in a full round, arrows to the months around it,
 * and what is on a day as points in its colour, or by name where a day has the room. A tap opens the day.
 */
internal object MonthRenderer {
  private enum class Marks { NONE, POINTS, NAMES }

  private class Room(val marks: Marks, val isNarrow: Boolean)

  /** All that is not the weeks, and a week with points under its numbers. */
  private const val HEAD_DP = 66f
  private const val WEEK_DP = 24f
  private const val LEAST_DP = 170f
  private const val TITLE_DP = 236f
  private const val WEEK = 7
  private val POINTS = intArrayOf(R.id.month_point_1, R.id.month_point_2, R.id.month_point_3)
  private val NAMES = intArrayOf(R.id.month_name_1, R.id.month_name_2, R.id.month_name_3)
  private val LETTERS =
      intArrayOf(
          R.id.month_letter_1,
          R.id.month_letter_2,
          R.id.month_letter_3,
          R.id.month_letter_4,
          R.id.month_letter_5,
          R.id.month_letter_6,
          R.id.month_letter_7,
      )

  /** [turned] is the month the arrows have reached, null for the one it is now. */
  fun build(context: Context, options: Bundle?, id: Int, state: PlanState?, turned: String?, now: Long): RemoteViews {
    if (state == null || !state.ready) return Look.say(context, R.layout.spent_month, state?.word("openToSee"))
    val face = Look.face(context, state.light, state.dark)
    val today = HabitState.dayOf(now)
    val at = state.months.indexOfFirst { it.key == (turned ?: today.take(7)) }
    // The app was last open months ago.
    if (at < 0) return Look.say(context, R.layout.spent_month, state.word("openToSee"), face)
    val month = state.months[at]
    val weeks = daysOf(month.key, state.weekStart).chunked(WEEK)
    val pointed = HEAD_DP + weeks.size * WEEK_DP
    val sizes =
        mapOf(
            // Six weeks in the least height have no room for points under the numbers.
            SizeF(LEAST_DP, LEAST_DP) to Room(Marks.NONE, isNarrow = true),
            SizeF(LEAST_DP, pointed) to Room(Marks.POINTS, isNarrow = true),
            SizeF(TITLE_DP, LEAST_DP) to Room(Marks.NONE, isNarrow = false),
            SizeF(TITLE_DP, pointed) to Room(Marks.POINTS, isNarrow = false),
            SizeF(260f, 330f) to Room(Marks.NAMES, isNarrow = false),
        )
    return Look.fitted(options, sizes) { room ->
      Look.card(context, R.layout.spent_month, face, ScheduleRenderer.linkOf(if (month.key == today.take(7)) today else "${month.key}-01"))
          .apply {
            setTextViewText(R.id.month_title, if (room.isNarrow) month.short else month.name)
            setContentDescription(R.id.month_title, month.name)
            arrow(context, this, face, id, R.id.month_back, R.id.month_back_icon, state.months.getOrNull(at - 1), state.word("monthBefore"))
            arrow(context, this, face, id, R.id.month_next, R.id.month_next_icon, state.months.getOrNull(at + 1), state.word("monthAfter"))
            LETTERS.forEachIndexed { day, view ->
              setTextViewText(view, state.letters.getOrNull(day).orEmpty())
              setTextColor(view, face.quiet)
            }
            removeAllViews(R.id.month_weeks)
            weeks.forEach { week ->
              val line = RemoteViews(context.packageName, R.layout.spent_month_week)
              week.forEach { line.addView(R.id.month_week, day(context, state, face, it, today, room.marks)) }
              addView(R.id.month_weeks, line)
            }
          }
    }
  }

  /** The month's days in whole weeks; null before the first and after the last. */
  fun daysOf(month: String, weekStart: Int): List<String?> {
    val before = (Days.weekday("$month-01") - weekStart + WEEK) % WEEK
    val days = List<String?>(before) { null } + (1..Days.daysIn(month)).map { "$month-${it.toString().padStart(2, '0')}" }
    return days + List(((-days.size % WEEK) + WEEK) % WEEK) { null }
  }

  private fun arrow(
      context: Context,
      views: RemoteViews,
      face: HabitState.Face,
      id: Int,
      view: Int,
      icon: Int,
      to: PlanState.Month?,
      says: String,
  ) {
    views.setViewVisibility(view, if (to == null) View.INVISIBLE else View.VISIBLE)
    views.setInt(icon, "setColorFilter", face.quiet)
    views.setContentDescription(view, says)
    if (to != null) views.setOnClickPendingIntent(view, turn(context, id, to.key, view))
  }

  /** Goes to a month, rather than one on: two quick taps before it is redrawn go there once. */
  private fun turn(context: Context, id: Int, month: String, view: Int): PendingIntent =
      PendingIntent.getBroadcast(
          context,
          0,
          Intent(context, MonthWidget::class.java)
              .setAction(MonthWidget.turnAction(context))
              // Its own address keeps one widget's arrow from another's.
              .setData(Uri.parse("zero-month:$id/${if (view == R.id.month_back) "back" else "next"}"))
              .putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, id)
              .putExtra(MonthWidget.EXTRA_MONTH, month),
          PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT,
      )

  private fun day(
      context: Context,
      state: PlanState,
      face: HabitState.Face,
      day: String?,
      today: String,
      shown: Marks,
  ): RemoteViews =
      RemoteViews(context.packageName, R.layout.spent_month_day).apply {
        setViewVisibility(R.id.month_day, if (day == null) View.INVISIBLE else View.VISIBLE)
        if (day == null) return@apply
        val isToday = day == today
        setTextViewText(R.id.month_number, day.takeLast(2).trimStart('0'))
        setTextColor(R.id.month_number, if (isToday) face.card else Color.WHITE)
        setViewVisibility(R.id.month_today, if (isToday) View.VISIBLE else View.GONE)
        setInt(R.id.month_today, "setColorFilter", face.mark)
        val marks = state.marks[day].orEmpty()
        setContentDescription(R.id.month_day, (listOf(day.takeLast(2).trimStart('0')) + marks.map { it.title }).joinToString())
        setOnClickPendingIntent(R.id.month_day, HabitRenderer.open(context, ScheduleRenderer.linkOf(day)))
        setViewVisibility(R.id.month_points, if (shown != Marks.POINTS || marks.isEmpty()) View.GONE else View.VISIBLE)
        POINTS.forEachIndexed { at, view ->
          val mark = marks.getOrNull(at)
          setViewVisibility(view, if (mark == null) View.GONE else View.VISIBLE)
          if (mark != null) setInt(view, "setColorFilter", if (mark.done) face.raise else Look.color(mark.color, face.quiet))
        }
        NAMES.forEachIndexed { at, view -> name(this, view, face, marks.getOrNull(at).takeIf { shown == Marks.NAMES }) }
      }

  private fun name(views: RemoteViews, view: Int, face: HabitState.Face, mark: PlanState.Mark?) {
    views.setViewVisibility(view, if (mark == null) View.GONE else View.VISIBLE)
    if (mark == null) return
    val tile = Look.color(mark.color, face.raise)
    views.setTextViewText(view, TasksRenderer.titleOf(mark.title, mark.done))
    views.setTextColor(view, if (mark.done) face.quiet else Look.inkOn(tile))
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
      views.setColorStateList(view, "setBackgroundTintList", android.content.res.ColorStateList.valueOf(tile))
    } else {
      views.setInt(view, "setBackgroundColor", tile)
    }
  }
}
