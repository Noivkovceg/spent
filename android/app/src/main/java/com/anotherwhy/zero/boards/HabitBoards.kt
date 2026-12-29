package com.anotherwhy.zero.boards

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.content.Context
import android.content.Intent
import android.graphics.Color
import android.net.Uri
import android.os.Bundle
import android.util.SizeF
import android.view.View
import android.widget.RemoteViews
import com.anotherwhy.zero.R
import com.anotherwhy.zero.habits.HabitRenderer
import com.anotherwhy.zero.habits.HabitState
import com.anotherwhy.zero.habits.HabitWidgetProvider

/**
 * Draws two more widgets of the habits: each habit's last seven days in a row, today's to be ticked, in the
 * manner of Loop Habit Tracker; and one habit alone, ticked with one tap.
 */
internal object HabitBoards {
  private const val ALL = "zero://habits"
  private const val DAYS = 7
  private const val FEW_DAYS = 3
  private const val NARROW_DP = 170f
  private const val WIDE_DP = 270f
  private const val HEAD_DP = 44f
  private const val MOST_ROWS = 7
  private val MARKS = intArrayOf(R.id.week_mark_1, R.id.week_mark_2, R.id.week_mark_3, R.id.week_mark_4, R.id.week_mark_5, R.id.week_mark_6, R.id.week_mark_7)
  private val LETTERS = intArrayOf(R.id.week_letter_1, R.id.week_letter_2, R.id.week_letter_3, R.id.week_letter_4, R.id.week_letter_5, R.id.week_letter_6, R.id.week_letter_7)

  private class Room(val days: Int, val rows: Int)

  /** One habit: its name on one line under its mark, on two, or beside it. */
  private enum class One { SMALL, TALL, WIDE }

  private val ONE_SIZES = mapOf(SizeF(40f, 40f) to One.SMALL, SizeF(40f, 76f) to One.TALL, SizeF(110f, 40f) to One.WIDE)

  fun week(context: Context, options: Bundle?, state: HabitState?, now: Long): RemoteViews {
    if (state == null) return Look.say(context, R.layout.spent_habit_week, null)
    val face = Look.face(context, state.light, state.dark)
    if (state.all.isEmpty()) return Look.say(context, R.layout.spent_habit_week, state.word("noHabits").ifEmpty { state.word("openToSee") }, face, ALL)
    val today = HabitState.dayOf(now)
    if (state.on(now) == null) return Look.say(context, R.layout.spent_habit_week, state.word("openToSee"), face)
    val days = (DAYS - 1 downTo 0).map { Days.shift(today, -it) }
    val sizes = LinkedHashMap<SizeF, Room>()
    for (rows in 1..MOST_ROWS) {
      val height = HEAD_DP + rows * HabitRenderer.ROW_DP
      sizes[SizeF(NARROW_DP, height)] = Room(FEW_DAYS, rows)
      sizes[SizeF(WIDE_DP, height)] = Room(DAYS, rows)
    }
    return Look.fitted(options, sizes) { room ->
      Look.card(context, R.layout.spent_habit_week, face, ALL).apply {
        val shown = state.all.take(room.rows)
        val besides = state.all.size - shown.size
        val title = state.word("title")
        // With more habits than room, the heading says how many there are besides.
        setTextViewText(R.id.week_title, if (besides == 0) title else "$title · ${state.word("more").replace("{n}", besides.toString())}")
        setTextColor(R.id.week_title, face.quiet)
        LETTERS.forEachIndexed { at, view ->
          setViewVisibility(view, if (at < DAYS - room.days) View.GONE else View.VISIBLE)
          setTextViewText(view, state.letters.getOrNull(Days.weekday(days[at])).orEmpty())
          setTextColor(view, if (at == DAYS - 1) face.mark else face.quiet)
        }
        removeAllViews(R.id.week_rows)
        shown.forEach { addView(R.id.week_rows, row(context, state, face, it, days, room.days, today)) }
      }
    }
  }

  private fun row(
      context: Context,
      state: HabitState,
      face: HabitState.Face,
      habit: HabitState.Named,
      days: List<String>,
      shown: Int,
      today: String,
  ): RemoteViews =
      RemoteViews(context.packageName, R.layout.spent_habit_week_row).apply {
        val marks = days.map { state.markOf(habit.id, it) }
        setTextViewText(R.id.week_name, habit.title)
        val kept = marks.count { it == "done" || it == "between" }
        setContentDescription(
            R.id.week_open,
            "${state.word("open").replace("{t}", habit.title)}, ${state.word("ofLastDays").replace("{n}", kept.toString())}",
        )
        setOnClickPendingIntent(R.id.week_open, HabitRenderer.open(context, linkOf(habit.id)))
        MARKS.forEachIndexed { at, view ->
          setViewVisibility(view, if (at < DAYS - shown) View.GONE else View.VISIBLE)
          paint(this, view, face, marks[at], isToday = at == DAYS - 1)
        }
        tap(context, this, R.id.week_today, state, habit, today, marks.last() == "done")
      }

