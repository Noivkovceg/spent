package com.anotherwhy.zero.boards

import android.content.Context
import android.graphics.Color
import android.os.Bundle
import android.text.SpannableString
import android.text.Spanned
import android.text.style.StrikethroughSpan
import android.view.View
import android.widget.RemoteViews
import com.anotherwhy.zero.R
import com.anotherwhy.zero.habits.HabitState

/**
 * Draws the task list, in the manner of Google Tasks: a round to tick beside each task, its day under its
 * name, late ones first and what was done today last. A tap on the name opens the task.
 */
internal object TasksRenderer {
  private const val LIST = "zero://tasks"

  fun build(context: Context, options: Bundle?, state: PlanState?, now: Long): RemoteViews {
    if (state == null || !state.ready) return Look.say(context, R.layout.spent_board_list, state?.word("openToSee"))
    val face = Look.face(context, state.light, state.dark)
    val today = HabitState.dayOf(now)
    return Look.fitted(options, ListBoard.SIZES) { room ->
      Look.card(context, R.layout.spent_board_list, face, LIST).apply {
        val late = state.tasks.any { it.isLate(today) }
        ListBoard.head(
            context,
            this,
            room,
            face,
            title = state.word("tasks"),
            note = state.dueOn(today),
            noteColor = if (late) Look.LATE else face.quiet,
            add = state.word("add"),
        )
        if (room.hasList) {
          ListBoard.fill(
              context,
              this,
              face,
              rows = state.tasks.map { task -> ListBoard.Row(task.id) { row(context, state, face, task, today, room.isNarrow, it) } },
              empty = state.word("noTasks"),
              more = { state.word("more").replace("{n}", (it + state.tasksMore).toString()) to LIST },
              height = Look.sizeOf(options).second,
          )
        }
      }
    }
  }

  private fun row(
      context: Context,
      state: PlanState,
      face: HabitState.Face,
      task: PlanState.Task,
      today: String,
      isNarrow: Boolean,
      taps: Taps,
  ): RemoteViews =
      RemoteViews(context.packageName, R.layout.spent_task_row).apply {
        mark(this, face, task.done)
        setContentDescription(R.id.task_tick, state.word(if (task.done) "untick" else "tick").replace("{t}", task.title))
        taps.tick(this, R.id.task_tick, task.id, !task.done)
        setTextViewText(R.id.task_name, titleOf(task.title, task.done))
        setTextColor(R.id.task_name, if (task.done) face.quiet else Color.WHITE)
        val day = whenOf(state, task, today)
        setViewVisibility(R.id.task_day, if (day.isEmpty()) View.GONE else View.VISIBLE)
        setTextViewText(R.id.task_day, day)
        setTextColor(
            R.id.task_day,
            if (task.isLate(today)) Look.LATE else if (task.isDue(today)) face.mark else face.quiet,
        )
        setViewVisibility(R.id.task_star, if (task.starred && !isNarrow) View.VISIBLE else View.GONE)
        setInt(R.id.task_star, "setColorFilter", face.mark)
        val says = state.word("open").replace("{t}", task.title)
        setContentDescription(R.id.task_open, if (day.isEmpty()) says else "$says, $day")
        taps.open(this, R.id.task_open, linkOf(task.id))
      }

  fun mark(views: RemoteViews, face: HabitState.Face, done: Boolean) {
    views.setImageViewResource(R.id.task_mark, if (done) R.drawable.ic_habit_done else R.drawable.ic_habit_open)
    views.setInt(R.id.task_mark, "setColorFilter", if (done) face.mark else face.quiet)
  }

  /** A done one is struck through. */
  fun titleOf(title: String, done: Boolean): CharSequence =
      if (!done) title
      else SpannableString(title).apply { setSpan(StrikethroughSpan(), 0, length, Spanned.SPAN_EXCLUSIVE_EXCLUSIVE) }

  fun linkOf(taskId: String) = "zero://task?taskId=${android.net.Uri.encode(taskId)}"

  /** "Today, 14:30"; empty for a task with no day. */
  private fun whenOf(state: PlanState, task: PlanState.Task, today: String): String {
    val day =
        when (task.day) {
          "" -> return ""
          today -> state.word("today")
          Days.shift(today, 1) -> state.word("tomorrow")
          Days.shift(today, -1) -> state.word("yesterday")
          else -> task.date
        }
    return if (task.at.isEmpty()) day else state.word("dayAt").replace("{d}", day).replace("{t}", task.at)
  }
}
