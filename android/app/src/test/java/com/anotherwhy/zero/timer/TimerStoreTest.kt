package com.anotherwhy.zero.timer

import android.content.Context
import com.anotherwhy.zero.timer.TimerFixtures.HOUR
import com.anotherwhy.zero.timer.TimerFixtures.all
import com.anotherwhy.zero.timer.TimerFixtures.running
import com.anotherwhy.zero.timer.TimerFixtures.snapshot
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
 * The timer widget's storage: the app's last snapshot, and the presses made since, which wait in
 * order until the app has saved each one (src/data/services/timerActions.ts reads and removes them).
 */
@RunWith(RobolectricTestRunner::class)
class TimerStoreTest {
  private val context: Context = RuntimeEnvironment.getApplication()

  private fun queued(): List<JSONObject> = TimerStore.actions(context).all()

  /** Puts [text] where the presses are kept, as a write gone wrong would. */
  private fun storeQueue(text: String) {
    context.getSharedPreferences("spent_timer", Context.MODE_PRIVATE).edit().putString("actions", text).commit()
  }

  /** What the app takes as a press; it drops anything else (parseTimerActions in timerActions.ts). */
  private fun isPress(o: JSONObject): Boolean =
      (o.get("id") as? String).orEmpty().isNotEmpty() &&
          o.get("type") in listOf("start", "stop", "resume") &&
          o.get("at") is Number &&
          listOf("title", "taskId", "categoryId", "entryId").all { o.get(it) is String }

  // The snapshot

  @Test
  fun `before the app writes, there is no state and no press`() {
    assertNull(TimerStore.state(context))
    assertEquals(0, TimerStore.actions(context).length())
  }

  @Test
  fun `a snapshot is stored, and the same one again is not a change`() {
    val first = snapshot(dayMs = HOUR).toString()
    assertTrue(TimerStore.write(context, first))
    assertFalse(TimerStore.write(context, first))
    assertEquals(HOUR, TimerStore.state(context)?.dayMs)
    assertTrue(TimerStore.write(context, snapshot(dayMs = 2 * HOUR).toString()))
    assertEquals(2 * HOUR, TimerStore.state(context)?.dayMs)
  }

  @Test
  fun `a broken snapshot is no state, and the next good one is read`() {
    TimerStore.write(context, "{\"ready\":tru")
    assertNull(TimerStore.state(context))
    TimerStore.write(context, snapshot().toString())
    assertEquals(true, TimerStore.state(context)?.ready)
  }

  // The presses

  @Test
  fun `presses are kept in order, each with its moment, an id of its own and the fields the app reads`() {
    val before = System.currentTimeMillis()
    TimerStore.queueStart(context, "Walk", "task_1", "cat_1")
    TimerStore.queueStop(context, "e1")
    TimerStore.queueResume(context, "e1")
    val after = System.currentTimeMillis()

    val list = queued()
    assertEquals(listOf("start", "stop", "resume"), list.map { it.getString("type") })
    assertEquals(listOf("", "e1", "e1"), list.map { it.getString("entryId") })
    assertEquals(listOf("Walk", "", ""), list.map { it.getString("title") })
    assertEquals(listOf("task_1", "", ""), list.map { it.getString("taskId") })
    assertEquals(listOf("cat_1", "", ""), list.map { it.getString("categoryId") })

    val moments = list.map { it.getLong("at") }
    assertEquals(moments.sorted(), moments)
    assertTrue("$moments in $before..$after", moments.all { it in before..after })

    val ids = list.map { it.getString("id") }
    assertEquals(3, ids.toSet().size)
    // A start's id becomes the entry's own, made as the app makes them: 24 characters.
    assertTrue(ids.toString(), ids.all { Regex("[0-9a-f]{24}").matches(it) })
    assertTrue(list.toString(), list.all(::isPress))
  }

  @Test
  fun `words of any kind come back as they were`() {
    val title = "He said \"go\" \\ 50% \n прогулка 🚶 {t}"
    TimerStore.queueStart(context, title, "", "")
    assertEquals(title, queued().single().getString("title"))
  }

  @Test
  fun `removing the presses the app has saved leaves the others, in order`() {
    repeat(4) { TimerStore.queueStart(context, "Thing $it", "", "") }
    val ids = queued().map { it.getString("id") }
    TimerStore.remove(context, setOf(ids[0], ids[2], "an id never queued"))
    assertEquals(listOf("Thing 1", "Thing 3"), queued().map { it.getString("title") })
    TimerStore.remove(context, emptySet())
    assertEquals(listOf(ids[1], ids[3]), queued().map { it.getString("id") })
    TimerStore.remove(context, ids.toSet())
    assertEquals(0, queued().size)
  }

  @Test
  fun `a press made while the app saves the ones before it is kept`() {
    TimerStore.queueStart(context, "Walk", "", "")
    val saving = queued().map { it.getString("id") }.toSet()
    TimerStore.queueStop(context, "e1")
    TimerStore.remove(context, saving)
    assertEquals(listOf("stop"), queued().map { it.getString("type") })
  }

  @Test
  fun `a queue that cannot be read is empty, and the next press is kept`() {
    for (broken in listOf("", "[{", "{}", "null")) {
      storeQueue(broken)
      assertEquals("read: $broken", 0, TimerStore.actions(context).length())
      TimerStore.queueStop(context, "e1")
      assertEquals("after: $broken", 1, queued().size)
    }
  }

  @Test
  fun `past the most presses kept, the oldest stay`() {
    val full = JSONArray()
    repeat(500) { full.put(JSONObject().put("id", "p$it").put("type", "stop").put("at", 1L)) }
    storeQueue(full.toString())
    TimerStore.queueStop(context, "e1")
    val list = queued()
    assertEquals(500, list.size)
    assertEquals("p0", list.first().getString("id"))
    assertEquals("p499", list.last().getString("id"))
  }

  // The two together

  @Test
  fun `a press shows at once, and a snapshot written meanwhile never undoes it`() {
    TimerStore.write(context, snapshot(dayMs = HOUR).toString())
    TimerStore.queueStart(context, "Walk", "", "")
    val id = queued().single().getString("id")
    assertEquals(id, TimerStore.state(context)?.running?.id)
    assertEquals("Walk", TimerStore.state(context)?.running?.title)

    // The app wrote what it knew: it has not read the press yet.
    TimerStore.write(context, snapshot(dayMs = 2 * HOUR).toString())
    assertEquals("Walk", TimerStore.state(context)?.running?.title)

    // It has now, and says the same with the press still queued and once it is gone.
    val startAt = queued().single().getLong("at")
    TimerStore.write(context, snapshot(dayMs = 2 * HOUR, running = running(id, "Walk", startAt)).toString())
    assertEquals(TimerState.Running(id, "Walk", startAt), TimerStore.state(context)?.running)
    TimerStore.remove(context, setOf(id))
    assertEquals(TimerState.Running(id, "Walk", startAt), TimerStore.state(context)?.running)
  }

  @Test
  fun `a stop shows at once`() {
    TimerStore.write(context, snapshot(running = running("e1", "Reading", System.currentTimeMillis() - HOUR)).toString())
    assertEquals("e1", TimerStore.state(context)?.running?.id)
    TimerStore.queueStop(context, "e1")
    assertNull(TimerStore.state(context)?.running)
  }
}
