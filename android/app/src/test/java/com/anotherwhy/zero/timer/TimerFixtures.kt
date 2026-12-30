package com.anotherwhy.zero.timer

import java.util.Calendar
import org.json.JSONArray
import org.json.JSONObject

/** Snapshots shaped as the app writes them (src/features/widgets/timerPublish.ts), with made-up things to do. */
internal object TimerFixtures {
  const val MINUTE = 60_000L
  const val HOUR = 60 * MINUTE

  /** The English words the app sends (src/i18n/locales/en.json). */
  private val WORDS =
      mapOf(
          "start" to "Start timer",
          "stop" to "Stop",
          "noName" to "No name yet",
          "today" to "Time today",
          "running" to "Running",
          "hours" to "{h} h",
          "hoursMinutes" to "{h} h {m} min",
          "minutes" to "{m} min",
          "startOf" to "Start {t}",
          "openToStart" to "Open Spent to begin",
          "more" to "{n} more",
          "another" to "+ New",
          "anotherSpoken" to "Start another timer",
          "stopped" to "Stopped: {t}",
          "goOn" to "Continue",
          "due" to "Planned time is up: {t}",
          "dueAfter" to "You planned {t} for it.",
          "ask" to "Still going: {t}?",
          "ranFor" to "The timer has been running for {t}.",
          "keep" to "Yes",
          "endedEarlier" to "It ended earlier",
          "channelRunning" to "Running timer",
          "channelAsk" to "Forgotten timer",
      )

  /** The day key of [at], as the app writes it. */
  fun dayOf(at: Long): String {
    val c = Calendar.getInstance().apply { timeInMillis = at }
    return listOf(c.get(Calendar.YEAR), c.get(Calendar.MONTH) + 1, c.get(Calendar.DAY_OF_MONTH))
        .mapIndexed { i, n -> n.toString().padStart(if (i == 0) 4 else 2, '0') }
        .joinToString("-")
  }

  fun running(id: String, title: String, startAt: Long): JSONObject =
      JSONObject().put("id", id).put("title", title).put("startAt", startAt)

  fun quick(title: String, taskId: String = "", categoryId: String = ""): JSONObject =
      JSONObject().put("title", title).put("taskId", taskId).put("categoryId", categoryId)

  /** A whole snapshot; today's unless [day] says otherwise. */
  fun snapshot(
      ready: Boolean = true,
      day: String = dayOf(System.currentTimeMillis()),
      dayMs: Long = 0,
      running: JSONObject? = null,
      quick: List<JSONObject> = emptyList(),
      /** The others that run, started before [running], the last of them first. */
      others: List<JSONObject> = emptyList(),
      stopped: JSONObject? = null,
      askAfterMs: Long = 0,
  ): JSONObject =
      JSONObject()
          .put("ready", ready)
          .put("day", day)
          .put("dayMs", dayMs)
          .put("timers", JSONArray().also { list -> (listOfNotNull(running) + others).forEach { list.put(it) } })
          .put("stopped", stopped ?: JSONObject.NULL)
          .put("notice", true)
          .put("askAfterMs", askAfterMs)
          .put("quick", JSONArray().also { list -> quick.forEach { list.put(it) } })
          .put("light", face("#1F6F5B", "#2C8069", "#CDE7DF"))
          .put("dark", face("#164F41", "#205F50", "#A9CFC4"))
          .put("words", JSONObject().also { words -> WORDS.forEach { (key, word) -> words.put(key, word) } })

  private fun face(card: String, raise: String, quiet: String): JSONObject =
      JSONObject().put("card", card).put("raise", raise).put("quiet", quiet)

  /** The queued presses, first to last. */
  fun JSONArray.all(): List<JSONObject> = (0 until length()).map(::getJSONObject)
}
