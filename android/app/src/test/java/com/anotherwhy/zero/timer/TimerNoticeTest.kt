package com.anotherwhy.zero.timer

import android.app.NotificationManager
import android.content.Context
import android.content.Intent
import android.service.notification.StatusBarNotification
import com.anotherwhy.zero.timer.TimerFixtures.HOUR
import com.anotherwhy.zero.timer.TimerFixtures.MINUTE
import com.anotherwhy.zero.timer.TimerFixtures.all
import com.anotherwhy.zero.timer.TimerFixtures.running
import com.anotherwhy.zero.timer.TimerFixtures.snapshot
import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.RuntimeEnvironment
import org.robolectric.Shadows.shadowOf
import org.robolectric.annotation.Config

/** The timers among the notifications: one for each, its own Stop, and the way back after a stop by mistake. */
@RunWith(RobolectricTestRunner::class)
@Config(sdk = [30])
class TimerNoticeTest {
  private val context: Context = RuntimeEnvironment.getApplication()
  private val manager = context.getSystemService(NotificationManager::class.java)
  private val now = System.currentTimeMillis()

  private fun publish(snapshot: JSONObject) {
    TimerStore.write(context, snapshot.toString())
    TimerNotice.sync(context)
  }

  private fun shown(): Map<String, StatusBarNotification> =
      manager.activeNotifications.associateBy { it.notification.extras.getString("android.title").orEmpty() }

  /** Presses the button called [name] on the notification titled [title]. */
  private fun press(title: String, name: String) {
    val action = checkNotNull(shown()[title]) { "$title is not among ${shown().keys}" }.notification.actions
    val intent: Intent = shadowOf(action.first { it.title == name }.actionIntent).savedIntent
    when (intent.component?.className) {
      TimerWidgetProvider::class.java.name -> TimerWidgetProvider().onReceive(context, intent)
      else -> TimerNoticeReceiver().onReceive(context, intent)
    }
  }

  private fun two(askAfterMs: Long = 0) =
      snapshot(
          running = running("e2", "Call", now - 5 * MINUTE),
          others = listOf(running("e1", "Reading", now - HOUR)),
          askAfterMs = askAfterMs)

  @Test
  fun `every timer that runs has its own, and one that ends takes only its own away`() {
    publish(two())
    assertEquals(setOf("Call", "Reading"), shown().keys)
    assertTrue(shown().values.all { it.notification.extras.getBoolean("android.showChronometer") })
    publish(snapshot(running = running("e2", "Call", now - 5 * MINUTE)))
    assertEquals(setOf("Call"), shown().keys)
    publish(two().put("notice", false))
    assertEquals(emptySet<String>(), shown().keys)
  }

  @Test
  fun `Stop stops the one it is on, and Continue takes that back`() {
    publish(two())
    press("Reading", "Stop")
    assertEquals(listOf("Call"), TimerStore.state(context)?.timers?.map { it.title })
    assertEquals(setOf("Call", "Stopped: Reading"), shown().keys)
    press("Stopped: Reading", "Continue")
    assertEquals(listOf("stop", "resume"), TimerStore.actions(context).all().map { it.getString("type") })
    assertEquals(listOf("Call", "Reading"), TimerStore.state(context)?.timers?.map { it.title })
    assertEquals(setOf("Call", "Reading"), shown().keys)
  }

  @Test
  fun `each forgotten one is asked about, and answering for one leaves the other's question`() {
    publish(two(askAfterMs = MINUTE))
    TimerNotice.ask(context)
    assertTrue(shown().keys.toString(), shown().keys.containsAll(listOf("Still going: Call?", "Still going: Reading?")))
    press("Still going: Call?", "Yes")
    assertTrue("Still going: Call?" !in shown().keys)
    assertTrue("Still going: Reading?" in shown().keys)
    // Asked a moment ago: not again.
    TimerNotice.ask(context)
    assertTrue("Still going: Call?" !in shown().keys)
  }

  /** The version before had one notification, with no name for whose it was. */
  @Test
  fun `one left by an older version goes`() {
    publish(two())
    val left = checkNotNull(shown()["Call"])
    manager.notify(left.id, left.notification)
    assertEquals(3, manager.activeNotifications.size)
    TimerNotice.sync(context)
    assertEquals(2, manager.activeNotifications.size)
  }
}
