package com.anotherwhy.zero.photos

import android.content.Context
import java.io.File
import java.util.UUID

/**
 * Where the diary's pictures are (Spent): one JPEG each in the app's own files, which no other app reads
 * and which go with the app. Every name is this object's own, `<uuid>.jpg`; anything else is refused, so
 * neither JS nor a file being restored can name a place outside the folder.
 */
object PhotoFiles {
  private val NAME = Regex("^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}\\.jpg$")

  fun isName(name: String): Boolean = NAME.matches(name)

  fun newName(): String = "${UUID.randomUUID()}.jpg"

  /** The folder src/data/photos.ts builds its addresses from. */
  fun folder(context: Context): File = File(context.filesDir, "diary").apply { mkdirs() }

  /** The pictures of a file being restored, until the user has said yes to it. */
  fun waiting(context: Context): File = File(context.filesDir, "diary-in")

  fun file(context: Context, name: String): File {
    require(isName(name)) { "not a picture's name" }
    return File(folder(context), name)
  }

  /** Which files to delete: pictures no entry has, and leftovers of a write cut short, both older than `ageMs`. */
  fun toSweep(files: List<Pair<String, Long>>, kept: Set<String>, now: Long, ageMs: Long): List<String> =
      files.filter { (name, changedAt) -> name !in kept && now - changedAt >= ageMs }.map { it.first }
}
