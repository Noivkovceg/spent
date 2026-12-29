package com.anotherwhy.zero.boards

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.content.Context
import android.content.Intent
import android.content.res.Configuration
import android.graphics.Color
import android.os.Build
import android.os.Bundle
import android.util.SizeF
import android.view.View
import android.widget.RemoteViews
import com.anotherwhy.zero.R
import com.anotherwhy.zero.habits.HabitRenderer
import com.anotherwhy.zero.habits.HabitState
import com.anotherwhy.zero.timer.TimerRenderer
import java.util.Calendar
import java.util.GregorianCalendar
import java.util.TimeZone

/**
 * What the widgets about plans, habits, the budget and the phone have in common: the deep card in the accent
 * colour picked in the app, white shapes tinted in code, and one sentence where there is nothing to show.
 * Every layout of theirs has a board_card, a board_message and a board_body.
 */
internal object Look {
  /** Late, or over: as in the app it never follows the accent. Reads on every accent's card. */
  const val LATE = 0xFFFFB59F.toInt()
  private const val INK = 0xFF14201A.toInt()

  fun face(context: Context, light: HabitState.Face, dark: HabitState.Face): HabitState.Face {
    val mode = context.resources.configuration.uiMode and Configuration.UI_MODE_NIGHT_MASK
    return if (mode == Configuration.UI_MODE_NIGHT_YES) dark else light
  }

  /**
   * Draws for the size a widget has. From Android 12 on the launcher is given them all (16 at most) and picks
   * the largest that fits; before that it is picked here.
   */
  fun <T> fitted(options: Bundle?, sizes: Map<SizeF, T>, draw: (T) -> RemoteViews): RemoteViews {
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) return RemoteViews(sizes.mapValues { draw(it.value) })
    val (width, height) = sizeOf(options)
    val fits = sizes.keys.filter { it.width <= width && it.height <= height }
    return draw(sizes.getValue(fits.maxByOrNull { it.width * it.height } ?: sizes.keys.first()))
  }

  /** A list narrower than this leaves out what a wide one has room for. */
  const val NARROW_DP = 200f

  /** The room of a widget held upright, in dp. */
  fun sizeOf(options: Bundle?): Pair<Int, Int> =
      (options?.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH) ?: 0) to
          (options?.getInt(AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT) ?: 0)

  /** A card ready to be filled; a tap beside its buttons opens [link]. */
  fun card(context: Context, layout: Int, face: HabitState.Face, link: String): RemoteViews =
      RemoteViews(context.packageName, layout).apply {
        setInt(R.id.board_card, "setColorFilter", face.card)
        setOnClickPendingIntent(android.R.id.background, HabitRenderer.open(context, link))
        // Said each time, as everything here: a redraw reuses the views.
        setViewVisibility(R.id.board_message, View.GONE)
        setViewVisibility(R.id.board_body, View.VISIBLE)
      }

  /** One sentence on the card; without a [face] the app has not written anything yet, and a tap opens it. */
  fun say(context: Context, layout: Int, text: String?, face: HabitState.Face? = null, link: String? = null): RemoteViews =
      RemoteViews(context.packageName, layout).apply {
        if (face != null) setInt(R.id.board_card, "setColorFilter", face.card)
        setOnClickPendingIntent(
            android.R.id.background,
            if (link == null) TimerRenderer.openApp(context) else HabitRenderer.open(context, link),
        )
        setViewVisibility(R.id.board_body, View.GONE)
        setViewVisibility(R.id.board_message, View.VISIBLE)
        setTextViewText(R.id.board_message, if (text.isNullOrEmpty()) context.getString(R.string.timer_widget_open) else text)
      }

  /** A colour the app wrote; [fallback] for none or one that cannot be read. */
  fun color(text: String, fallback: Int): Int =
      if (text.isEmpty()) fallback
      else
          try {
            Color.parseColor(text)
          } catch (e: IllegalArgumentException) {
            fallback
          }

  /** White or near black: whichever reads better on [ground]. */
  fun inkOn(ground: Int): Int {
    // Half way between the two in the eye's own scale.
    return if (luminance(ground) > 0.24) INK else Color.WHITE
  }

  private fun luminance(color: Int): Double {
    fun part(value: Int): Double = (value / 255.0).let { if (it <= 0.03928) it / 12.92 else Math.pow((it + 0.055) / 1.055, 2.4) }
    return 0.2126 * part(Color.red(color)) + 0.7152 * part(Color.green(color)) + 0.0722 * part(Color.blue(color))
  }
}

/** Days as the app writes them, YYYY-MM-DD, counted without a time zone. */
internal object Days {
  private fun at(day: String): Calendar =
      GregorianCalendar(TimeZone.getTimeZone("UTC")).apply {
        clear()
        val (year, month, date) = day.split("-").map(String::toInt)
        set(year, month - 1, date)
      }

  fun shift(day: String, by: Int): String = at(day).apply { add(Calendar.DAY_OF_MONTH, by) }.let(::write)

  /** 0 for Sunday. */
  fun weekday(day: String): Int = at(day).get(Calendar.DAY_OF_WEEK) - 1

  fun daysIn(month: String): Int = at("$month-01").getActualMaximum(Calendar.DAY_OF_MONTH)

  private fun write(day: Calendar): String =
      String.format(
          java.util.Locale.ROOT,
          "%04d-%02d-%02d",
          day.get(Calendar.YEAR),
          day.get(Calendar.MONTH) + 1,
          day.get(Calendar.DAY_OF_MONTH),
      )
}

/** What a tap on a row does: in a scrolling list it fills in the list's own intent, elsewhere each has one of its own. */
internal class Taps(private val context: Context, private val inList: Boolean) {
  fun open(views: RemoteViews, view: Int, link: String) = set(views, view, link) { putExtra(BoardTapActivity.EXTRA_LINK, link) }

  /** Sets a task to [done], rather than turning it round: two quick taps do it once. */
  fun tick(views: RemoteViews, view: Int, taskId: String, done: Boolean) =
      set(views, view, "zero-task:${android.net.Uri.encode(taskId)}") {
        putExtra(BoardTapActivity.EXTRA_TASK, taskId)
        putExtra(BoardTapActivity.EXTRA_DONE, done)
      }

  private fun set(views: RemoteViews, view: Int, key: String, fill: Intent.() -> Unit) {
    if (inList) {
      views.setOnClickFillInIntent(view, Intent().apply(fill))
    } else {
      val intent = BoardTapActivity.intent(context).setData(android.net.Uri.parse(key)).apply(fill)
      views.setOnClickPendingIntent(
          view,
          PendingIntent.getActivity(context, 0, intent, PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT),
      )
    }
  }
}
