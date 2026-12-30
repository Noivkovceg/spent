package com.anotherwhy.zero.timer

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.content.Context
import android.content.Intent
import android.content.res.Configuration
import android.graphics.Color
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.SystemClock
import android.util.SizeF
import android.view.View
import android.widget.RemoteViews
import com.anotherwhy.zero.AppActivity
import com.anotherwhy.zero.R
import kotlin.math.max

/**
 * Draws the timer widget. The card, its raised parts and the button are pictures tinted in code, so
 * the widget wears the accent colour picked in the app on every Android version.
 */
internal object TimerRenderer {
  private const val REQUEST_OPEN = 0
  private const val REQUEST_ACTION = 1
  /** The quick starts take 10, 11 and 12. */
  private const val REQUEST_QUICK = 10
  private const val REQUEST_ANOTHER = 13

  /** The least height, in dp, that has room for the quick starts under the clock. */
  private const val TALL_DP = 118f
  /** From this width on there are three quick starts side by side; under it, one. */
  private const val WIDE_DP = 180f
  private const val NARROW_DP = 110f
  /** What the card keeps for its edges, for the quick starts, and for each of several timers. */
  private const val EDGES_DP = 16f
  private const val QUICK_DP = 48f
  private const val ROW_DP = 46f
  /** One timer's clock, and the two lines of words round it at the usual text size. */
  private const val CLOCK_DP = 32f
  private const val WORDS_DP = 32f
  /** The heights at which one timer gets its third line, without the quick starts and over them. */
  private val ONE_HEIGHTS = listOf(40f, 84f, TALL_DP, 132f, 160f)
  /** The heights at which one more of several has room, up to five of them over the quick starts. */
  private val SEVERAL_HEIGHTS = listOf(40f, 84f, EDGES_DP + 2 * ROW_DP) + (2..5).map { EDGES_DP + QUICK_DP + it * ROW_DP }

  private val QUICK_ROWS = intArrayOf(R.id.timer_quick_1, R.id.timer_quick_2, R.id.timer_quick_3)
  private val QUICK_FACES = intArrayOf(R.id.timer_quick_face_1, R.id.timer_quick_face_2, R.id.timer_quick_face_3)
  private val QUICK_WORDS = intArrayOf(R.id.timer_quick_text_1, R.id.timer_quick_text_2, R.id.timer_quick_text_3)

