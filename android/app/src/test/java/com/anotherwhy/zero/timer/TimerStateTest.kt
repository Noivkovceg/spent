package com.anotherwhy.zero.timer

import android.graphics.Color
import com.anotherwhy.zero.timer.TimerFixtures.HOUR
import com.anotherwhy.zero.timer.TimerFixtures.MINUTE
import com.anotherwhy.zero.timer.TimerFixtures.quick
import com.anotherwhy.zero.timer.TimerFixtures.running
import com.anotherwhy.zero.timer.TimerFixtures.snapshot
import java.util.Calendar
import java.util.TimeZone
import org.json.JSONArray
import org.json.JSONObject
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner

/**
 * What the timer widget shows, worked out from the app's last snapshot and the presses made on the
 * widget since: the timer that runs, and the day's total. Fixed moments in one time zone, so no
 * result depends on when or where the test runs.
 */
@RunWith(RobolectricTestRunner::class)
class TimerStateTest {
  private val startZone: TimeZone = TimeZone.getDefault()

  @Before
  fun fixZone() {
    TimeZone.setDefault(TimeZone.getTimeZone("Asia/Kolkata"))
  }

  @After
  fun restoreZone() {
    TimeZone.setDefault(startZone)
  }

  /** A moment on [day] December 2026. */
  private fun at(day: Int, hour: Int, minute: Int = 0): Long =
      Calendar.getInstance().run {
        clear()
        set(2026, Calendar.DECEMBER, day, hour, minute, 0)
        timeInMillis
      }

  private fun state(dayMs: Long = 0, running: JSONObject? = null, quick: List<JSONObject> = emptyList()): TimerState =
      checkNotNull(
          TimerState.parse(snapshot(day = "2026-12-28", dayMs = dayMs, running = running, quick = quick).toString()))

  private fun press(type: String, id: String, at: Long, title: String = "", entry: String = ""): JSONObject =
      JSONObject()
          .put("id", id)
          .put("type", type)
          .put("at", at)
          .put("title", title)
          .put("taskId", "")
          .put("categoryId", "")
          .put("entryId", entry)

  private fun presses(vararg list: JSONObject) = JSONArray().also { all -> list.forEach { all.put(it) } }

  // Reading a snapshot

  @Test
  fun `a snapshot is read whole`() {
    val offered = listOf(quick("Walk", "task_1", "cat_1"), quick("Letters"))
    val s = state(2 * HOUR, running("e1", "Reading", at(28, 9)), offered)
    assertTrue(s.ready)
    assertEquals("2026-12-28", s.day)
    assertEquals(2 * HOUR, s.dayMs)
    assertEquals(TimerState.Running("e1", "Reading", at(28, 9)), s.running)
    assertEquals(listOf(TimerState.Quick("Walk", "task_1", "cat_1"), TimerState.Quick("Letters", "", "")), s.quick)
    assertEquals(
        TimerState.Face(Color.parseColor("#1F6F5B"), Color.parseColor("#2C8069"), Color.parseColor("#CDE7DF")), s.light)
    assertEquals(
        TimerState.Face(Color.parseColor("#164F41"), Color.parseColor("#205F50"), Color.parseColor("#A9CFC4")), s.dark)
    assertEquals("Start timer", s.word("start"))
    assertEquals("", s.word("a word the app never sent"))
  }

  @Test
  fun `with nothing running, nothing runs`() {
    assertNull(state().running)
  }

  @Test
  fun `before onboarding, the snapshot is read and says the app is not ready`() {
    val s = checkNotNull(TimerState.parse(snapshot(ready = false).toString()))
    assertFalse(s.ready)
    assertEquals("Open Spent to begin", s.word("openToStart"))
  }

  @Test
  fun `no snapshot, an empty one and one cut short are nothing, not a crash`() {
    val whole = snapshot().toString()
    for (text in listOf(null, "", " ", "null", "[]", "{}", "{", "timer", whole.dropLast(1), whole.take(whole.length / 2))) {
      assertNull("read: $text", TimerState.parse(text))
    }
  }

  @Test
  fun `a snapshot with a part missing or of another kind is nothing, not a crash`() {
    for (key in listOf("day", "dayMs", "quick", "light", "dark", "words")) {
      assertNull("without $key", TimerState.parse(snapshot().apply { remove(key) }.toString()))
    }
    for (key in listOf("dayMs", "quick", "light", "dark", "words", "timers")) {
      assertNull("$key is a word", TimerState.parse(snapshot().put(key, "a word").toString()))
    }
    assertNull("a timer with no start", TimerState.parse(snapshot(running = JSONObject().put("id", "e1")).toString()))
    assertNull("a quick start with no title", TimerState.parse(snapshot(quick = listOf(JSONObject())).toString()))
  }