  /** A tick for done, the same but quiet for a day its round is full without, a dash for one left out. */
  private fun paint(views: RemoteViews, view: Int, face: HabitState.Face, mark: String, isToday: Boolean) {
    views.setImageViewResource(
        view,
        when (mark) {
          "done",
          "between" -> R.drawable.ic_habit_done
          "skipped",
          "missed" -> R.drawable.ic_habit_over
          else -> R.drawable.ic_habit_open
        },
    )
    views.setInt(
        view,
        "setColorFilter",
        when (mark) {
          "done" -> face.mark
          "between",
          "skipped" -> face.quiet
          // Today's is still to be tapped; a day gone by is over.
          else -> if (isToday) face.quiet else face.raise
        },
    )
  }

  /** Ticks today's or takes the tick back; a habit with a number opens, to say how much. */
  private fun tap(
      context: Context,
      views: RemoteViews,
      view: Int,
      state: HabitState,
      habit: HabitState.Named,
      today: String,
      isDone: Boolean,
  ) {
    val says = state.word(if (habit.number) "open" else if (isDone) "untick" else "tick").replace("{t}", habit.title)
    views.setContentDescription(view, says)
    views.setOnClickPendingIntent(
        view,
        if (habit.number) HabitRenderer.open(context, linkOf(habit.id))
        else HabitWidgetProvider.set(context, habit.id, today, !isDone),
    )
  }

  private fun linkOf(habitId: String) = "zero://habit?habitId=${Uri.encode(habitId)}"

  /** One habit, [chosen] for widget [id]; until one is, or when it is gone, a tap lets it be chosen. */
  fun one(context: Context, options: Bundle?, id: Int, state: HabitState?, chosen: String?, now: Long): RemoteViews {
    if (state == null) return Look.say(context, R.layout.spent_habit_one, null)
    val face = Look.face(context, state.light, state.dark)
    if (state.all.isEmpty()) return Look.say(context, R.layout.spent_habit_one, state.word("noHabits").ifEmpty { state.word("openToSee") }, face, ALL)
    if (state.on(now) == null) return Look.say(context, R.layout.spent_habit_one, state.word("openToSee"), face)
    val habit = state.all.firstOrNull { it.id == chosen }
    val today = HabitState.dayOf(now)
    return Look.fitted(options, ONE_SIZES) { shape ->
      val isWide = shape == One.WIDE
      Look.card(context, if (isWide) R.layout.spent_habit_one_wide else R.layout.spent_habit_one, face, ALL).apply {
        val mark = habit?.let { state.markOf(it.id, today) } ?: "none"
        paint(this, R.id.one_mark, face, mark, isToday = true)
        val name = habit?.title ?: state.word("choose")
        setTextViewText(R.id.one_name, name)
        setTextColor(R.id.one_name, Color.WHITE)
        if (isWide) {
          val number = habit?.let { state.habit(it.id, today)?.number }.orEmpty()
          setViewVisibility(R.id.one_note, if (number.isEmpty()) View.GONE else View.VISIBLE)
          setTextViewText(R.id.one_note, number)
          setTextColor(R.id.one_note, face.quiet)
        } else {
          setViewVisibility(R.id.one_name, if (shape == One.TALL) View.GONE else View.VISIBLE)
          setViewVisibility(R.id.one_name_long, if (shape == One.TALL) View.VISIBLE else View.GONE)
          setTextViewText(R.id.one_name_long, name)
          setTextColor(R.id.one_name_long, Color.WHITE)
        }
        if (habit == null) {
          setContentDescription(R.id.board_body, state.word("choose"))
          setOnClickPendingIntent(R.id.board_body, choose(context, id))
        } else {
          tap(context, this, R.id.board_body, state, habit, today, mark == "done")
        }
      }
    }
  }

  private fun choose(context: Context, id: Int): PendingIntent =
      PendingIntent.getActivity(
          context,
          0,
          Intent(context, HabitChooseActivity::class.java)
              .setAction(AppWidgetManager.ACTION_APPWIDGET_CONFIGURE)
              .setData(Uri.parse("zero-choose:$id"))
              .putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, id)
              .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK),
          PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT,
      )
}
