package com.anotherwhy.zero.timer

import android.app.AlarmManager
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.os.Build
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import com.anotherwhy.zero.R
import kotlin.math.max

/**
 * A timer that runs is always in sight, so it is not forgotten: a quiet notification that counts by
 * itself, with Stop on it, and after some hours the question "Still doing this?". Both follow what the
 * widget follows (TimerStore), so they are right with the app closed. No service is kept alive: the
 * system draws the clock, and one inexact alarm wakes the phone for the question.
 */
internal object TimerNotice {
  private const val CHANNEL_RUNNING = "timer_running"
  private const val CHANNEL_ASK = "timer_ask"
  private const val ID_RUNNING = 0x5e01
  private const val ID_ASK = 0x5e02
  private const val REQUEST_STOP = 30
  private const val REQUEST_ASK_STOP = 31
  private const val REQUEST_EARLIER = 32

  /** Shows, changes or takes away the notification, and arms the question. Safe to call at any time. */
  fun sync(context: Context) {
    val app = context.applicationContext
    val state = TimerStore.state(app)
    val running = state?.running
    val manager = NotificationManagerCompat.from(app)
    if (state == null || running == null) {
      manager.cancel(ID_RUNNING)
      manager.cancel(ID_ASK)
      alarm(app, null)
      return
    }
    // A question about a timer that was stopped meanwhile.
    if (TimerStore.askedAbout(app) != running.id) manager.cancel(ID_ASK)
    if (state.notice) show(app, ID_RUNNING, runningNotice(app, state, running)) else manager.cancel(ID_RUNNING)
    alarm(app, askAt(app, state, running))
  }

  /** The alarm went off: asks, once, and again after as long if nobody answers. */
  fun ask(context: Context) {
    val app = context.applicationContext
    val state = TimerStore.state(app) ?: return
    val running = state.running ?: return
    val due = askAt(app, state, running) ?: return
    val now = System.currentTimeMillis()
    if (due <= now) {
      TimerStore.setAsked(app, running.id, now)
      show(app, ID_ASK, question(app, state, running, now))
    }
    alarm(app, askAt(app, state, running))
  }

  /** "Yes, still going": the question goes, and comes again only after as many hours. */
  fun keep(context: Context) {
    val app = context.applicationContext
    TimerStore.state(app)?.running?.let { TimerStore.setAsked(app, it.id, System.currentTimeMillis()) }
    NotificationManagerCompat.from(app).cancel(ID_ASK)
    sync(app)
  }

  /** When to ask about [running], counted from its start or from the last time it was asked. Null for never. */
  private fun askAt(context: Context, state: TimerState, running: TimerState.Running): Long? {
    if (state.askAfterMs <= 0) return null
    return max(running.startAt, TimerStore.askedAt(context, running.id)) + state.askAfterMs
  }

  private fun alarm(context: Context, at: Long?) {
    val alarms = context.getSystemService(AlarmManager::class.java) ?: return
    val intent = broadcast(context, REQUEST_ASK_STOP + 10, TimerNoticeReceiver.askAction(context))
    if (at == null) alarms.cancel(intent) else alarms.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, intent)
  }

  private fun runningNotice(context: Context, state: TimerState, running: TimerState.Running): Notification {
    channel(context, CHANNEL_RUNNING, state.word("channelRunning"), NotificationManager.IMPORTANCE_LOW)
    val title = running.title.ifEmpty { state.word("noName") }
    val below = state.below?.let { state.word("also").replace("{t}", it.title.ifEmpty { state.word("noName") }) }
    return NotificationCompat.Builder(context, CHANNEL_RUNNING)
        .setSmallIcon(R.drawable.ic_timer_play)
        .setColor(state.light.card)
        .setContentTitle(title)
        .setContentText(below ?: state.word("running"))
        .setWhen(running.startAt)
        .setShowWhen(true)
        .setUsesChronometer(true)
        .setOngoing(true)
        .setOnlyAlertOnce(true)
        .setSilent(true)
        .setCategory(NotificationCompat.CATEGORY_STOPWATCH)
        .setPriority(NotificationCompat.PRIORITY_LOW)
        .setContentIntent(TimerRenderer.openApp(context))
        .addAction(R.drawable.ic_timer_stop, state.word("stop"), TimerRenderer.stop(context, running, REQUEST_STOP))
        .build()
  }

  private fun question(context: Context, state: TimerState, running: TimerState.Running, now: Long): Notification {
    channel(context, CHANNEL_ASK, state.word("channelAsk"), NotificationManager.IMPORTANCE_DEFAULT)
    val title = running.title.ifEmpty { state.word("noName") }
    return NotificationCompat.Builder(context, CHANNEL_ASK)
        .setSmallIcon(R.drawable.ic_timer_play)
        .setColor(state.light.card)
        .setContentTitle(state.word("ask").replace("{t}", title))
        .setContentText(state.word("ranFor").replace("{t}", state.length(now - running.startAt)))
        .setAutoCancel(true)
        .setCategory(NotificationCompat.CATEGORY_REMINDER)
        .setContentIntent(TimerRenderer.openApp(context))
        .addAction(0, state.word("keep"), broadcast(context, REQUEST_ASK_STOP + 11, TimerNoticeReceiver.keepAction(context)))
        .addAction(0, state.word("stop"), TimerRenderer.stop(context, running, REQUEST_ASK_STOP))
        // Stops it and opens it, to put its end back to when it really ended.
        .addAction(0, state.word("endedEarlier"), TimerRenderer.finish(context, running, REQUEST_EARLIER))
        .build()
  }

  private fun show(context: Context, id: Int, notice: Notification) {
    val manager = NotificationManagerCompat.from(context)
    if (!manager.areNotificationsEnabled()) return
    try {
      manager.notify(id, notice)
    } catch (e: SecurityException) {
      // Switched off between the check and here: nothing to show.
    }
  }

  private fun channel(context: Context, id: String, name: String, importance: Int) {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
    val channel = NotificationChannel(id, name.ifEmpty { context.getString(R.string.timer_widget_name) }, importance)
    channel.setShowBadge(false)
    context.getSystemService(NotificationManager::class.java)?.createNotificationChannel(channel)
  }

  private fun broadcast(context: Context, request: Int, action: String): PendingIntent =
      PendingIntent.getBroadcast(
          context,
          request,
          Intent(context, TimerNoticeReceiver::class.java).setAction(action),
          PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT,
      )
}

/** The question's alarm, and its "Yes, still going". Not exported. */
class TimerNoticeReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    when (intent.action) {
      askAction(context) -> TimerNotice.ask(context)
      keepAction(context) -> TimerNotice.keep(context)
    }
  }

  companion object {
    fun askAction(context: Context) = "${context.packageName}.timer.ASK"

    fun keepAction(context: Context) = "${context.packageName}.timer.KEEP"
  }
}
