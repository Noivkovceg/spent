package com.anotherwhy.zero.habits

import android.content.Context
import com.anotherwhy.zero.bridge.HabitWidgetModule
import com.anotherwhy.zero.habits.HabitFixtures.all
import com.anotherwhy.zero.habits.HabitFixtures.habit
import com.anotherwhy.zero.habits.HabitFixtures.snapshot
import com.anotherwhy.zero.habits.HabitFixtures.today
import com.facebook.react.bridge.BridgeReactContext
import com.facebook.react.bridge.JavaOnlyArray
import org.json.JSONArray
import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.RuntimeEnvironment

/**
 * The habits' storage outside the app: its last snapshot, and the ticks made since, which wait until the
 * app has saved each one (src/data/services/habitActions.ts reads and removes them).
 */
@RunWith(RobolectricTestRunner::class)
class HabitStoreTest {
  private val context: Context = RuntimeEnvironment.getApplication()

  private fun queued(): List<JSONObject> = HabitStore.actions(context).all()

  private fun shown(): List<Pair<String, Boolean>> =
      HabitStore.state(context)?.on(System.currentTimeMillis())?.habits.orEmpty().map { it.title to it.done }

  @Test
  fun `before the app writes, there is no state and no press`() {
    assertNull(HabitStore.state(context))
    assertEquals(0, queued().size)
  }

  @Test
  fun `a snapshot that cannot be read is no state`() {
    val broken =
        listOf("", "{", "{}", snapshot().put("light", JSONObject()).toString(), snapshot().put("days", 1).toString())
    for (stored in broken) {
      HabitStore.write(context, stored)
      assertNull(stored, HabitStore.state(context))
    }
  }

  @Test
  fun `a tick shows at once, in its place, and is queued with the fields the app reads`() {
    HabitStore.write(context, snapshot(habit("a", "Read"), habit("b", "Walk")).toString())
    HabitStore.queue(context, "a", today(), done = true)
    assertEquals(listOf("Read" to true, "Walk" to false), shown())
    val press = queued().single()
    assertTrue(Regex("[0-9a-f]{24}").matches(press.getString("id")))
    assertEquals("a", press.getString("habitId"))
    assertEquals(today(), press.getString("day"))
    assertEquals(true, press.get("done"))
    // The snapshot's other day is another day.
    assertEquals(1, HabitStore.state(context)?.days?.flatMap { it.habits }?.count { it.done })
  }

  @Test
  fun `those done when the app wrote come after those still to do, each in the user's order`() {
    HabitStore.write(
        context,
        snapshot(habit("a", "A", done = true), habit("b", "B"), habit("c", "C", over = true), habit("d", "D")).toString())
    assertEquals(listOf("B", "D", "A", "C"), shown().map { it.first })
    assertEquals(2, HabitStore.state(context)?.on(System.currentTimeMillis())?.left)
  }

  @Test
  fun `two quick taps tick once, and a tick taken back is queued as such`() {
    HabitStore.write(context, snapshot(habit("a", "Read")).toString())
    HabitStore.queue(context, "a", today(), done = true)
    HabitStore.queue(context, "a", today(), done = true)
    HabitStore.queue(context, "a", today(), done = false)
    HabitStore.queue(context, "a", today(), done = false)
    assertEquals(listOf(true, false), queued().map { it.getBoolean("done") })
    assertEquals(listOf("Read" to false), shown())
  }

  @Test
  fun `knows whether a day is ticked, also one the snapshot does not reach`() {
    HabitStore.write(context, snapshot(habit("a", "Read", done = true), habit("b", "Walk")).toString())
    assertTrue(HabitStore.isDone(context, "a", today()))
    assertFalse(HabitStore.isDone(context, "b", today()))
    assertFalse(HabitStore.isDone(context, "b", "2020-01-01"))
    HabitStore.queue(context, "b", "2020-01-01", done = true)
    assertTrue(HabitStore.isDone(context, "b", "2020-01-01"))
  }

  @Test
  fun `a press without its habit or day is not kept`() {
    HabitStore.queue(context, "", today(), done = true)
    HabitStore.queue(context, "a", "", done = true)
    assertEquals(0, queued().size)
  }

  @Test
  fun `past the most presses kept, the oldest stay`() {
    val full = JSONArray()
    repeat(500) { full.put(JSONObject().put("id", "p$it").put("habitId", "x").put("day", "d$it").put("done", true)) }
    context.getSharedPreferences("spent_habits", Context.MODE_PRIVATE).edit().putString("actions", full.toString()).commit()
    HabitStore.queue(context, "a", today(), done = true)
    assertEquals(500, queued().size)
    assertEquals("p499", queued().last().getString("id"))
  }

  // The app's side of it

  @Test
  fun `the app reads the presses, removes those it saved, and its next snapshot is drawn even when unchanged`() {
    val module = HabitWidgetModule(BridgeReactContext(context))
    assertEquals("[]", module.readActions())
    val before = snapshot(habit("a", "Read"), habit("b", "Walk")).toString()
    module.writeSnapshot(before)
    assertFalse(HabitStore.write(context, before))
    HabitStore.queue(context, "a", today(), done = true)
    HabitStore.queue(context, "b", today(), done = true)

    val read = JSONArray(module.readActions()).all()
    assertEquals(listOf("a", "b"), read.map { it.getString("habitId") })
    module.removeActions(JavaOnlyArray.of(read[0].getString("id")))
    assertEquals(listOf("b"), queued().map { it.getString("habitId") })
    assertTrue(HabitStore.write(context, before))
    assertFalse(HabitStore.write(context, before))
    // Nothing of ours removed: nothing to draw again.
    module.removeActions(JavaOnlyArray.of("another"))
    assertFalse(HabitStore.write(context, before))
  }
}
