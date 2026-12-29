package com.anotherwhy.zero.boards

import android.content.Context
import android.os.Bundle
import android.util.SizeF
import android.view.View
import android.widget.RemoteViews
import com.anotherwhy.zero.R
import com.anotherwhy.zero.habits.HabitRenderer
import com.anotherwhy.zero.habits.HabitState

/**
 * Draws the diary: a button for an empty page, and on which of the last seven days something was written.
 * What was written is never on the home screen, where anyone may see it.
 */
internal object DiaryRenderer {
  private const val DAYS = 7
  private val SIZES = mapOf(SizeF(110f, 40f) to false, SizeF(110f, 104f) to true)
  private val MARKS = intArrayOf(R.id.diary_mark_1, R.id.diary_mark_2, R.id.diary_mark_3, R.id.diary_mark_4, R.id.diary_mark_5, R.id.diary_mark_6, R.id.diary_mark_7)
  private val LETTERS = intArrayOf(R.id.diary_letter_1, R.id.diary_letter_2, R.id.diary_letter_3, R.id.diary_letter_4, R.id.diary_letter_5, R.id.diary_letter_6, R.id.diary_letter_7)

  fun build(context: Context, options: Bundle?, state: PlanState?, now: Long): RemoteViews {
    if (state == null || !state.ready) return Look.say(context, R.layout.spent_diary, state?.word("openToSee"))
    val face = Look.face(context, state.light, state.dark)
    val today = HabitState.dayOf(now)
    val days = (DAYS - 1 downTo 0).map { Days.shift(today, -it) }
    val count = days.count { it in state.written }
    return Look.fitted(options, SIZES) { hasDays ->
      Look.card(context, R.layout.spent_diary, face, "zero://diary").apply {
        setTextViewText(R.id.diary_title, state.word("diary"))
        setTextViewText(R.id.diary_note, state.word(if (today in state.written) "wrote" else "notYet"))
        setTextColor(R.id.diary_note, face.quiet)
        setInt(R.id.diary_write_face, "setColorFilter", face.mark)
        setInt(R.id.diary_write_icon, "setColorFilter", face.card)
        setContentDescription(R.id.diary_write, state.word("write"))
        setOnClickPendingIntent(R.id.diary_write, HabitRenderer.open(context, "zero://diary/write"))
        setViewVisibility(R.id.diary_days, if (hasDays) View.VISIBLE else View.GONE)
        setContentDescription(R.id.diary_days, state.word("daysWritten").replace("{n}", count.toString()))
        days.forEachIndexed { at, day ->
          val isWritten = day in state.written
          setImageViewResource(MARKS[at], if (isWritten) R.drawable.ic_habit_done else R.drawable.ic_habit_open)
          setInt(MARKS[at], "setColorFilter", if (isWritten) face.mark else face.raise)
          setTextViewText(LETTERS[at], state.letters.getOrNull((Days.weekday(day) - state.weekStart + DAYS) % DAYS).orEmpty())
          setTextColor(LETTERS[at], if (day == today) face.mark else face.quiet)
        }
      }
    }
  }
}
