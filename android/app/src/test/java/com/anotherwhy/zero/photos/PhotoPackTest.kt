package com.anotherwhy.zero.photos

import java.io.ByteArrayInputStream
import java.io.ByteArrayOutputStream
import java.io.File
import java.util.zip.ZipEntry
import java.util.zip.ZipOutputStream
import org.junit.Assert.assertArrayEquals
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.rules.TemporaryFolder

/** A backup with the diary's pictures (Spent): what is written is read back, and no name in it leads out of the folder. */
class PhotoPackTest {
  @get:Rule val temporary = TemporaryFolder()

  private val one = "3f1c2b4a-5d6e-4f70-8a91-b2c3d4e5f607.jpg"
  private val two = "9a8b7c6d-5e4f-4a3b-9c2d-1e0f9a8b7c6d.jpg"

  private fun zip(vararg entries: Pair<String, ByteArray>): ByteArray =
      ByteArrayOutputStream()
          .also { out ->
            ZipOutputStream(out).use { zip ->
              for ((name, bytes) in entries) {
                zip.putNextEntry(ZipEntry(name))
                zip.write(bytes)
                zip.closeEntry()
              }
            }
          }
          .toByteArray()

  private fun read(bytes: ByteArray, folder: File): String? = PhotoPack.read(ByteArrayInputStream(bytes), folder)

  @Test
  fun `reads back the JSON and every picture it wrote`() {
    val here = temporary.newFolder("here")
    val big = ByteArray(200_000) { (it * 31).toByte() }
    val files = listOf(File(here, one).apply { writeBytes(big) }, File(here, two).apply { writeBytes(byteArrayOf(1, 2)) })
    val json = "{\"title\":\"Дождь ☂\"}"
    val out = ByteArrayOutputStream()
    // The last one's file is gone: the rest is still a backup.
    PhotoPack.write(out, json, files + File(here, "gone.jpg"))
    val there = File(temporary.root, "there")
    assertEquals(json, read(out.toByteArray(), there))
    assertArrayEquals(big, File(there, one).readBytes())
    assertEquals(setOf(one, two), there.list()?.toSet())
  }

  @Test
  fun `no name in the file is a way out of the folder`() {
    val there = File(temporary.root, "there")
    val bytes =
        zip(
            "photos/../../escaped.jpg" to byteArrayOf(1),
            "photos/sub/$one" to byteArrayOf(1),
            "/etc/$one" to byteArrayOf(1),
            "photos/notes.txt" to byteArrayOf(1),
            PhotoPack.JSON to "{}".toByteArray(),
            "photos/$two" to byteArrayOf(2),
        )
    assertEquals("{}", read(bytes, there))
    assertEquals(listOf(two), there.list()?.toList())
    assertFalse(File(temporary.root.parentFile, "escaped.jpg").exists())
  }

  @Test
  fun `another file is not one, and a ZIP of something else has no JSON to read`() {
    val there = File(temporary.root, "there")
    assertNull(read("{\"key\":1}".toByteArray(), there))
    assertNull(read("ZEROBAK".toByteArray(), there))
    assertNull(read(ByteArray(0), there))
    assertEquals("", read(zip("holiday.txt" to byteArrayOf(1)), there))
    assertFalse(there.exists())
  }

  @Test
  fun `only what the app names itself is a picture's name`() {
    assertTrue(PhotoFiles.isName(one))
    assertTrue(PhotoFiles.isName(PhotoFiles.newName()))
    for (name in listOf("", "x.jpg", "../$one", "$one.part", one.uppercase(), one.removeSuffix(".jpg"), "$one\n")) {
      assertFalse(name, PhotoFiles.isName(name))
    }
  }

  @Test
  fun `clears away what no entry has, once it is old enough`() {
    val files = listOf(one to 0L, two to 0L, "$two.part" to 0L, "new.jpg" to 950L)
    assertEquals(listOf(two, "$two.part"), PhotoFiles.toSweep(files, setOf(one), 1000, 100))
    assertEquals(files.map { it.first }, PhotoFiles.toSweep(files, emptySet(), 1000, 0))
  }

  @Test
  fun `a picture is made to fit with its shape kept, and never larger`() {
    assertEquals(1600 to 1200, PhotoIntake.fitted(4000, 3000))
    assertEquals(900 to 1600, PhotoIntake.fitted(2160, 3840))
    assertEquals(640 to 480, PhotoIntake.fitted(640, 480))
    assertEquals(1600 to 1, PhotoIntake.fitted(100_000, 2))
  }
}