  @Test
  fun `a colour that is not one, or is empty, makes the snapshot nothing, not a crash`() {
    for (colour in listOf("", "#", "#12", "#GGGGGG", "green-ish")) {
      for (mode in listOf("light", "dark")) {
        val json = snapshot().apply { getJSONObject(mode).put("card", colour) }.toString()
        assertNull("$mode card is '$colour'", TimerState.parse(json))
      }
    }
    assertNotNull(TimerState.parse(snapshot().toString()))
  }

  // Presses the app has not saved yet

  @Test
  fun `a start shows at once, from the moment of the press, under the id of the press`() {
    val s = state(HOUR).after(presses(press("start", "a1", at(28, 10), "Walk")))
    assertEquals(TimerState.Running("a1", "Walk", at(28, 10)), s.running)
    assertEquals(HOUR + 25 * MINUTE, s.totalAt(at(28, 10, 25)))
  }

  @Test
  fun `a stop adds the timer's time to the day`() {
    val s = state(HOUR, running("e1", "Reading", at(28, 9))).after(presses(press("stop", "b1", at(28, 9, 40))))
    assertNull(s.running)
    assertEquals(HOUR + 40 * MINUTE, s.totalAt(at(28, 9, 40)))
    // It has stopped: the total no longer grows.
    assertEquals(HOUR + 40 * MINUTE, s.totalAt(at(28, 15)))
  }

  @Test
  fun `starting another thing leaves the first running, and no minute counts twice`() {
    val s =
        state(0, running("e1", "Reading", at(28, 9)))
            .after(presses(press("start", "a1", at(28, 9, 30), "Walk"), press("stop", "b1", at(28, 9, 50), entry = "a1")))
    assertEquals(listOf("e1"), s.timers.map { it.id })
    assertEquals(HOUR, s.totalAt(at(28, 10)))
  }

  @Test
  fun `what runs is not started a second time, but two with no name are two`() {
    val s =
        state(0, running("e1", "Reading", at(28, 9)))
            .after(presses(press("start", "a1", at(28, 9, 5), "Reading"), press("start", "a2", at(28, 9, 6)), press("start", "a3", at(28, 9, 7))))
    assertEquals(listOf("a3", "a2", "e1"), s.timers.map { it.id })
  }

  @Test
  fun `a stop made before several could run stops the last one started`() {
    assertEquals(listOf("work"), two().after(presses(press("stop", "p1", at(28, 11)))).timers.map { it.id })
  }

  // A stop taken back

  @Test
  fun `one stopped by mistake goes on from its own start, the time between counted too`() {
    val stop = press("stop", "p1", at(28, 9, 40), entry = "e1")
    val s = state(HOUR, running("e1", "Reading", at(28, 9))).after(presses(stop))
    assertEquals("e1", s.slip(at(28, 9, 41))?.id)
    assertNull(s.slip(at(28, 9, 43)))
    val back = s.after(presses(press("resume", "p2", at(28, 9, 41), entry = "e1")))
    assertEquals(at(28, 9), back.running?.startAt)
    assertNull(back.stopped)
    assertEquals(2 * HOUR, back.totalAt(at(28, 10)))
  }

  @Test
  fun `one the app itself has saved as stopped goes on too, and its saved time is not counted twice`() {
    val stopped = running("e1", "Reading", at(28, 9)).put("endAt", at(28, 9, 30))
    val s = checkNotNull(TimerState.parse(snapshot(day = "2026-12-28", dayMs = 30 * MINUTE, stopped = stopped).toString()))
    val back = s.after(presses(press("resume", "p1", at(28, 9, 31), entry = "e1")))
    assertEquals("Reading", back.running?.title)
    assertEquals(HOUR, back.totalAt(at(28, 10)))
    // Another one is not known here: nothing to go on with.
    assertEquals(s, s.after(presses(press("resume", "p1", at(28, 9, 31), entry = "e0"))))
  }

  @Test
  fun `presses are applied in order`() {
    val s =
        state()
            .after(
                presses(
                    press("start", "a1", at(28, 8), "Walk"),
                    press("stop", "b1", at(28, 8, 20)),
                    press("start", "a2", at(28, 9), "Letters")))
    assertEquals("Letters", s.running?.title)
    assertEquals(20 * MINUTE, s.totalAt(at(28, 9)))
    assertEquals(30 * MINUTE, s.totalAt(at(28, 9, 10)))
  }

  /** The app has saved the start, but the press has not left the queue: it is the same timer, not a second one. */
  @Test
  fun `a start the snapshot already holds is not applied again`() {
    val saved = running("a1", "Walk, renamed in the app", at(28, 10))
    val s = state(HOUR, saved).after(presses(press("start", "a1", at(28, 10), "Walk")))
    assertEquals(listOf("Walk, renamed in the app"), s.timers.map { it.title })

    val stopped =
        state(HOUR, saved)
            .after(presses(press("start", "a1", at(28, 10), "Walk"), press("stop", "b1", at(28, 10, 30))))
    assertNull(stopped.running)
    assertEquals(HOUR + 30 * MINUTE, stopped.totalAt(at(28, 12)))
  }

