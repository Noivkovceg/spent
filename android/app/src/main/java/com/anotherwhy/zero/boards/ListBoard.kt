package com.anotherwhy.zero.boards

import android.app.PendingIntent
import android.content.Context
import android.os.Build
import android.util.SizeF
import android.view.View
import android.widget.RemoteViews
import com.anotherwhy.zero.R
import com.anotherwhy.zero.habits.HabitRenderer
import com.anotherwhy.zero.habits.HabitState

/**
 * A heading with a button over a list, as the task list and the schedule have it (layout/spent_board_list).
 * From Android 12 on the list scrolls and holds everything; before that it shows as many rows as fit.
 */
internal object ListBoard {
  class Room(val hasList: Boolean, val isNarrow: Boolean)

  /** The heading alone, and with a list under it; a narrow list leaves out what a wide one has room for. */
  val SIZES =
      mapOf(
          SizeF(110f, 40f) to Room(hasList = false, isNarrow = true),
          SizeF(Look.NARROW_DP, 40f) to Room(hasList = false, isNarrow = false),
          SizeF(110f, 104f) to Room(hasList = true, isNarrow = true),
          SizeF(Look.NARROW_DP, 104f) to Room(hasList = true, isNarrow = false),
      )
  private const val HEAD_DP = 54
  private const val ROW_DP = 48
  private const val MOST_ROWS = 10
  /** Everything a widget shows goes to the launcher in one parcel, which has its limit. */
  private const val MOST_IN_LIST = 60

  /** [key] tells a row from the others, so the list stays where it was scrolled to. */
  class Row(val key: String, val draw: (Taps) -> RemoteViews)

  fun head(
      context: Context,
      views: RemoteViews,
      room: Room,
      face: HabitState.Face,
      title: String,
      note: String,
      noteColor: Int,
      add: String,
  ) {
    views.setViewVisibility(R.id.board_top, if (room.hasList) View.VISIBLE else View.GONE)
    views.setViewVisibility(R.id.board_room, if (room.hasList) View.VISIBLE else View.GONE)
    views.setTextViewText(R.id.board_title, title)
    views.setTextViewText(R.id.board_note, note)
    views.setTextColor(R.id.board_note, noteColor)
    views.setViewVisibility(R.id.board_note, if (note.isEmpty()) View.GONE else View.VISIBLE)
    views.setInt(R.id.board_add_face, "setColorFilter", face.mark)
    views.setInt(R.id.board_add_icon, "setColorFilter", face.card)
    views.setContentDescription(R.id.board_add, add)
    views.setOnClickPendingIntent(R.id.board_add, HabitRenderer.open(context, "zero://task"))
  }

  /** The list, or [empty] in its place. [height] is the widget's, in dp, where the rows are counted here. */
  fun fill(
      context: Context,
      views: RemoteViews,
      face: HabitState.Face,
      rows: List<Row>,
      empty: String,
      more: (Int) -> Pair<String, String>,
      height: Int,
  ) {
    val scrolls = Build.VERSION.SDK_INT >= Build.VERSION_CODES.S
    val room = if (scrolls) MOST_IN_LIST else ((height - HEAD_DP) / ROW_DP).coerceIn(1, MOST_ROWS)
    val taps = Taps(context, inList = scrolls)
    val shown = if (rows.size <= room) rows else rows.take(room - 1)
    val drawn = shown.map { it.key to it.draw(taps) }.toMutableList()
    if (shown.size < rows.size) drawn += "more" to moreRow(context, face, taps, more(rows.size - shown.size))

    views.setViewVisibility(R.id.board_empty, if (rows.isEmpty()) View.VISIBLE else View.GONE)
    views.setTextViewText(R.id.board_empty, empty)
    views.setTextColor(R.id.board_empty, face.quiet)
    views.setViewVisibility(R.id.board_list, if (scrolls && rows.isNotEmpty()) View.VISIBLE else View.GONE)
    views.setViewVisibility(R.id.board_rows, if (scrolls) View.GONE else View.VISIBLE)
    views.removeAllViews(R.id.board_rows)
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
      val items = RemoteViews.RemoteCollectionItems.Builder().setHasStableIds(true).setViewTypeCount(ROW_LAYOUTS)
      drawn.forEach { (key, row) -> items.addItem(key.hashCode().toLong(), row) }
      views.setRemoteAdapter(R.id.board_list, items.build())
      views.setPendingIntentTemplate(
          R.id.board_list,
          // Open to be filled in by the row that was tapped; it names our own activity, so nobody else gets it.
          PendingIntent.getActivity(
              context, 0, BoardTapActivity.intent(context), PendingIntent.FLAG_MUTABLE or PendingIntent.FLAG_UPDATE_CURRENT),
      )
    } else {
      drawn.forEach { (_, row) -> views.addView(R.id.board_rows, row) }
    }
  }

  private const val ROW_LAYOUTS = 3

  private fun moreRow(context: Context, face: HabitState.Face, taps: Taps, more: Pair<String, String>): RemoteViews =
      RemoteViews(context.packageName, R.layout.spent_board_more).apply {
        setTextViewText(R.id.board_more, more.first)
        setTextColor(R.id.board_more, face.quiet)
        taps.open(this, R.id.board_more, more.second)
      }
}
