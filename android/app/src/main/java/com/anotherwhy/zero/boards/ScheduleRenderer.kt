package com.anotherwhy.zero.boards

import android.content.Context
import android.graphics.Color
import android.os.Bundle
import android.view.View
import android.widget.RemoteViews
import com.anotherwhy.zero.R
import com.anotherwhy.zero.habits.HabitState

/**
 * Draws the days ahead, in the manner of Google Calendar's schedule: the date on the left, and beside it what
 * is planned for that day, each on a tile in its colour. Today is always there, with what is still to come.
 */
internal object ScheduleRenderer {
  private class Line(val day: PlanState.Day, val item: PlanState.Item?, val isFirst: Boolean)

  fun build(context: Context, options: Bundle?, state: PlanState?, now: Long): RemoteViews {
    if (state == null || !state.ready) return Look.say(context, R.layout.spent_board_list, state?.word("openToSee"))
    val face = Look.face(context, state.light, state.dark)
    val today = HabitState.dayOf(now)
    val current = state.days.firstOrNull { it.day == today }
    // Two weeks after it was last opened there is nothing left to show.
    if (current == null) return Look.say(context, R.layout.spent_board_list, state.word("openToSee"), face)
    val lines = linesOf(state, today, now)
    return Look.fitted(options, ListBoard.SIZES) { room ->
      val name = if (room.isNarrow) current.short else current.name
      Look.card(context, R.layout.spent_board_list, face, linkOf(today)).apply {
        val next = lines.firstOrNull { it.item != null }
        ListBoard.head(
            context,
            this,
            room,
            face,
            // With no room for the list, the heading says what comes next.
            title = if (room.hasList || next == null) name else next.item?.title.orEmpty(),
            note = if (room.hasList) "" else if (next == null) state.word("nothingPlanned") else whenOf(state, next, today),
            noteColor = face.quiet,
            add = state.word("add"),
        )
        if (room.hasList) {
          ListBoard.fill(
              context,
              this,
              face,
              rows =
                  lines.map { line ->
                    ListBoard.Row("${line.day.day} ${line.item?.task} ${line.item?.start} ${line.item?.title}") {
                      row(context, state, face, line, today, now, room.isNarrow, it)
                    }
                  },
              empty = "",
              more = { state.word("more").replace("{n}", it.toString()) to linkOf(today) },
              height = Look.sizeOf(options).second,
          )
        }
      }
    }
  }

  /** When something of today begins or ends next; null when nothing does. */
  fun nextChange(state: PlanState?, now: Long): Long? =
      state?.days?.flatMap { day -> day.items.flatMap { listOf(it.start, it.end) } }?.filter { it > now }?.minOrNull()

  private fun linesOf(state: PlanState, today: String, now: Long): List<Line> =
      state.days
          .filter { it.day >= today }
          .flatMap { day ->
            // Today only what is not over: a block that ended is no plan any more, a task still is until it is done.
            val items =
                if (day.day == today) day.items.filter { if (it.task.isEmpty()) it.end > now else !it.done || it.end > now }
                else day.items
            when {
              items.isNotEmpty() -> items.mapIndexed { at, item -> Line(day, item, at == 0) }
              day.day == today -> listOf(Line(day, null, true))
              else -> emptyList()
            }
          }

  private fun row(
      context: Context,
      state: PlanState,
      face: HabitState.Face,
      line: Line,
      today: String,
      now: Long,
      isNarrow: Boolean,
      taps: Taps,
  ): RemoteViews =
      RemoteViews(context.packageName, R.layout.spent_plan_row).apply {
        val isToday = line.day.day == today
        val item = line.item
        setViewVisibility(R.id.plan_date, if (line.isFirst) View.VISIBLE else View.INVISIBLE)
        setTextViewText(R.id.plan_weekday, line.day.weekday)
        setTextColor(R.id.plan_weekday, if (isToday) face.mark else face.quiet)
        setTextViewText(R.id.plan_number, line.day.day.takeLast(2).trimStart('0'))
        setTextColor(R.id.plan_number, if (isToday) face.card else Color.WHITE)
        setViewVisibility(R.id.plan_today, if (isToday) View.VISIBLE else View.GONE)
        setInt(R.id.plan_today, "setColorFilter", face.mark)
        setContentDescription(R.id.plan_date, line.day.name)

        val tile = Look.color(item?.color.orEmpty(), face.raise)
        val ink = Look.inkOn(tile)
        setViewVisibility(R.id.plan_tile, if (item == null) View.GONE else View.VISIBLE)
        setInt(R.id.plan_tile, "setColorFilter", tile)
        val isTask = !item?.task.isNullOrEmpty()
        // A narrow one gives the names all its room: a task is ticked in the task list, or once opened.
        val hasTick = isTask && !isNarrow
        setViewVisibility(R.id.task_tick, if (hasTick) View.VISIBLE else View.GONE)
        setViewVisibility(R.id.plan_gap, if (hasTick) View.GONE else View.VISIBLE)
        for (view in intArrayOf(R.id.plan_title, R.id.plan_time)) setInt(view, "setMaxLines", if (isNarrow) 2 else 1)
        setTextViewText(R.id.plan_title, TasksRenderer.titleOf(item?.title ?: state.word("nothingPlanned"), item?.done == true))
        setTextColor(R.id.plan_title, if (item == null || item.done) face.quiet else ink)
        val time = if (item == null) "" else timeOf(state, item, now)
        setViewVisibility(R.id.plan_time, if (time.isEmpty()) View.GONE else View.VISIBLE)
        setTextViewText(R.id.plan_time, time)
        setTextColor(R.id.plan_time, if (item?.color.isNullOrEmpty()) face.quiet else ink)
        setContentDescription(R.id.plan_open, listOfNotNull(item?.title ?: state.word("nothingPlanned"), time.ifEmpty { null }).joinToString())
        if (item != null && isTask) {
          TasksRenderer.mark(this, face, item.done)
          setContentDescription(R.id.task_tick, state.word(if (item.done) "untick" else "tick").replace("{t}", item.title))
          taps.tick(this, R.id.task_tick, item.task, !item.done)
          taps.open(this, R.id.plan_open, TasksRenderer.linkOf(item.task))
        } else {
          taps.open(this, R.id.plan_open, linkOf(line.day.day))
        }
        taps.open(this, R.id.plan_date, linkOf(line.day.day))
      }

  private fun timeOf(state: PlanState, item: PlanState.Item, now: Long): String =
      when {
        item.start == 0L -> state.word("anyTime")
        item.start <= now && now < item.end -> "${state.word("now")} · ${item.at}"
        else -> item.at
      }

  private fun whenOf(state: PlanState, line: Line, today: String): String {
    val at = line.item?.at.orEmpty()
    if (line.day.day == today) return at.ifEmpty { state.word("today") }
    val day = if (line.day.day == Days.shift(today, 1)) state.word("tomorrow") else line.day.short
    return if (at.isEmpty()) day else state.word("dayAt").replace("{d}", day).replace("{t}", at)
  }

  fun linkOf(day: String) = "zero://calendar?day=$day"
}
