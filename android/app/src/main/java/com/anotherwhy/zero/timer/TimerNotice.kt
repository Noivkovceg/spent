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
import com.anotherwhy.zero.reminders.wakeAt
import kotlin.math.max

/**
 * Every timer that runs is in sight, so it is not forgotten: a quiet notification each, that counts by
 * itself, with Stop on it, and after that a way back for a stop pressed by mistake; a word when the
 * time planned for a task is used up; and after some hours the question "Still doing this?". They
 * follow what the widget follows (TimerStore), so they are right with the app closed. No service is
 * kept alive: the system draws the clocks, and one alarm wakes the phone for whatever comes next.
 */
internal object TimerNotice {
  private const val CHANNEL_RUNNING = "timer_running"
  private const val CHANNEL_ASK = "timer_ask"
  private const val CHANNEL_DUE = "timer_due"
  private const val ID_RUNNING = 0x5e01
  private const val ID_ASK = 0x5e02
  private const val ID_DUE = 0x5e03
  private const val ID_STOPPED = 0x5e04
  private const val REQUEST_STOP = 30
  private const val REQUEST_ASK_STOP = 31
  private const val REQUEST_EARLIER = 32
  private const val REQUEST_DUE_STOP = 33
  private const val REQUEST_RESUME = 34

  /** A plan used up longer ago than this (the phone was off, the plan was made later) is no news. */
  private const val DUE_NEWS_MS = 60 * 60 * 1000L

  /** Shows, changes or takes away the notifications, and arms the questions. Safe to call at any time. */
  fun sync(context: Context) {
    val app = context.applicationContext
    val state = TimerStore.state(app)
    val timers = state?.timers.orEmpty()
    clearOld(app, timers)
    // What was said of timers that ended, or of plans that were changed, is of no use any more.
    val plans = timers.map(::planOf).toSet()
    val told = TimerStore.told(app)
    if ((told - plans).isNotEmpty()) TimerStore.setTold(app, told intersect plans)
    val asked = TimerStore.asked(app)
    if (asked.keys.any { id -> timers.none { it.id == id } }) {
      TimerStore.setAsked(app, asked.filterKeys { id -> timers.any { it.id == id } })
    }
    if (state == null) {
      alarm(app, null)
      return
    }
    if (state.notice) {
      timers.forEachIndexed { i, timer -> show(app, ID_RUNNING, runningNotice(app, state, timer, i), timer.id) }
    }
    alarm(app, nextAt(app, state))
  }

  /** Takes away what speaks of a timer that no longer runs, and every running one's when they are switched off. */
  private fun clearOld(app: Context, timers: List<TimerState.Running>) {
    val manager = app.getSystemService(NotificationManager::class.java) ?: return
    val shows = TimerStore.state(app)?.notice == true
    val ids = timers.map { it.id }.toSet()
    val plans = timers.map(::planOf).toSet()
    for (shown in manager.activeNotifications) {
      val stays =
          when (shown.id) {
            ID_RUNNING -> shows && shown.tag in ids
            ID_ASK -> shown.tag in ids
            ID_DUE -> shown.tag in plans
            // It goes on already: started again somewhere else.
            ID_STOPPED -> shown.tag !in ids
            else -> true
          }
      if (!stays) manager.cancel(shown.tag, shown.id)
    }
  }

  /** The alarm went off: says which plan is used up, and asks, once, and again after as long if nobody answers. */
  fun ask(context: Context) {
    val app = context.applicationContext
    val state = TimerStore.state(app) ?: return
    val now = System.currentTimeMillis()
    sayDue(app, state, now)
    val due = state.timers.filter { timer -> askAt(app, state, timer)?.let { it <= now } == true }
    if (due.isNotEmpty()) {
      TimerStore.setAsked(app, TimerStore.asked(app) + due.associate { it.id to now })
      due.forEach { show(app, ID_ASK, question(app, state, it, now), it.id) }
    }
    alarm(app, nextAt(app, state))
  }

