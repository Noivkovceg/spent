package com.anotherwhy.zero.boards

import android.app.PendingIntent
import android.content.Context
import android.os.Bundle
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

/** Draws the quick buttons: one to five of them, by the room there is, the one used most first. */
internal object QuickRenderer {
  private const val MOST = 5
  /** In two rows they stand three and two, not four and one. */
  private const val MOST_IN_TWO_ROWS = 3
  /** One button to touch, with the space beside it. */
  private const val BUTTON_DP = 56f
  private const val PLAIN_DP = 40f
  /** A row with a word under each button. */
  private const val WORDS_DP = 80f

  private class Room(val columns: Int, val rows: Int, val hasWords: Boolean)

  private class Button(val icon: Int, val word: String, val says: String, val tap: PendingIntent, val isOn: Boolean = false)

  fun build(
      context: Context,
      options: Bundle?,
      plan: PlanState?,
      timer: TimerState?,
      money: WidgetSnapshot?,
  ): RemoteViews {
    if (plan == null || !plan.ready) return Look.say(context, R.layout.spent_quick, plan?.word("openToSee"))
    val face = Look.face(context, plan.light, plan.dark)
    val running = timer?.running
    val buttons =
        listOf(
            Button(R.drawable.ic_board_spend, plan.word("quickExpense"), money?.labels?.addExpense ?: plan.word("quickExpense"), QuickAdd.pendingIntent(context, 0), isOn = true),
            if (running == null) {
              Button(R.drawable.ic_timer_play, plan.word("quickTimer"), timer?.word("start") ?: plan.word("quickTimer"), TimerRenderer.start(context))
            } else {
              Button(R.drawable.ic_timer_stop, plan.word("quickTimer"), timer.word("stop"), TimerRenderer.stop(context, running), isOn = true)
            },
            Button(R.drawable.ic_board_task, plan.word("quickTask"), plan.word("add"), HabitRenderer.open(context, "zero://task")),
            Button(R.drawable.ic_board_pen, plan.word("diary"), plan.word("write"), HabitRenderer.open(context, "zero://diary/write")),
            Button(
                R.drawable.ic_board_income,
                plan.word("quickIncome"),
                money?.labels?.addIncome ?: plan.word("quickIncome"),
                QuickAdd.pendingIntent(context, 1, kind = QuickAdd.KIND_INCOME),
            ),
        )
    val sizes = LinkedHashMap<SizeF, Room>()
    for (columns in 1..MOST) {
      // The first is as narrow as a widget gets.
      val width = if (columns == 1) PLAIN_DP else columns * BUTTON_DP
      sizes[SizeF(width, PLAIN_DP)] = Room(columns, 1, hasWords = false)
      sizes[SizeF(width, WORDS_DP)] = Room(columns, 1, hasWords = true)
      if (columns < MOST) sizes[SizeF(width, 2 * WORDS_DP)] = Room(minOf(columns, MOST_IN_TWO_ROWS), 2, hasWords = true)
    }
    return Look.fitted(options, sizes) { room ->
      Look.card(context, R.layout.spent_quick, face, "zero://money").apply {
        removeAllViews(R.id.quick_rows)
        for (row in buttons.take(room.columns * room.rows).chunked(room.columns)) {
          val line = RemoteViews(context.packageName, R.layout.spent_quick_row)
          row.forEach { line.addView(R.id.quick_row, button(context, face, it, room.hasWords)) }
          addView(R.id.quick_rows, line)
        }
      }
    }
  }

  private fun button(context: Context, face: HabitState.Face, button: Button, hasWords: Boolean): RemoteViews =
      RemoteViews(context.packageName, R.layout.spent_quick_button).apply {
        setInt(R.id.quick_face, "setColorFilter", if (button.isOn) face.mark else face.raise)
        setImageViewResource(R.id.quick_icon, button.icon)
        setInt(R.id.quick_icon, "setColorFilter", if (button.isOn) face.card else android.graphics.Color.WHITE)
        setViewVisibility(R.id.quick_word, if (hasWords) View.VISIBLE else View.GONE)
        setTextViewText(R.id.quick_word, button.word)
        setContentDescription(R.id.quick_button, button.says)
        setOnClickPendingIntent(R.id.quick_button, button.tap)
      }
}
