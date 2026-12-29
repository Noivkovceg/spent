package com.anotherwhy.zero.updates

import java.io.ByteArrayInputStream
import java.io.File
import java.io.IOException
import java.io.InputStream
import java.net.HttpURLConnection
import java.net.URL
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Assert.fail
import org.junit.Before
import org.junit.Rule
import org.junit.Test
import org.junit.rules.TemporaryFolder

/** The one class that uses the internet: what it asks, whom, and what it makes of every answer. GitHub is played by the test. */
class GitHubTest {
  @get:Rule val folder = TemporaryFolder()
  private lateinit var part: File

  /** One answer; [cutAfter] ends its body early, as a lost connection does. */
  private class Answer(
      val code: Int,
      val location: String? = null,
      val body: ByteArray = ByteArray(0),
      val length: Long = body.size.toLong(),
      val cutAfter: Int? = null,
  )

  private val asked = mutableListOf<Asked>()
  private val answers = ArrayDeque<Answer>()

  private inner class Asked(url: URL) : HttpURLConnection(url) {
    val headers = mutableMapOf<String, String>()
    var closed = false
    private val answer = answers.removeFirstOrNull() ?: throw IOException("no route")

    override fun setRequestProperty(key: String, value: String) {
      headers[key] = value
    }

    override fun getResponseCode() = answer.code

    override fun getHeaderField(name: String) = if (name == "Location") answer.location else null

    override fun getContentLengthLong() = answer.length

    override fun getInputStream(): InputStream = ByteArrayInputStream(answer.body.copyOf(answer.cutAfter ?: answer.body.size))

    override fun connect() = Unit

    override fun disconnect() {
      closed = true
    }

    override fun usingProxy() = false
  }

  private val gitHub = GitHub { url -> Asked(url).also(asked::add) }

  private fun answer(vararg next: Answer) = answers.addAll(next)

  private fun trouble(block: () -> Unit): String {
    try {
      block()
    } catch (e: Trouble) {
      return e.code
    }
    fail("no trouble")
    return ""
  }

  private fun download(onShare: (Double) -> Unit = {}, stopped: () -> Boolean = { false }) =
      gitHub.download("3.2.0", part, onShare, stopped)

  @Before
  fun begin() {
    part = File(folder.root, "Spent-3.2.0.apk.part")
  }

  private val releases = "https://github.com/Noivkovceg/spent/releases"
  private val stored = "https://release-assets.githubusercontent.com/a?key=1"
  private val file = ByteArray(200_000) { (it % 251).toByte() }

  @Test
  fun `the newest version is where the page leads to, and nothing is said about who asks`() {
    answer(Answer(302, "$releases/tag/v3.12.0"))
    assertEquals("3.12.0", gitHub.latest())
    val question = asked.single()
    assertEquals("$releases/latest", question.url.toString())
    assertEquals(mapOf("User-Agent" to "Spent", "Accept-Encoding" to "identity"), question.headers)
    assertEquals(false, question.instanceFollowRedirects)
    assertTrue(question.closed)
  }

  @Test
  fun `nothing published yet is no version, and anything else is an answer it does not know`() {
    answer(Answer(302, releases))
    assertEquals("", gitHub.latest())
    for (odd in
        listOf(
            Answer(200),
            Answer(404),
            Answer(500),
            Answer(302),
            Answer(302, "$releases/tag/v3.2"),
            Answer(302, "$releases/tag/v3.2.0-beta"),
            Answer(302, "https://example.com/tag/v9.9.9"),
            Answer(302, "$releases/tag/v9.9.9/../../../../other"),
        )) {
      answer(odd)
      assertEquals("answer", trouble { gitHub.latest() })
    }
  }

  @Test
  fun `no internet is said as that`() {
    assertEquals("offline", trouble { gitHub.latest() })
    assertEquals("offline", trouble { download() })
  }

  @Test
  fun `the file comes by way of GitHub's own store, and says how far it is`() {
    answer(Answer(302, stored), Answer(200, body = file))
    val shares = mutableListOf<Double>()
    download(onShare = shares::add)
    assertEquals(listOf("$releases/download/v3.2.0/Spent-3.2.0.apk", stored), asked.map { it.url.toString() })
    assertTrue(part.readBytes().contentEquals(file))
    assertEquals(shares.sorted(), shares)
    assertEquals(1.0, shares.last(), 0.0)
    assertTrue(asked.all { it.closed })
  }

  @Test
  fun `a lost connection keeps what came, and the next time goes on from there`() {
    answer(Answer(200, body = file, cutAfter = 70_000))
    assertEquals("offline", trouble { download() })
    assertEquals(70_000L, part.length())
    answer(Answer(302, stored), Answer(206, body = file.copyOfRange(70_000, file.size)))
    val shares = mutableListOf<Double>()
    download(onShare = shares::add)
    assertEquals("bytes=70000-", asked.last().headers["Range"])
    assertTrue(shares.first() > 0.35)
    assertTrue(part.readBytes().contentEquals(file))
  }

  @Test
  fun `a server that sends it whole again starts it anew, and so does one that has no more to give`() {
    part.writeBytes(ByteArray(70_000))
    answer(Answer(200, body = file))
    download()
    assertTrue(part.readBytes().contentEquals(file))
    part.writeBytes(ByteArray(file.size + 5))
    answer(Answer(416), Answer(200, body = file))
    download()
    assertTrue(part.readBytes().contentEquals(file))
  }

  @Test
  fun `the user can stop it, and what came stays`() {
    answer(Answer(200, body = file))
    var pieces = 0
    assertEquals("stopped", trouble { download(onShare = { pieces++ }, stopped = { pieces > 0 }) })
    assertTrue(part.length() in 1 until file.size)
  }

  @Test
  fun `it is led nowhere but to GitHub, never in circles, and takes no odd size`() {
    for (elsewhere in
        listOf("http://github.com/a", "https://example.com/a", "https://githubusercontent.com.example.com/a", "https://notgithub.com/")) {
      answer(Answer(302, elsewhere))
      assertEquals("answer", trouble { download() })
    }
    answer(*Array(20) { Answer(302, stored) })
    assertEquals("answer", trouble { download() })
    answers.clear()
    for (odd in listOf(Answer(200, length = -1), Answer(200, length = 1L shl 40), Answer(404), Answer(503))) {
      answer(odd)
      assertEquals("answer", trouble { download() })
    }
    assertEquals(0L, part.length())
  }

  @Test
  fun `only a version's number becomes part of an address`() {
    for (odd in listOf("", "latest", "3.2.0/../../x", "3.2")) {
      assertEquals("answer", trouble { gitHub.download(odd, part, {}) { false } })
    }
    assertEquals(0, asked.size)
  }
}
