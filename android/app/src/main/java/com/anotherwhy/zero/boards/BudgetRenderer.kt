package com.anotherwhy.zero.boards

import android.content.Context
import android.os.Bundle
import android.util.SizeF
import android.view.View
import android.widget.RemoteViews
import com.anotherwhy.zero.R
import com.anotherwhy.zero.habits.HabitState
import kotlin.math.roundToInt

/**
 * Draws what is left to spend: a ring that empties as the month's budget goes, the amount left, and today's
 * part of it. The smallest has the ring alone. With amounts hidden the ring says nothing either.
 */
internal object BudgetRenderer {
  private const val HOME = "zero://money"
  /** A drawable's level when it is full. */
  private const val FULL = 10_000

  private enum class Shape { RING, WORDS, SIDE, TALL, BIG }

  private val SIZES =
      mapOf(
          SizeF(40f, 40f) to Shape.RING,
          SizeF(110f, 40f) to Shape.WORDS,
          SizeF(110f, 130f) to Shape.TALL,
          SizeF(180f, 60f) to Shape.SIDE,
          SizeF(270f, 124f) to Shape.BIG,
      )

  fun build(context: Context, options: Bundle?, state: BudgetState?, now: Long): RemoteViews {
    if (state == null || !state.ready) return Look.say(context, R.layout.spent_budget, state?.word("openToSee"))
    val face = Look.face(context, state.light, state.dark)
    if (!state.hasBudget && !state.hidden) return Look.say(context, R.layout.spent_budget, state.word("noBudget"), face, HOME)
    val day = state.days.firstOrNull { it.day == HabitState.dayOf(now) }
    // A new month the app has not seen yet.
    if (day == null && !state.hidden) return Look.say(context, R.layout.spent_budget, state.word("openToSee"), face, HOME)
    return Look.fitted(options, SIZES) { shape ->
      val layout =
          when (shape) {
            Shape.RING -> R.layout.spent_budget_ring
            Shape.TALL -> R.layout.spent_budget_tall
            Shape.BIG -> R.layout.spent_budget_big
            else -> R.layout.spent_budget
          }
      Look.card(context, layout, face, HOME).apply {
        val left = if (day == null) 0.0 else 1 - day.spent
        setViewVisibility(R.id.budget_ring_box, if (shape == Shape.WORDS) View.GONE else View.VISIBLE)
        setInt(R.id.budget_track, "setColorFilter", if (day?.over == true) Look.LATE else face.raise)
        setInt(R.id.budget_track, "setImageLevel", FULL)
        setInt(R.id.budget_ring, "setColorFilter", face.mark)
        setInt(R.id.budget_ring, "setImageLevel", (left * FULL).roundToInt())
        setTextViewText(R.id.budget_part, if (day == null) state.word("mask") else "${(left * 100).roundToInt()}%")
        setTextViewText(R.id.budget_title, day?.title ?: state.word("left"))
        setTextColor(R.id.budget_title, if (day?.over == true) Look.LATE else face.quiet)
        setTextViewText(R.id.budget_figure, day?.figure ?: state.word("mask"))
        val note = day?.note.orEmpty()
        setViewVisibility(R.id.budget_note, if (note.isEmpty() || shape == Shape.WORDS) View.GONE else View.VISIBLE)
        setTextViewText(R.id.budget_note, note)
        setTextColor(R.id.budget_note, face.quiet)
        // Hidden, it says so, never the mask.
        setContentDescription(
            R.id.board_body,
            if (day == null) state.word("hidden") else listOf(day.title, day.figure, day.note).filter { it.isNotEmpty() }.joinToString(),
        )
      }
    }
  }
}
