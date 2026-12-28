package com.anotherwhy.zero.backup

import java.util.Base64
import org.json.JSONArray
import org.json.JSONObject
import org.junit.Assert.assertArrayEquals
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.fail
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config

/**
 * The encrypted backup format, Android side (3.0, plan P10), against the
 * vectors Node's crypto wrote (contracts/backup-format.json; the iOS side
 * reads the same file): every case opens, every reject is refused with the
 * same answer, and a file this side writes carries the reference header and
 * opens again.
 */
@RunWith(RobolectricTestRunner::class)
@Config(sdk = [34])
class BackupFormatTest {
  private val contract: JSONObject by lazy {
    val stream = checkNotNull(javaClass.classLoader?.getResourceAsStream("backup-format.json")) {
      "backup-format.json missing from contracts/ (android/app/build.gradle test resources)"
    }
    JSONObject(stream.bufferedReader(Charsets.UTF_8).use { it.readText() })
  }

  private fun objects(name: String): List<JSONObject> {
    val array: JSONArray = contract.getJSONArray(name)
    return (0 until array.length()).map(array::getJSONObject)
  }

  private fun hex(value: String): ByteArray = ByteArray(value.length / 2) { value.substring(it * 2, it * 2 + 2).toInt(16).toByte() }

  private fun bytes(base64: String): ByteArray = Base64.getDecoder().decode(base64)

  @Test
  fun `derives the reference key for every case, NFC and 600,000 iterations included`() {
    for (case in objects("cases")) {
      val key = BackupFormat.deriveKey(case.getString("openWith"), hex(case.getString("saltHex")), case.getInt("iterations"))
      assertArrayEquals(case.getString("name"), hex(case.getString("keyHex")), key)
    }
  }

  @Test
  fun `opens every file the reference wrote`() {
    for (case in objects("cases")) {
      val text = BackupFormat.open(bytes(case.getString("fileBase64")), case.getString("openWith")).toString(Charsets.UTF_8)
      assertEquals(case.getString("name"), case.getString("plaintext"), text)
    }
  }

  @Test
  fun `refuses every reject with the reference's answer`() {
    for (reject in objects("rejects")) {
      try {
        BackupFormat.open(bytes(reject.getString("fileBase64")), reject.getString("passphrase"))
        fail("${reject.getString("name")} opened")
      } catch (e: BackupFormatException) {
        assertEquals(reject.getString("name"), reject.getString("error"), e.code)
      }
    }
  }

  @Test
  fun `writes the reference header, and what it writes opens again`() {
    for (case in objects("cases")) {
      val salt = hex(case.getString("saltHex"))
      val file =
          BackupFormat.seal(
              case.getString("plaintext").toByteArray(Charsets.UTF_8),
              hex(case.getString("keyHex")),
              salt,
              case.getInt("iterations"),
              case.getLong("writtenAtMs"),
              hex(case.getString("nonceHex")),
          )
      assertArrayEquals(case.getString("name"), hex(case.getString("headerHex")), file.copyOfRange(0, BackupFormat.HEADER_BYTES))
      assertEquals(case.getString("plaintext"), BackupFormat.open(file, case.getString("passphrase")).toString(Charsets.UTF_8))
      assertEquals(case.getLong("writtenAtMs"), BackupFormat.writtenAtMs(file))
    }
  }

  @Test
  fun `each file gets its own nonce and salt`() {
    val key = ByteArray(BackupFormat.KEY_BYTES)
    val salt = BackupFormat.randomSalt()
    val a = BackupFormat.seal("{}".toByteArray(), key, salt, 1_000, 0)
    val b = BackupFormat.seal("{}".toByteArray(), key, salt, 1_000, 0)
    assertEquals(false, a.copyOfRange(38, 50).contentEquals(b.copyOfRange(38, 50)))
    assertEquals(false, BackupFormat.randomSalt().contentEquals(BackupFormat.randomSalt()))
    assertNull(BackupFormat.writtenAtMs("{}".toByteArray()))
  }
}

/**
 * Which files the folder keeps after a write (docs/BACKUP_FORMAT.md, "Files in the folder").
 * F15 (owner ruling A5, 2026-12-08): every name carries this install's tag, and a write prunes,
 * replaces and tidies only its own; another install's backups, untagged files and the zero app's
 * (`zero-backup-…`, which Spent opens too) stay.
 */
class BackupFilesTest {
  private val tag = "a1b2"

  @Test
  fun `keeps the newest days of this install, removes its partial files, never touches anything else`() {
    val names =
        listOf(
            "spent-backup-2026-11-09-a1b2.zbak",
            "spent-backup-2026-11-11-a1b2.zbak",
            "spent-backup-2026-11-10-a1b2.zbak",
            "spent-backup-2026-11-08-a1b2.partial",
            "spent-backup-2026-11-07-a1b2 (1).partial",
            "spent-backup-2026-11-06-a1b2.replaced",
            "spent-backup-2026-11-11-a1b2 (1).zbak",
            "holiday.jpg",
            "spent_v7_20261101.json",
            "zero_v6_20261101.json",
        )
    assertEquals(
        listOf(
            "spent-backup-2026-11-09-a1b2.zbak",
            "spent-backup-2026-11-08-a1b2.partial",
            "spent-backup-2026-11-07-a1b2 (1).partial",
            "spent-backup-2026-11-06-a1b2.replaced",
        ),
        BackupFiles.toDelete(names, 2, tag))
    assertEquals(3, BackupFiles.toDelete(names, 14, tag).size)
    // Never everything: at least the newest stays, whatever `keep` says.
    assertEquals(2, BackupFiles.toDelete(names, 0, tag).count(BackupFiles::isBackup))
  }

