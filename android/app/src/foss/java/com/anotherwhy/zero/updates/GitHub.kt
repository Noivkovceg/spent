package com.anotherwhy.zero.updates

import java.io.File
import java.io.FileOutputStream
import java.io.IOException
import java.net.HttpURLConnection
import java.net.URL

/** Why there is no answer, by the word the app has a sentence for (src/data/updates.ts). */
internal class Trouble(val code: String, cause: Throwable? = null) : Exception(code, cause)

/**
 * Where Spent is published, and the only class in the app that uses the internet. It asks two things: which
 * version is the newest, and for that version's file. It sends no name, no number of its own version and
 * nothing of the user's; GitHub learns the internet address that asks, as every website does.
 *
 * The newest version is read from where the page "releases/latest" leads to, not from GitHub's API: that
 * answers an address sixty times an hour, and behind a VPN many share one.
 */
internal class GitHub(
    private val connect: (URL) -> HttpURLConnection = { it.openConnection() as HttpURLConnection },
) {
  /** The number of the newest version, or nothing while there is none. */
  fun latest(): String =
      online {
        val connection = ask(URL("$RELEASES/latest"))
        try {
          val leadsTo = if (connection.responseCode in REDIRECTS) connection.getHeaderField("Location").orEmpty() else null
          when {
            leadsTo == null -> throw Trouble(ANSWER)
            leadsTo == RELEASES -> ""
            else -> TAG.matchEntire(leadsTo)?.groupValues?.get(1) ?: throw Trouble(ANSWER)
          }
        } finally {
          connection.disconnect()
        }
      }

  /**
   * The file of [version] into [part], going on from what is already in it. [onShare] hears how much of it
   * there is, 0 to 1; [stopped] ends it, and what came so far stays for the next time.
   */
  fun download(version: String, part: File, onShare: (Double) -> Unit, stopped: () -> Boolean) {
    if (!NUMBER.matches(version)) throw Trouble(ANSWER)
    online {
      var url = URL("$RELEASES/download/v$version/Spent-$version.apk")
      repeat(MOST_HOPS) {
        val from = part.length()
        val connection = ask(url, from)
        try {
          val code = connection.responseCode
          when {
            code in REDIRECTS -> {
              url = URL(url, connection.getHeaderField("Location").orEmpty())
              if (!isTheirs(url)) throw Trouble(ANSWER)
            }
            // What is there is more than the file has: from the beginning.
            code == RANGE_REFUSED && from > 0 -> part.delete()
            code == HttpURLConnection.HTTP_OK || code == HttpURLConnection.HTTP_PARTIAL -> {
              save(connection, part, if (code == HttpURLConnection.HTTP_PARTIAL) from else 0, onShare, stopped)
              return@online
            }
            else -> throw Trouble(ANSWER)
          }
        } finally {
          connection.disconnect()
        }
      }
      throw Trouble(ANSWER)
    }
  }

  private fun save(
      connection: HttpURLConnection,
      part: File,
      from: Long,
      onShare: (Double) -> Unit,
      stopped: () -> Boolean,
  ) {
    val rest = connection.contentLengthLong
    val whole = from + rest
    if (rest < 0 || whole > MOST_BYTES) throw Trouble(ANSWER)
    if ((part.parentFile?.usableSpace ?: 0) < rest + SPARE_BYTES) throw Trouble(SPACE)
    var done = from
    connection.inputStream.use { input ->
      FileOutputStream(part, from > 0).use { output ->
        val buffer = ByteArray(BUFFER)
        while (done < whole) {
          if (stopped()) throw Trouble(STOPPED)
          val read = input.read(buffer)
          // It broke off: what came stays, and the next time goes on from there.
          if (read < 0) throw Trouble(OFFLINE)
          output.write(buffer, 0, read)
          done += read
          onShare(done.toDouble() / whole)
        }
      }
    }
  }

  private fun ask(url: URL, from: Long = 0): HttpURLConnection =
      connect(url).apply {
        instanceFollowRedirects = false // each step is looked at first
        connectTimeout = PATIENCE_MS
        readTimeout = PATIENCE_MS
        useCaches = false
        // Android's own would name the phone's model and its version.
        setRequestProperty("User-Agent", "Spent")
        setRequestProperty("Accept-Encoding", "identity")
        if (from > 0) setRequestProperty("Range", "bytes=$from-")
      }

  /** GitHub keeps the files at a second address of its own. */
  private fun isTheirs(url: URL): Boolean =
      url.protocol == "https" && (url.host == "github.com" || url.host.endsWith(".githubusercontent.com"))

  private fun <T> online(block: () -> T): T =
      try {
        block()
      } catch (e: IOException) {
        throw Trouble(OFFLINE, e)
      }

  companion object {
    const val OFFLINE = "offline"
    const val ANSWER = "answer"
    const val SPACE = "space"
    const val STOPPED = "stopped"
    private const val RELEASES = "https://github.com/Noivkovceg/spent/releases"
    private val NUMBER = Regex("""\d{1,4}\.\d{1,4}\.\d{1,4}""")
    private val TAG = Regex("""${Regex.escape("$RELEASES/tag/v")}(${NUMBER.pattern})""")
    private val REDIRECTS = 300..399
    private const val RANGE_REFUSED = 416
    private const val MOST_HOPS = 6
    private const val MOST_BYTES = 300L * 1024 * 1024
    private const val SPARE_BYTES = 20L * 1024 * 1024
    private const val BUFFER = 64 * 1024
    private const val PATIENCE_MS = 30_000
  }
}
