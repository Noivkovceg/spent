package com.anotherwhy.zero.timer

import android.content.Context
import com.anotherwhy.zero.bridge.TimerWidgetModule
import com.anotherwhy.zero.timer.TimerFixtures.HOUR
import com.anotherwhy.zero.timer.TimerFixtures.all
import com.anotherwhy.zero.timer.TimerFixtures.snapshot
import com.facebook.react.bridge.BridgeReactContext
import com.facebook.react.bridge.JavaOnlyArray
import org.json.JSONArray
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.RuntimeEnvironment

/** The app's side of the timer widget (src/data/timerWidget.ts): write a snapshot, read the presses, remove the saved ones. */
@RunWith(RobolectricTestRunner::class)
class TimerWidgetModuleTest {
  private val context: Context = RuntimeEnvironment.getApplication()
  private val module = TimerWidgetModule(BridgeReactContext(context))

  @Test
  fun `with nothing pressed, the app reads an empty list`() {
    assertEquals("[]", module.readActions())
  }

  @Test
  fun `the app's snapshot is what the widget reads`() {
    assertNull(TimerStore.state(context))
    module.writeSnapshot(snapshot(dayMs = HOUR).toString())
    assertEquals(HOUR, TimerStore.state(context)?.dayMs)
  }

  @Test
  fun `the app reads the presses in order, and removes one at a time as it saves them`() {
    TimerStore.queueStart(context, "Walk", "task_1", "cat_1")
    TimerStore.queueStart(context, "Letters", "", "")
    TimerStore.queueStop(context, "e1")
    val read = JSONArray(module.readActions()).all()
    assertEquals(listOf("Walk", "Letters", ""), read.map { it.getString("title") })

    module.removeActions(JavaOnlyArray.of(read[0].getString("id")))
    assertEquals(read.drop(1).map { it.getString("id") }, JSONArray(module.readActions()).all().map { it.getString("id") })
    module.removeActions(JavaOnlyArray.of())
    assertEquals(2, JSONArray(module.readActions()).length())
    module.removeActions(JavaOnlyArray.of(read[1].getString("id"), read[2].getString("id")))
    assertEquals("[]", module.readActions())
  }
}
