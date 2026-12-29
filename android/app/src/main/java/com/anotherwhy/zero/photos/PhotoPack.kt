package com.anotherwhy.zero.photos

import java.io.BufferedInputStream
import java.io.ByteArrayOutputStream
import java.io.File
import java.io.FileInputStream
import java.io.IOException
import java.io.InputStream
import java.io.OutputStream
import java.util.zip.Deflater
import java.util.zip.ZipEntry
import java.util.zip.ZipInputStream
import java.util.zip.ZipOutputStream

/**
 * A backup with pictures (Spent): an ordinary ZIP with the backup's JSON as `spent.json` and each picture
 * under `photos/`, so that anybody can open it on a computer. Pure streams: no Android API, and never more
 * than one picture's piece in memory.
 */
object PhotoPack {
  const val JSON = "spent.json"
  const val PHOTOS = "photos/"
  /** More than any diary makes: a file made to fill the phone stops here. */
  private const val MAX_JSON = 64L * 1024 * 1024
  private const val MAX_PHOTO = 32L * 1024 * 1024
  private const val MAX_PHOTOS = 50_000

  /** A picture whose file is gone is left out: the rest of the backup is still worth having. */
  fun write(out: OutputStream, json: String, photos: List<File>) {
    ZipOutputStream(out.buffered()).use { zip ->
      zip.putNextEntry(ZipEntry(JSON))
      zip.write(json.toByteArray(Charsets.UTF_8))
      zip.closeEntry()
      // A JPEG does not get any smaller.
      zip.setLevel(Deflater.NO_COMPRESSION)
      for (photo in photos) {
        if (!photo.isFile) {
          continue
        }
        zip.putNextEntry(ZipEntry(PHOTOS + photo.name))
        FileInputStream(photo).use { it.copyTo(zip) }
        zip.closeEntry()
      }
    }
  }

  /** Copies no more than `max` bytes; a longer one is refused. */
  private fun copy(from: InputStream, to: OutputStream, max: Long) {
    val buffer = ByteArray(64 * 1024)
    var size = 0L
    while (true) {
      val read = from.read(buffer)
      if (read < 0) {
        return
      }
      size += read
      if (size > max) {
        throw IOException("larger than anything a backup holds")
      }
      to.write(buffer, 0, read)
    }
  }

  /** The JSON of such a file, its pictures written into `folder`; null when it is another kind of file. */
  fun read(input: InputStream, folder: File): String? {
    val file = BufferedInputStream(input)
    file.mark(4)
    val head = ByteArray(4)
    var got = 0
    while (got < head.size) {
      val read = file.read(head, got, head.size - got)
      if (read < 0) {
        break
      }
      got += read
    }
    file.reset()
    if (!head.contentEquals(byteArrayOf(0x50, 0x4b, 3, 4))) {
      return null
    }
    var json: String? = null
    var photos = 0
    val zip = ZipInputStream(file)
    while (true) {
      val entry = zip.nextEntry ?: break
      val name = entry.name.removePrefix(PHOTOS)
      if (entry.name == JSON) {
        json = ByteArrayOutputStream().also { copy(zip, it, MAX_JSON) }.toString("UTF-8")
      } else if (entry.name.startsWith(PHOTOS) && PhotoFiles.isName(name)) {
        // The name is one of ours, so it is a file of this folder and no other place.
        if (++photos > MAX_PHOTOS) {
          throw IOException("more pictures than a backup holds")
        }
        folder.mkdirs()
        File(folder, name).outputStream().use { copy(zip, it, MAX_PHOTO) }
      }
    }
    // A ZIP of something else: refused as any other wrong file is, by what it says.
    return json ?: ""
  }
}
