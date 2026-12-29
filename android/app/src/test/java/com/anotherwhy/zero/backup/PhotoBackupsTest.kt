package com.anotherwhy.zero.backup

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

/** The diary's pictures in the backup folder (Spent): whose file is whose, and how long one outlives its entry. */
class PhotoBackupsTest {
  private val one = "3f1c2b4a-5d6e-4f70-8a91-b2c3d4e5f607.jpg"
  private val two = "9a8b7c6d-5e4f-4a3b-9c2d-1e0f9a8b7c6d.jpg"
  private val day = 86_400_000L

  @Test
  fun `a file's name says which picture and which install`() {
    val name = PhotoBackups.fileName(one, "a1b2")
    assertEquals("spent-photo-a1b2-3f1c2b4a-5d6e-4f70-8a91-b2c3d4e5f607.zbak", name)
    assertEquals(one, PhotoBackups.photoIn(name))
    for (other in listOf("spent-backup-2026-11-10-a1b2.zbak", "$name (1)", name.replace(".zbak", ".partial"), one, "")) {
      assertNull(other, PhotoBackups.photoIn(other))
    }
    val names = listOf(name, PhotoBackups.fileName(two, "ffff"), "holiday.jpg")
    assertEquals(mapOf(one to name), PhotoBackups.own(names, "a1b2"))
  }

  @Test
  fun `the day's backups leave the pictures alone`() {
    val names = listOf(PhotoBackups.fileName(one, "a1b2"), "spent-backup-2026-11-10-a1b2.zbak")
    assertEquals(emptyList<String>(), BackupFiles.toDelete(names, 1, "a1b2"))
  }

  @Test
  fun `one taken out of the diary goes after a month, or after as long as the backups are kept`() {
    val folder = setOf(one, two)
    val (noted, none) = PhotoBackups.gone(setOf(one), folder, emptyMap(), 100 * day, 7)
    assertEquals(mapOf(two to 100 * day), noted)
    assertEquals(emptySet<String>(), none)
    assertEquals(emptySet<String>(), PhotoBackups.gone(setOf(one), folder, noted, 129 * day, 7).second)
    assertEquals(setOf(two), PhotoBackups.gone(setOf(one), folder, noted, 130 * day, 7).second)
    assertEquals(emptySet<String>(), PhotoBackups.gone(setOf(one), folder, noted, 130 * day, 60).second)
    // Once deleted it is not remembered, and one that came back starts anew.
    assertEquals(emptyMap<String, Long>(), PhotoBackups.gone(setOf(one), folder, noted, 130 * day, 7).first)
    assertEquals(emptyMap<String, Long>(), PhotoBackups.gone(folder, folder, noted, 120 * day, 7).first)
  }

  @Test
  fun `a clock set back does not keep a picture for ever`() {
    val (noted, _) = PhotoBackups.gone(emptySet(), setOf(one), mapOf(one to 900 * day), 100 * day, 7)
    assertEquals(mapOf(one to 100 * day), noted)
  }
}
