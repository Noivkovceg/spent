package com.anotherwhy.zero.screentime

import org.junit.Assert.assertEquals
import org.junit.Test

/** Android's log as it is written in life, and the stretches of use it means. */
class ScreenFoldTest {
  private fun fold(vararg events: ScreenEvent, now: Long = 100_000) = ScreenFold.fold(events.asSequence(), now)

  private fun on(app: String, at: Long, page: String = "Main") = ScreenEvent(ScreenFold.RESUMED, app, page, at)

  private fun off(app: String, at: Long, page: String = "Main") = ScreenEvent(ScreenFold.PAUSED, app, page, at)

  private fun phone(type: Int, at: Long) = ScreenEvent(type, "android", null, at)

  @Test
  fun `one app after another`() {
    val use = fold(on("maps", 1_000), off("maps", 11_000), on("chat", 11_050), off("chat", 20_000))
    assertEquals(listOf(Stretch("maps", 1_000, 11_000), Stretch("chat", 11_050, 20_000)), use.stretches)
  }

  @Test
  fun `going from page to page in an app is one stretch`() {
    val use =
        fold(on("chat", 1_000, "List"), off("chat", 5_000, "List"), on("chat", 5_200, "Talk"), off("chat", 9_000, "Talk"))
    assertEquals(listOf(Stretch("chat", 1_000, 9_000)), use.stretches)
  }

  @Test
  fun `the page left behind says goodbye late, and that ends nothing`() {
    val stopped = ScreenEvent(ScreenFold.STOPPED, "chat", "List", 6_000)
    val use = fold(on("chat", 1_000, "List"), on("chat", 5_000, "Talk"), stopped, off("chat", 9_000, "Talk"))
    assertEquals(listOf(Stretch("chat", 1_000, 9_000)), use.stretches)
  }

  @Test
  fun `two side by side count once, for the one that came last`() {
    val use = fold(on("maps", 1_000), on("chat", 4_000), off("maps", 6_000), off("chat", 9_000))
    assertEquals(listOf(Stretch("maps", 1_000, 4_000), Stretch("chat", 4_000, 9_000)), use.stretches)
  }

  @Test
  fun `the screen going off ends it, and unlocks are counted`() {
    val use =
        fold(
            phone(ScreenFold.UNLOCKED, 500),
            on("chat", 1_000),
            phone(ScreenFold.SCREEN_OFF, 7_000),
            off("chat", 7_100),
            phone(ScreenFold.UNLOCKED, 50_000),
        )
    assertEquals(listOf(Stretch("chat", 1_000, 7_000)), use.stretches)
    assertEquals(listOf(500L, 50_000L), use.unlocks)
  }

  @Test
  fun `a phone that died counts to the last thing it noted`() {
    val use = fold(on("video", 1_000), phone(5, 8_000), phone(ScreenFold.STARTED_UP, 90_000))
    assertEquals(listOf(Stretch("video", 1_000, 8_000)), use.stretches)
  }

  @Test
  fun `what is in front now counts to now`() {
    assertEquals(listOf(Stretch("spent", 40_000, 100_000)), fold(on("spent", 40_000)).stretches)
  }

  @Test
  fun `an empty log is no use at all`() {
    assertEquals(ScreenUse(emptyList(), emptyList()), fold())
  }
}