  /** A timer with the plan it has: another plan for the same timer is told anew. */
  private fun planOf(timer: TimerState.Running): String = "${timer.id}@${timer.dueAt}"

  private fun sayDue(app: Context, state: TimerState, now: Long) {
    val told = TimerStore.told(app)
    val due = state.timers.filter { it.dueAt in 1..now && planOf(it) !in told }
    if (due.isEmpty()) return
    TimerStore.setTold(app, told + due.map(::planOf))
    due.filter { now - it.dueAt < DUE_NEWS_MS }.forEach { show(app, ID_DUE, used(app, state, it), planOf(it)) }
  }

  /** When there is something to say next: a plan used up, or a question. Null for never. */
  private fun nextAt(context: Context, state: TimerState): Long? {
    val told = TimerStore.told(context)
    val due = state.timers.filter { it.dueAt > 0 && planOf(it) !in told }.map { it.dueAt }
    return (due + state.timers.mapNotNull { askAt(context, state, it) }).minOrNull()
  }

  /** "Yes, still going": the question goes, and comes again only after as many hours. */
  fun keep(context: Context, id: String) {
    val app = context.applicationContext
    TimerStore.setAsked(app, TimerStore.asked(app) + (id to System.currentTimeMillis()))
    NotificationManagerCompat.from(app).cancel(id, ID_ASK)
    sync(app)
  }

  /** Stop was pressed among the notifications, where a finger slips: for as long as it is a slip, the way back. */
  fun stopped(context: Context, state: TimerState, timer: TimerState.Running, now: Long) {
    val app = context.applicationContext
    if (state.word("goOn").isEmpty()) return
    clearStopped(app)
    show(app, ID_STOPPED, stoppedNotice(app, state, timer, now), timer.id)
  }

  fun clearStopped(context: Context) {
    val manager = context.getSystemService(NotificationManager::class.java) ?: return
    manager.activeNotifications.filter { it.id == ID_STOPPED }.forEach { manager.cancel(it.tag, it.id) }
  }

  /** When to ask about [timer], counted from its start or from the last time it was asked. Null for never. */
  private fun askAt(context: Context, state: TimerState, timer: TimerState.Running): Long? {
    if (state.askAfterMs <= 0) return null
    return max(timer.startAt, TimerStore.asked(context)[timer.id] ?: 0L) + state.askAfterMs
  }

  private fun alarm(context: Context, at: Long?) {
    val alarms = context.getSystemService(AlarmManager::class.java) ?: return
    val intent = broadcast(context, REQUEST_ASK_STOP + 10, TimerNoticeReceiver.askAction(context))
    if (at == null) alarms.cancel(intent) else alarms.wakeAt(at, intent)
  }

  private fun runningNotice(context: Context, state: TimerState, timer: TimerState.Running, place: Int): Notification {
    channel(context, CHANNEL_RUNNING, state.word("channelRunning"), NotificationManager.IMPORTANCE_LOW)
    return NotificationCompat.Builder(context, CHANNEL_RUNNING)
        .setSmallIcon(R.drawable.ic_timer_play)
        .setColor(state.light.card)
        .setContentTitle(state.nameOf(timer))
        .setContentText(state.word("running"))
        .setWhen(timer.startAt)
        .setShowWhen(true)
        .setUsesChronometer(true)
        // The one started last on top, as in the app.
        .setSortKey(place.toString().padStart(3, '0'))
        .setOngoing(true)
        .setOnlyAlertOnce(true)
        .setSilent(true)
        .setCategory(NotificationCompat.CATEGORY_STOPWATCH)
        .setPriority(NotificationCompat.PRIORITY_LOW)
        .setContentIntent(TimerRenderer.openApp(context))
        .addAction(
            R.drawable.ic_timer_stop,
            state.word("stop"),
            TimerRenderer.stop(context, timer, REQUEST_STOP, fromNotice = true))
        .build()
  }

