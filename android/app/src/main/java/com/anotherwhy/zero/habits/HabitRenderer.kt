package com.anotherwhy.zero.habits

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.content.Context
import android.content.Intent
import android.content.res.Configuration
import android.graphics.Color
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.util.SizeF
import android.view.View
import android.widget.RemoteViews
import com.anotherwhy.zero.AppActivity
import com.anotherwhy.zero.R
import com.anotherwhy.zero.timer.TimerRenderer

/**
 * Draws the habits widget: today's habits in one or two columns, as many as its size has room for. As
 * in the timer's, the pictures are white shapes tinted in code, in the accent colour picked in the app.
 */
internal object HabitRenderer {
  /** The least width, in dp, for two columns. */
  const val TWO_COLUMNS_DP = 240f
  private const val ONE_COLUMN_DP = 110f
  /** The heading with the space round it, and one row: a full touch target. */
  private const val HEAD_DP = 46f
  const val ROW_DP = 48f
  private const val MOST_ROWS = 6

  /** From this text size on, the second line of a cell has no room: the figure is only spoken. */
  private const val LARGE_TEXT = 1.4f

  private const val FLAGS = PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT

  fun build(context: Context, options: Bundle?, state: HabitState?): RemoteViews {
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
      // The launcher picks the largest that fits.
      val sizes = mutableMapOf(SizeF(ONE_COLUMN_DP, 40f) to bind(context, state, 1, 0))
      for (rows in 1..MOST_ROWS) {
        val height = HEAD_DP + rows * ROW_DP
        sizes[SizeF(ONE_COLUMN_DP, height)] = bind(context, state, 1, rows)
        sizes[SizeF(TWO_COLUMNS_DP, height)] = bind(context, state, 2, rows)
      }
      return RemoteViews(sizes)
    }
    val width = options?.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH) ?: 0
    val height = options?.getInt(AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT) ?: 0
    return bind(
        context,
        state,
        if (width >= TWO_COLUMNS_DP) 2 else 1,
        ((height - HEAD_DP) / ROW_DP).toInt().coerceIn(0, MOST_ROWS),
    )
  }

  private fun bind(context: Context, state: HabitState?, columns: Int, rows: Int): RemoteViews {
    val views = RemoteViews(context.packageName, R.layout.spent_habits)
    if (state == null) {
      views.setOnClickPendingIntent(android.R.id.background, TimerRenderer.openApp(context))
      views.removeAllViews(R.id.habits_rows)
      views.setTextViewText(R.id.habits_title, context.getString(R.string.habit_widget_name))
      message(views, context.getString(R.string.habit_widget_open))
      return views
    }
    val night =
        context.resources.configuration.uiMode and Configuration.UI_MODE_NIGHT_MASK == Configuration.UI_MODE_NIGHT_YES
    val face = if (night) state.dark else state.light
    views.setOnClickPendingIntent(android.R.id.background, openAll(context))
    views.setInt(R.id.habits_card, "setColorFilter", face.card)
    list(context, views, state, face, columns, rows)
    return views
  }

  /** The heading and today's habits under it (layout/spent_habits_list): on their own card, or on the one with everything. */
  fun list(context: Context, views: RemoteViews, state: HabitState, face: HabitState.Face, columns: Int, rows: Int) {
    // Said each time: a redraw reuses the views, the rows of the last one with them.
    views.removeAllViews(R.id.habits_rows)
    views.setTextColor(R.id.habits_title, face.quiet)
    views.setTextViewText(R.id.habits_title, state.word("title"))

    val today = state.on(System.currentTimeMillis())
    if (today == null || today.habits.isEmpty()) {
      message(views, if (today == null) state.word("openToSee") else state.word("empty"))
      return
    }
    views.setViewVisibility(R.id.habits_message, View.GONE)
    views.setViewVisibility(R.id.habits_left, View.VISIBLE)
    views.setTextViewText(R.id.habits_left, state.left.getOrNull(today.left).orEmpty())
    views.setViewVisibility(R.id.habits_rows, if (rows == 0) View.GONE else View.VISIBLE)

    val room = rows * columns
    // With more habits than room, the last place says how many there are besides.
    val shown = if (today.habits.size <= room) today.habits else today.habits.take(maxOf(0, room - 1))
    val cells = shown.map { cell(context, state, face, today.day, it) }.toMutableList()
    if (shown.size < today.habits.size && room > 0) {
      cells += more(context, state, face, today.habits.size - shown.size)
    }
    for (row in cells.chunked(columns)) {
      val line = RemoteViews(context.packageName, R.layout.spent_habits_row)
      row.forEach { line.addView(R.id.habits_row, it) }
      // Half a row is as wide as the halves above it.
      repeat(columns - row.size) {
        line.addView(
            R.id.habits_row,
            RemoteViews(context.packageName, R.layout.spent_habits_cell).apply {
              setViewVisibility(R.id.habit_cell, View.INVISIBLE)
            })
      }
      views.addView(R.id.habits_rows, line)
    }
  }

  /** One sentence instead of the habits. */
  private fun message(views: RemoteViews, text: String) {
    views.setViewVisibility(R.id.habits_left, View.GONE)
    views.setViewVisibility(R.id.habits_rows, View.GONE)
    views.setViewVisibility(R.id.habits_message, View.VISIBLE)
    views.setTextViewText(R.id.habits_message, text)
  }

  /** A yes or no is ticked, or its tick taken back; a habit with a number opens, to say how much. */
  private fun cell(
      context: Context,
      state: HabitState,
      face: HabitState.Face,
      day: String,
      habit: HabitState.Habit,
  ): RemoteViews {
    val views = RemoteViews(context.packageName, R.layout.spent_habits_cell)
    val isNumber = habit.number.isNotEmpty()
    views.setInt(R.id.habit_face, "setColorFilter", face.raise)
    views.setImageViewResource(
        R.id.habit_mark,
        if (habit.done) R.drawable.ic_habit_done else if (habit.over) R.drawable.ic_habit_over else R.drawable.ic_habit_open)
    views.setInt(R.id.habit_mark, "setColorFilter", if (habit.done) face.mark else face.quiet)
    views.setTextViewText(R.id.habit_name, habit.title)
    views.setTextColor(R.id.habit_name, if (habit.done || habit.over) face.quiet else Color.WHITE)
    val twoLines = isNumber && context.resources.configuration.fontScale < LARGE_TEXT
    views.setViewVisibility(R.id.habit_number, if (twoLines) View.VISIBLE else View.GONE)
    views.setTextViewText(R.id.habit_number, habit.number)
    views.setTextColor(R.id.habit_number, face.quiet)
    val says = state.word(if (isNumber) "open" else if (habit.done) "untick" else "tick").replace("{t}", habit.title)
    views.setContentDescription(R.id.habit_cell, if (isNumber) "$says, ${habit.number}" else says)
    views.setOnClickPendingIntent(
        R.id.habit_cell,
        if (isNumber) open(context, "zero://habit?habitId=${Uri.encode(habit.id)}")
        else HabitWidgetProvider.set(context, habit.id, day, !habit.done),
    )
    return views
  }

  private fun more(context: Context, state: HabitState, face: HabitState.Face, count: Int): RemoteViews {
    val views = RemoteViews(context.packageName, R.layout.spent_habits_cell)
    val says = state.word("more").replace("{n}", count.toString())
    views.setViewVisibility(R.id.habit_face, View.GONE)
    views.setViewVisibility(R.id.habit_mark, View.GONE)
    views.setTextViewText(R.id.habit_name, says)
    views.setTextColor(R.id.habit_name, face.quiet)
    views.setContentDescription(R.id.habit_cell, says)
    views.setOnClickPendingIntent(R.id.habit_cell, openAll(context))
    return views
  }

  /** The habits' own page. */
  fun openAll(context: Context): PendingIntent = open(context, "zero://habits")

  /** A page of the app; the link keeps one habit's from another's. */
  fun open(context: Context, link: String): PendingIntent =
      PendingIntent.getActivity(
          context,
          0,
          Intent(Intent.ACTION_VIEW, Uri.parse(link))
              .setClass(context, AppActivity::class.java)
              .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK),
          FLAGS,
      )
}