  @Test
  fun `a stop with nothing running changes nothing`() {
    assertEquals(state(HOUR), state(HOUR).after(presses(press("stop", "b1", at(28, 12)))))
  }

  @Test
  fun `no presses change nothing, and an entry that is not a press is passed over`() {
    assertEquals(state(HOUR), state(HOUR).after(JSONArray()))
    val odd = JSONArray().put("a word").put(7).put(press("start", "a1", at(28, 10), "Walk"))
    assertEquals("Walk", state(HOUR).after(odd).running?.title)
  }

  @Test
  fun `the phone's time set back never takes time off the day`() {
    val s = state(HOUR, running("e1", "Reading", at(28, 11)))
    assertEquals(HOUR, s.totalAt(at(28, 10)))
    assertEquals(HOUR, s.after(presses(press("stop", "b1", at(28, 10)))).totalAt(at(28, 10)))
  }

  // The day's total

  @Test
  fun `the running timer is in the total, though not in the finished time the app sends`() {
    assertEquals(2 * HOUR + 15 * MINUTE, state(2 * HOUR, running("e1", "Reading", at(28, 9))).totalAt(at(28, 9, 15)))
  }

  @Test
  fun `a new day starts from nothing`() {
    val s = state(5 * HOUR)
    assertEquals(5 * HOUR, s.totalAt(at(28, 23, 59)))
    assertEquals(0L, s.totalAt(at(29, 0)))
  }

  @Test
  fun `a timer that runs past midnight counts in the new day from midnight only`() {
    val s = state(5 * HOUR, running("e1", "Reading", at(28, 23)))
    assertEquals(6 * HOUR - MINUTE, s.totalAt(at(28, 23, 59)))
    assertEquals(20 * MINUTE, s.totalAt(at(29, 0, 20)))
    val stopped = s.after(presses(press("stop", "b1", at(29, 0, 30))))
    assertEquals(30 * MINUTE, stopped.totalAt(at(29, 8)))
  }

  @Test
  fun `a length reads in the app's words, to the nearest minute as the app rounds it`() {
    val s = state()
    assertEquals("0 min", s.length(0))
    assertEquals("0 min", s.length(29_999))
    assertEquals("1 min", s.length(30_000))
    assertEquals("59 min", s.length(59 * MINUTE))
    assertEquals("1 h", s.length(HOUR))
    assertEquals("3 h 20 min", s.length(3 * HOUR + 20 * MINUTE))
    assertEquals("26 h 5 min", s.length(26 * HOUR + 5 * MINUTE))
  }

  // Two at once

  private fun two(): TimerState =
      checkNotNull(
          TimerState.parse(
              snapshot(
                      day = "2026-12-28",
                      dayMs = HOUR,
                      running = running("call", "Call", at(28, 10)),
                      others = listOf(running("work", "Work", at(28, 9))),
                  )
                  .toString()))

  @Test
  fun `the same minutes of two timers count once`() {
    assertEquals(HOUR + HOUR + 30 * MINUTE, two().totalAt(at(28, 10, 30)))
  }

  @Test
  fun `each is stopped by itself, and the other goes on`() {
    val onTop = two().after(presses(press("stop", "p1", at(28, 10, 15), entry = "call")))
    assertEquals(listOf(TimerState.Running("work", "Work", at(28, 9))), onTop.timers)
    assertEquals(HOUR + 2 * HOUR, onTop.totalAt(at(28, 11)))
    val first = two().after(presses(press("stop", "p1", at(28, 10, 15), entry = "work")))
    assertEquals("call", first.timers.single().id)
    assertEquals(HOUR + 2 * HOUR, first.totalAt(at(28, 11)))
  }

  @Test
  fun `the time between two that ran apart is not counted`() {
    val s =
        two().after(
            presses(
                press("stop", "p1", at(28, 10, 30), entry = "work"),
                press("stop", "p2", at(28, 10, 30), entry = "call"),
                press("start", "p3", at(28, 11), "Walk")))
    assertEquals(HOUR + 90 * MINUTE + 10 * MINUTE, s.totalAt(at(28, 11, 10)))
  }

  /** An update of the app finds the snapshot of the version before, and may find a timer running in it. */
  @Test
  fun `a snapshot of a version with one timer, and one beneath it, is read too`() {
    val old =
        snapshot(day = "2026-12-28").apply {
          remove("timers")
          remove("stopped")
          put("running", running("call", "Call", at(28, 10)))
          put("below", running("work", "Work", at(28, 9)))
        }
    assertEquals(listOf("call", "work"), checkNotNull(TimerState.parse(old.toString())).timers.map { it.id })
    old.put("running", JSONObject.NULL).put("below", JSONObject.NULL)
    assertEquals(emptyList<TimerState.Running>(), checkNotNull(TimerState.parse(old.toString())).timers)
  }
}