  private fun stoppedNotice(context: Context, state: TimerState, timer: TimerState.Running, now: Long): Notification {
    channel(context, CHANNEL_RUNNING, state.word("channelRunning"), NotificationManager.IMPORTANCE_LOW)
    return NotificationCompat.Builder(context, CHANNEL_RUNNING)
        .setSmallIcon(R.drawable.ic_timer_stop)
        .setColor(state.light.card)
        .setContentTitle(state.word("stopped").replace("{t}", state.nameOf(timer)))
        .setContentText(state.length(now - timer.startAt))
        .setAutoCancel(true)
        .setSilent(true)
        // Later than this it is another start, made in the app.
        .setTimeoutAfter(TimerState.SLIP_MS)
        .setPriority(NotificationCompat.PRIORITY_LOW)
        .setContentIntent(TimerRenderer.openApp(context))
        .addAction(R.drawable.ic_timer_play, state.word("goOn"), TimerRenderer.resume(context, timer, REQUEST_RESUME))
        .build()
  }

  private fun question(context: Context, state: TimerState, running: TimerState.Running, now: Long): Notification {
    channel(context, CHANNEL_ASK, state.word("channelAsk"), NotificationManager.IMPORTANCE_DEFAULT)
    val title = state.nameOf(running)
    return NotificationCompat.Builder(context, CHANNEL_ASK)
        .setSmallIcon(R.drawable.ic_timer_play)
        .setColor(state.light.card)
        .setContentTitle(state.word("ask").replace("{t}", title))
        .setContentText(state.word("ranFor").replace("{t}", state.length(now - running.startAt)))
        .setAutoCancel(true)
        .setCategory(NotificationCompat.CATEGORY_REMINDER)
        .setContentIntent(TimerRenderer.openApp(context))
        .addAction(0, state.word("keep"), broadcast(context, REQUEST_ASK_STOP + 11, TimerNoticeReceiver.keepAction(context), running.id))
        .addAction(0, state.word("stop"), TimerRenderer.stop(context, running, REQUEST_ASK_STOP))
        // Stops it and opens it, to put its end back to when it really ended.
        .addAction(0, state.word("endedEarlier"), TimerRenderer.finish(context, running, REQUEST_EARLIER))
        .build()
  }

  private fun used(context: Context, state: TimerState, timer: TimerState.Running): Notification {
    channel(context, CHANNEL_DUE, state.word("channelDue"), NotificationManager.IMPORTANCE_DEFAULT)
    return NotificationCompat.Builder(context, CHANNEL_DUE)
        .setSmallIcon(R.drawable.ic_timer_play)
        .setColor(state.light.card)
        .setContentTitle(state.word("due").replace("{t}", state.nameOf(timer)))
        .setContentText(state.word("dueAfter").replace("{t}", state.length(timer.plannedMs)))
        .setAutoCancel(true)
        .setCategory(NotificationCompat.CATEGORY_REMINDER)
        .setContentIntent(TimerRenderer.openApp(context))
        .addAction(0, state.word("stop"), TimerRenderer.stop(context, timer, REQUEST_DUE_STOP))
        .build()
  }

  private fun show(context: Context, id: Int, notice: Notification, tag: String? = null) {
    val manager = NotificationManagerCompat.from(context)
    if (!manager.areNotificationsEnabled()) return
    try {
      manager.notify(tag, id, notice)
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

  private fun broadcast(context: Context, request: Int, action: String, entryId: String = ""): PendingIntent =
      PendingIntent.getBroadcast(
          context,
          request,
          Intent(context, TimerNoticeReceiver::class.java).setAction(action).apply {
            if (entryId.isNotEmpty()) setData(TimerRenderer.about(entryId))
          },
          PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT,
      )
}

/** The questions' alarm, and its "Yes, still going". Not exported. */
class TimerNoticeReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    when (intent.action) {
      askAction(context) -> TimerNotice.ask(context)
      keepAction(context) -> TimerNotice.keep(context, intent.data?.schemeSpecificPart.orEmpty())
    }
  }

  companion object {
    fun askAction(context: Context) = "${context.packageName}.timer.ASK"

    fun keepAction(context: Context) = "${context.packageName}.timer.KEEP"
  }
}
