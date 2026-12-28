package com.anotherwhy.zero.timer

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.content.Context
import android.content.Intent
import android.content.res.Configuration
import android.graphics.Color
import android.os.Build
import android.os.Bundle
import android.os.SystemClock
import android.util.SizeF
import android.view.View
import android.widget.RemoteViews
import com.anotherwhy.zero.MainActivity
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

  /** The least height, in dp, that has room for the quick starts under the clock. */
  private const val TALL_DP = 118f

  private val QUICK_ROWS = intArrayOf(R.id.timer_quick_1, R.id.timer_quick_2, R.id.timer_quick_3)
  private val QUICK_FACES = intArrayOf(R.id.timer_quick_face_1, R.id.timer_quick_face_2, R.id.timer_quick_face_3)
  private val QUICK_WORDS = intArrayOf(R.id.timer_quick_text_1, R.id.timer_quick_text_2, R.id.timer_quick_text_3)

  fun build(context: Context, options: Bundle?, state: TimerState?): RemoteViews {
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
      return RemoteViews(
          mapOf(
              SizeF(110f, 40f) to bind(context, state, tall = false),
              SizeF(180f, TALL_DP) to bind(context, state, tall = true),
          ))
    }
    val height = options?.getInt(AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT) ?: 0
    return bind(context, state, tall = height >= TALL_DP)
  }

  private fun bind(context: Context, state: TimerState?, tall: Boolean): RemoteViews {
    val views = RemoteViews(context.packageName, R.layout.spent_timer)
    views.setOnClickPendingIntent(android.R.id.background, openApp(context))
    if (state == null || !state.ready) {
      views.setViewVisibility(R.id.timer_clock, View.GONE)
      views.setViewVisibility(R.id.timer_total, View.GONE)
      views.setViewVisibility(R.id.timer_action, View.GONE)
      views.setViewVisibility(R.id.timer_quick, View.GONE)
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

    if (running != null) {
      val title = running.title.ifEmpty { state.word("noName") }
      views.setTextViewText(R.id.timer_label, state.word("running"))
      views.setTextViewText(R.id.timer_title, title)
      views.setViewVisibility(R.id.timer_total, View.GONE)
      views.setViewVisibility(R.id.timer_clock, View.VISIBLE)
      // The chronometer counts from a point on the clock that runs since the phone started. The
      // phone's time may have been set back since the start: from nothing then, never a minus.
      val base = SystemClock.elapsedRealtime() - max(0L, now - running.startAt)
      views.setChronometer(R.id.timer_clock, base, null, true)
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
      views.setOnClickPendingIntent(R.id.timer_action, start(context, REQUEST_ACTION, null))
    }

    val quick = if (tall) state.quick.filter { it.title != running?.title }.take(QUICK_ROWS.size) else emptyList()
    views.setViewVisibility(R.id.timer_quick, if (quick.isEmpty()) View.GONE else View.VISIBLE)
    for (i in QUICK_ROWS.indices) {
      val item = quick.getOrNull(i)
      views.setViewVisibility(QUICK_ROWS[i], if (item == null) View.GONE else View.VISIBLE)
      if (item == null) continue
      views.setInt(QUICK_FACES[i], "setColorFilter", face.raise)
      views.setTextViewText(QUICK_WORDS[i], item.title)
      views.setContentDescription(QUICK_ROWS[i], state.word("startOf").replace("{t}", item.title))
      views.setOnClickPendingIntent(QUICK_ROWS[i], start(context, REQUEST_QUICK + i, item))
    }
    return views
  }

  private const val FLAGS = PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT

  /** Opens the app as its launcher icon does. */
  fun openApp(context: Context): PendingIntent =
      PendingIntent.getActivity(
          context,
          REQUEST_OPEN,
          Intent(context, MainActivity::class.java)
              .setAction(Intent.ACTION_MAIN)
              .addCategory(Intent.CATEGORY_LAUNCHER)
              .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK),
          FLAGS,
      )

  private fun start(context: Context, request: Int, item: TimerState.Quick?): PendingIntent =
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
  fun stop(context: Context, running: TimerState.Running, request: Int = REQUEST_ACTION): PendingIntent =
      if (running.title.isEmpty()) {
        finish(context, running, request)
      } else {
        PendingIntent.getBroadcast(
            context,
            request,
            Intent(context, TimerWidgetProvider::class.java).setAction(TimerWidgetProvider.stopAction(context)),
            FLAGS,
        )
      }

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
          .putExtra(TimerFinishActivity.EXTRA_ENTRY, running.id)
          .putExtra(TimerFinishActivity.EXTRA_NAMED, running.title.isNotEmpty())
          .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
}