  @Test
  fun `toDelete never lists a backup written by another install`() {
    val names =
        listOf(
            "spent-backup-2026-11-01-c3d4.zbak",
            "spent-backup-2026-11-02-c3d4.zbak",
            "spent-backup-2026-11-03-c3d4.partial",
            "spent-backup-2026-11-04-c3d4.replaced",
            "spent-backup-2026-11-11-a1b2.zbak",
        )
    assertEquals(emptyList<String>(), BackupFiles.toDelete(names, 1, tag))
  }

  @Test
  fun `untagged files are never deleted and do not count against the days kept`() {
    val names =
        listOf(
            "spent-backup-2026-11-01.zbak",
            "spent-backup-2026-11-02.zbak",
            "spent-backup-2026-11-03.partial",
            "spent-backup-2026-11-04.replaced",
            "spent-backup-2026-11-10-a1b2.zbak",
            "spent-backup-2026-11-11-a1b2.zbak",
        )
    assertEquals(emptyList<String>(), BackupFiles.toDelete(names, 2, tag))
    assertEquals(listOf("spent-backup-2026-11-10-a1b2.zbak"), BackupFiles.toDelete(names, 1, tag))
  }

  /** The zero app can keep its backups in the same folder: only it may delete them. */
  @Test
  fun `toDelete never lists a zero file, not even one with this install's tag`() {
    val zeros =
        listOf(
            "zero-backup-2026-11-01.zbak",
            "zero-backup-2026-11-02-a1b2.zbak",
            "zero-backup-2026-11-03-c3d4.zbak",
            "zero-backup-2026-11-04-a1b2.partial",
            "zero-backup-2026-11-05-a1b2 (1).partial",
            "zero-backup-2026-11-06-a1b2.replaced",
            "zero-backup-2026-11-12-a1b2.zbak",
        )
    val own = listOf("spent-backup-2026-11-10-a1b2.zbak", "spent-backup-2026-11-11-a1b2.zbak")
    for (keep in 0..14) {
      assertEquals("keep $keep, zero's files alone", emptyList<String>(), BackupFiles.toDelete(zeros, keep, tag))
    }
    // Nor do they count against the days kept: Spent's two are its two newest, whatever zero has.
    assertEquals(emptyList<String>(), BackupFiles.toDelete(zeros + own, 2, tag))
    assertEquals(listOf("spent-backup-2026-11-10-a1b2.zbak"), BackupFiles.toDelete(zeros + own, 1, tag))
  }

  /** BackupFolder.write replaces and tidies a day's files by these three names. */
  @Test
  fun `the names a write replaces are never a zero file's`() {
    val day = "2026-11-11"
    val names = listOf(BackupFiles.fileName(day, tag), BackupFiles.partialName(day, tag), BackupFiles.replacedName(day, tag))
    for (name in names) {
      assertEquals(name, true, name.startsWith("spent-backup-"))
    }
  }

  @Test
  fun `names a day's file and its partial with the install's tag`() {
    assertEquals("spent-backup-2026-11-11-a1b2.zbak", BackupFiles.fileName("2026-11-11", tag))
    assertEquals("spent-backup-2026-11-11-a1b2.partial", BackupFiles.partialName("2026-11-11", tag))
    assertEquals("spent-backup-2026-11-11-a1b2.replaced", BackupFiles.replacedName("2026-11-11", tag))
    for ((day, badTag) in listOf("../../x" to tag, "2026-11-11" to "../x", "2026-11-11" to "")) {
      try {
        BackupFiles.fileName(day, badTag)
        fail("a path was accepted as a day or a tag: $day $badTag")
      } catch (e: IllegalArgumentException) {
        // refused
      }
    }
  }

  @Test
  fun `counts every backup in the folder, Spent's and zero's, whoever wrote it`() {
    for (app in listOf("spent", "zero")) {
      for (rest in listOf("2026-11-11.zbak", "2026-11-11-a1b2.zbak", "2026-11-11-c3d4.zbak")) {
        val name = "$app-backup-$rest"
        assertEquals(name, true, BackupFiles.isBackup(name))
      }
      for (rest in listOf("2026-11-11-a1b2.partial", "2026-11-11-a1b2.replaced", "2026-11-11-a1b2 (1).zbak")) {
        val name = "$app-backup-$rest"
        assertEquals(name, false, BackupFiles.isBackup(name))
      }
    }
    for (name in listOf("holiday.jpg", "other-backup-2026-11-11-a1b2.zbak", "my spent-backup-2026-11-11-a1b2.zbak")) {
      assertEquals(name, false, BackupFiles.isBackup(name))
    }
  }

  @Test
  fun `a new tag is four lowercase hex characters, and tags differ`() {
    val tags = (1..20).map { BackupFiles.newTag() }
    for (t in tags) {
      assertEquals(t, true, BackupFiles.isTag(t))
    }
    assertEquals(true, tags.toSet().size > 1)
  }

  @Test
  fun `keeps a stored tag, and stores a new one only when there is none`() {
    assertEquals(tag, BackupFiles.installTag(tag) { fail("a kept tag was replaced"); false })
    var stored: String? = null
    val made = BackupFiles.installTag(null) { stored = it; true }
    assertEquals(stored, made)
  }

  @Test
  fun `a new tag that cannot be stored fails the write instead of being used and forgotten`() {
    try {
      BackupFiles.installTag(null) { false }
      fail("an unsaved tag was used")
    } catch (e: java.io.IOException) {
      // the write fails, and the JS side logs it
    }
  }
}
