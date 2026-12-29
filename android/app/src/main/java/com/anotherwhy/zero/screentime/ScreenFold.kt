package com.anotherwhy.zero.screentime

/** One thing Android noted about the screen: what happened, in which app and page of it, and when. */
data class ScreenEvent(val type: Int, val app: String, val page: String?, val at: Long)

/** One app in front of the user, without a break. */
data class Stretch(val app: String, val start: Long, val end: Long)

data class ScreenUse(val stretches: List<Stretch>, val unlocks: List<Long>)

/**
 * Turns Android's log of what came to the front and went away into stretches of use. One app counts at a
 * time, the one that came last, so two side by side are not two hours in one. Pure: no Android class, so a
 * plain test covers it; the numbers are UsageEvents.Event's own.
 */
object ScreenFold {
  const val RESUMED = 1
  const val PAUSED = 2
  const val SCREEN_OFF = 16
  const val LOCKED = 17
  const val UNLOCKED = 18
  const val STOPPED = 23
  const val SHUT_DOWN = 26
  const val STARTED_UP = 27

  /** An app going from one page of its own to another pauses for a moment: that is one stretch. */
  private const val SAME_STRETCH_MS = 2_000L

  private class Front(val app: String, var page: String?, val since: Long)

  /** `events` are in order. Whatever is still in front at the end is counted to `now`. */
  fun fold(events: Sequence<ScreenEvent>, now: Long): ScreenUse {
    val stretches = ArrayList<Stretch>()
    val unlocks = ArrayList<Long>()
    var front: Front? = null
    var last = 0L

    fun close(at: Long) {
      val gone = front ?: return
      front = null
      if (at <= gone.since) return
      val before = stretches.lastOrNull()
      if (before != null && before.app == gone.app && gone.since - before.end <= SAME_STRETCH_MS) {
        stretches[stretches.size - 1] = before.copy(end = at)
      } else {
        stretches.add(Stretch(gone.app, gone.since, at))
      }
    }

    for (event in events) {
      val current = front
      when (event.type) {
        RESUMED ->
            if (current != null && current.app == event.app) {
              current.page = event.page
            } else {
              close(event.at)
              front = Front(event.app, event.page, event.at)
            }
        // A page left behind says goodbye after the next one came: only the one in front ends the stretch.
        PAUSED,
        STOPPED ->
            if (current != null && current.app == event.app && (event.page == null || event.page == current.page)) {
              close(event.at)
            }
        SCREEN_OFF,
        LOCKED,
        SHUT_DOWN -> close(event.at)
        // It went off without a word (an empty battery): nothing is known after the last thing noted.
        STARTED_UP -> close(last)
        UNLOCKED -> unlocks.add(event.at)
      }
      last = event.at
    }
    close(now)
    return ScreenUse(stretches, unlocks)
  }
}