  fun build(context: Context, options: Bundle?, state: TimerState?): RemoteViews {
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
      val heights = if (state != null && state.timers.size > 1) SEVERAL_HEIGHTS else ONE_HEIGHTS
      return RemoteViews(
          listOf(NARROW_DP, WIDE_DP)
              .flatMap { width -> heights.map { SizeF(width, it) to bind(context, state, width, it) } }
              .toMap())
    }
    val height = options?.getInt(AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT) ?: 0
    val width = options?.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH)?.takeIf { it > 0 }?.toFloat() ?: WIDE_DP
    return bind(context, state, width, height.toFloat())
  }

  private fun bind(context: Context, state: TimerState?, width: Float, height: Float): RemoteViews {
    val views = RemoteViews(context.packageName, R.layout.spent_timer)
    views.setOnClickPendingIntent(android.R.id.background, openApp(context))
    if (state == null || !state.ready) {
      views.setViewVisibility(R.id.timer_clock, View.GONE)
      views.setViewVisibility(R.id.timer_total, View.GONE)
      views.setViewVisibility(R.id.timer_action, View.GONE)
      views.setViewVisibility(R.id.timer_quick, View.GONE)
      views.setViewVisibility(R.id.timer_rows, View.GONE)
      views.setViewVisibility(R.id.timer_one, View.VISIBLE)
      views.setViewVisibility(R.id.timer_title, View.VISIBLE)
      views.setTextViewText(R.id.timer_label, context.getString(R.string.timer_widget_name))
      views.setTextViewText(
          R.id.timer_title,
          state?.word("openToStart")?.takeIf { it.isNotEmpty() } ?: context.getString(R.string.timer_widget_open))
      return views
    }

    val now = System.currentTimeMillis()
    val night =
        context.resources.configuration.uiMode and Configuration.UI_MODE_NIGHT_MASK == Configuration.UI_MODE_NIGHT_YES
    val face = if (night) state.dark else state.light
    val running = state.running
    views.setInt(R.id.timer_card, "setColorFilter", face.card)
    views.setTextColor(R.id.timer_label, face.quiet)
    views.setTextColor(R.id.timer_title, if (running == null) face.quiet else Color.WHITE)
    // Said each time: a redraw reuses the views, and the card without data hid the button.
    views.setViewVisibility(R.id.timer_action, View.VISIBLE)
    views.setInt(R.id.timer_action_icon, "setColorFilter", face.card)

    val going = state.timers.size
    val wide = width >= WIDE_DP
    val rowsOverQuick = ((height - EDGES_DP - QUICK_DP) / ROW_DP).toInt()
    // All of them over the quick starts, or as many as the whole card holds.
    val rowsAlone = ((height - EDGES_DP) / ROW_DP).toInt()
    val rows = if (rowsAlone < 2 || going < 2) 0 else if (going <= rowsOverQuick) going else minOf(going, rowsAlone)
    views.setViewVisibility(R.id.timer_rows, if (rows > 0) View.VISIBLE else View.GONE)
    views.setViewVisibility(R.id.timer_one, if (rows > 0) View.GONE else View.VISIBLE)
    views.removeAllViews(R.id.timer_rows)
    for ((i, timer) in state.timers.take(rows).withIndex()) {
      val left = if (i == rows - 1) going - rows else 0
      views.addView(R.id.timer_rows, row(context, state, face, timer, withMore(state, state.nameOf(timer), left, wide), now))
    }

    val hasQuick = height >= TALL_DP && (rows == 0 || rows <= rowsOverQuick)
    // Beside one that runs, the first of them starts one with no name, as the large button does when none runs.
    val another = if (hasQuick && running != null) state.word("another") else ""
    val recent = if (hasQuick) state.quick.filter { q -> state.timers.none { it.title == q.title } } else emptyList()
    val quick =
        ((if (another.isEmpty()) emptyList() else listOf(null)) + recent).take(if (wide) QUICK_ROWS.size else 1)
    // Two lines are the clock and, over it, what it is of. With room for a third, that stands under it.
    val room = height - EDGES_DP - if (quick.isEmpty()) 0f else QUICK_DP
    val three = room >= CLOCK_DP + WORDS_DP * context.resources.configuration.fontScale
    views.setViewVisibility(R.id.timer_title, if (three) View.VISIBLE else View.GONE)

    if (running != null) {
      val title = state.nameOf(running)
      views.setTextViewText(R.id.timer_label, withMore(state, if (three) state.word("running") else title, going - 1, wide))
      views.setTextViewText(R.id.timer_title, title)
      views.setViewVisibility(R.id.timer_total, View.GONE)
      views.setViewVisibility(R.id.timer_clock, View.VISIBLE)
      views.setChronometer(R.id.timer_clock, baseOf(running, now), null, true)
      views.setImageViewResource(R.id.timer_action_icon, R.drawable.ic_timer_stop)
      views.setContentDescription(R.id.timer_action, "${state.word("stop")}, $title")
      views.setOnClickPendingIntent(R.id.timer_action, stop(context, running))
    } else {
      val total = state.length(state.totalAt(now))
      views.setTextViewText(R.id.timer_label, state.word("today"))
      views.setTextViewText(R.id.timer_total, total)
      views.setTextViewText(R.id.timer_title, state.word("start"))
      views.setViewVisibility(R.id.timer_clock, View.GONE)
      views.setViewVisibility(R.id.timer_total, View.VISIBLE)
      views.setChronometer(R.id.timer_clock, SystemClock.elapsedRealtime(), null, false)
      views.setImageViewResource(R.id.timer_action_icon, R.drawable.ic_timer_play)
      views.setContentDescription(R.id.timer_action, state.word("start"))
      views.setOnClickPendingIntent(R.id.timer_action, start(context))
    }

    views.setViewVisibility(R.id.timer_quick, if (quick.isEmpty()) View.GONE else View.VISIBLE)
    for (i in QUICK_ROWS.indices) {
      views.setViewVisibility(QUICK_ROWS[i], if (i < quick.size) View.VISIBLE else View.GONE)
      if (i >= quick.size) continue
      val item = quick[i]
      views.setInt(QUICK_FACES[i], "setColorFilter", face.raise)
      views.setTextViewText(QUICK_WORDS[i], item?.title ?: another)
      views.setContentDescription(
          QUICK_ROWS[i],
          if (item == null) state.word("anotherSpoken") else state.word("startOf").replace("{t}", item.title))
      views.setOnClickPendingIntent(
          QUICK_ROWS[i], if (item == null) start(context, REQUEST_ANOTHER) else start(context, REQUEST_QUICK + i, item))
    }
    return views
  }

  private fun row(
      context: Context,
      state: TimerState,
      face: TimerState.Face,
      timer: TimerState.Running,
      words: String,
      now: Long,
  ): RemoteViews =
      RemoteViews(context.packageName, R.layout.spent_timer_row).apply {
        setTextViewText(R.id.timer_row_name, words)
        setChronometer(R.id.timer_row_clock, baseOf(timer, now), null, true)
        setInt(R.id.timer_row_icon, "setColorFilter", face.card)
        setContentDescription(R.id.timer_row_stop, "${state.word("stop")}, ${state.nameOf(timer)}")
        setOnClickPendingIntent(R.id.timer_row_stop, stop(context, timer))
      }

  /** "Reading · 2 more": there is no room for the others. Where the end may be cut short, "+2 · Reading". */
  fun withMore(state: TimerState, words: String, more: Int, wide: Boolean = true): String =
      when {
        more <= 0 -> words
        wide -> "$words · ${state.word("more").ifEmpty { "+{n}" }.replace("{n}", more.toString())}"
        else -> "+$more · $words"
      }

  /**
   * Where a chronometer counts from, on the clock that runs since the phone started. The phone's time
   * may have been set back since the start: from nothing then, never a minus.
   */
  fun baseOf(timer: TimerState.Running, now: Long): Long =
      SystemClock.elapsedRealtime() - max(0L, now - timer.startAt)

  /** Tells the buttons of one timer from another's: the system keeps one for each address. */
  fun about(id: String): Uri = Uri.fromParts("timer", id, null)

  private const val FLAGS = PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT

  /** Opens the app as its launcher icon does. */
  fun openApp(context: Context): PendingIntent =
      PendingIntent.getActivity(
          context,
          REQUEST_OPEN,
          Intent(context, AppActivity::class.java)
              .setAction(Intent.ACTION_MAIN)
              .addCategory(Intent.CATEGORY_LAUNCHER)
              .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK),
          FLAGS,
      )

  fun start(context: Context, request: Int = REQUEST_ACTION, item: TimerState.Quick? = null): PendingIntent =
      PendingIntent.getBroadcast(
          context,
          request,
          Intent(context, TimerWidgetProvider::class.java)
              .setAction(TimerWidgetProvider.startAction(context))
              .putExtra(TimerWidgetProvider.EXTRA_TITLE, item?.title.orEmpty())
              .putExtra(TimerWidgetProvider.EXTRA_TASK, item?.taskId.orEmpty())
              .putExtra(TimerWidgetProvider.EXTRA_CATEGORY, item?.categoryId.orEmpty()),
          FLAGS,
      )

  /** A named timer stops where it is; one with no name stops and opens the app to ask what it was. */
  fun stop(
      context: Context,
      running: TimerState.Running,
      request: Int = REQUEST_ACTION,
      fromNotice: Boolean = false,
  ): PendingIntent =
      if (running.title.isEmpty()) {
        finish(context, running, request)
      } else {
        PendingIntent.getBroadcast(
            context,
            request,
            Intent(context, TimerWidgetProvider::class.java)
                .setAction(TimerWidgetProvider.stopAction(context))
                .setData(about(running.id))
                .putExtra(TimerWidgetProvider.EXTRA_ENTRY, running.id)
                .putExtra(TimerWidgetProvider.EXTRA_FROM_NOTICE, fromNotice),
            FLAGS,
        )
      }

  /** Goes on with one stopped a moment ago. */
  fun resume(context: Context, stopped: TimerState.Running, request: Int): PendingIntent =
      PendingIntent.getBroadcast(
          context,
          request,
          Intent(context, TimerWidgetProvider::class.java)
              .setAction(TimerWidgetProvider.resumeAction(context))
              .setData(about(stopped.id))
              .putExtra(TimerWidgetProvider.EXTRA_ENTRY, stopped.id),
          FLAGS,
      )

  /** Stops it and opens the app on it, to be named or to have its times put right. */
  fun finish(context: Context, running: TimerState.Running, request: Int): PendingIntent =
      PendingIntent.getActivity(
          context,
          request,
          finishIntent(context, running),
          FLAGS,
      )

  fun finishIntent(context: Context, running: TimerState.Running): Intent =
      Intent(context, TimerFinishActivity::class.java)
          .setData(about(running.id))
          .putExtra(TimerFinishActivity.EXTRA_ENTRY, running.id)
          .putExtra(TimerFinishActivity.EXTRA_NAMED, running.title.isNotEmpty())
          .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
}
