package com.anotherwhy.zero.timer

import android.content.Context
import android.content.Intent
import com.anotherwhy.zero.AppActivity
import com.anotherwhy.zero.timer.TimerFixtures.MINUTE
import com.anotherwhy.zero.timer.TimerFixtures.all
import com.anotherwhy.zero.timer.TimerFixtures.running
import com.anotherwhy.zero.timer.TimerFixtures.snapshot
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.Robolectric
import org.robolectric.RobolectricTestRunner
import org.robolectric.RuntimeEnvironment
import org.robolectric.Shadows.shadowOf

/**
 * Stop on a timer with no name: it stops at the press, and the app opens on "What was it?" for that
 * entry (src/navigation/linking.ts reads the address).
 */
@RunWith(RobolectricTestRunner::class)
class TimerFinishActivityTest {
  private val context: Context = RuntimeEnvironment.getApplication()

  /** Presses the button for [entry]; returns what it opened. */
  private fun press(entry: String?): Intent {
    val intent = Intent(context, TimerFinishActivity::class.java)
    if (entry != null) intent.putExtra(TimerFinishActivity.EXTRA_ENTRY, entry)
    val activity = Robolectric.buildActivity(TimerFinishActivity::class.java, intent).create().get()
    assertTrue("it draws nothing, so it must be gone at once", activity.isFinishing)
    return checkNotNull(shadowOf(activity).nextStartedActivity) { "nothing opened" }
  }

  private fun types(): List<String> = TimerStore.actions(context).all().map { it.getString("type") }

  @Test
  fun `it stops the timer and opens the app on that entry`() {
    TimerStore.write(context, snapshot(running = running("e1", "", System.currentTimeMillis() - MINUTE)).toString())
    val opened = press("e1")
    assertEquals(listOf("stop"), types())
    assertNull(TimerStore.state(context)?.running)
    assertEquals("zero://time?finish=1&entryId=e1", opened.dataString)
    assertEquals(AppActivity::class.java.name, opened.component?.className)
    assertEquals(context.packageName, opened.component?.packageName)
  }

  @Test
  fun `a timer started on the widget and not saved yet is stopped by the id of its press`() {
    TimerStore.write(context, snapshot().toString())
    TimerStore.queueStart(context, "", "", "")
    val id = checkNotNull(TimerStore.state(context)?.running?.id)
    assertEquals("zero://time?finish=1&entryId=$id", press(id).dataString)
    assertEquals(listOf("start", "stop"), types())
  }

  @Test
  fun `a second tap, or a button drawn for a timer since replaced, stops nothing`() {
    TimerStore.write(context, snapshot(running = running("e1", "", System.currentTimeMillis() - MINUTE)).toString())
    press("e1")
    press("e1")
    assertEquals(listOf("stop"), types())

    TimerStore.queueStart(context, "Walk", "", "")
    press("e1")
    assertEquals(listOf("stop", "start"), types())
    assertEquals("Walk", TimerStore.state(context)?.timers?.single()?.title)
  }

  @Test
  fun `with no data or no entry named, it only opens the app`() {
    press("e1")
    press(null)
    assertEquals(0, types().size)
  }
}
