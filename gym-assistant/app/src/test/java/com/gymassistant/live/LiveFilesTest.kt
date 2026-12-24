package com.gymassistant.live

import org.junit.After
import org.junit.Assert.assertArrayEquals
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Assert.fail
import org.junit.Before
import org.junit.Rule
import org.junit.Test
import org.junit.rules.TemporaryFolder
import java.io.File
import java.net.InetAddress
import java.net.ServerSocket
import java.net.Socket
import kotlin.concurrent.thread
import kotlin.random.Random

/** Against a real server on this computer. */
class LiveFilesTest {
    @get:Rule val folder = TemporaryFolder()
    private val one = Random(1).nextBytes(900_000)
    private val two = Random(2).nextBytes(300_000)
    private lateinit var server: ServerSocket
    private val asked = mutableListOf<String>()
    /** Breaks the connection after so many bytes, as often as this says. */
    private var breaks = 0
    private var ignoreRange = false

    @Before fun start() {
        server = ServerSocket(0, 50, InetAddress.getByName("127.0.0.1"))
        thread(isDaemon = true) {
            while (!server.isClosed) { val s = try { server.accept() } catch (_: java.io.IOException) { break }; thread(isDaemon = true) { s.use(::serve) } }
        }
    }
    @After fun stop() = server.close()

    private fun serve(s: Socket) = try {
        val lines = s.getInputStream().bufferedReader().let { r -> generateSequence { r.readLine()?.takeIf(String::isNotEmpty) }.toList() }
        val path = lines[0].split(' ')[1]
        val range = lines.firstOrNull { it.startsWith("Range:", ignoreCase = true) }?.substringAfter(": ")
        synchronized(asked) { asked += "$path $range" }
        val all = if (path == "/one") one else two
        val from = if (ignoreRange) 0 else range?.removePrefix("bytes=")?.removeSuffix("-")?.toInt() ?: 0
        val end = if (breaks > 0) { breaks--; minOf(from + 200_000, all.size) } else all.size
        val head = (if (from > 0) "HTTP/1.1 206 Partial Content\r\nContent-Range: bytes $from-${all.size - 1}/${all.size}\r\n" else "HTTP/1.1 200 OK\r\n") +
            "Content-Length: ${all.size - from}\r\nConnection: close\r\n\r\n"
        s.getOutputStream().run { write(head.toByteArray()); write(all, from, end - from); flush() }
    } catch (_: java.io.IOException) { /* the other side has had enough */ }

    private fun files(sha: String? = null): LiveFiles {
        val at = "http://127.0.0.1:${server.localPort}"
        fun sum(b: ByteArray) = LiveFiles.sha256(File.createTempFile("sum", null, folder.root).apply { writeBytes(b) })
        return LiveFiles(File(folder.root, "live"), listOf(LiveFiles.Part("a", "$at/one", one.size.toLong(), sha ?: sum(one)), LiveFiles.Part("b", "$at/two", two.size.toLong(), sum(two))))
    }

    @Test fun `fetches, checks and deletes`() {
        val f = files()
        var last = 0L
        assertFalse(f.ready)
        f.fetch({ true }, {}, { assertTrue(it >= last); last = it })
        assertTrue(f.ready)
        assertEquals(1_200_000L, last)
        assertArrayEquals(one, f.model.readBytes())
        assertArrayEquals(two, f.ears.readBytes())
        f.delete()
        assertFalse(f.ready)
        assertEquals(0L, f.have())
    }

    @Test fun `goes on where it was paused`() {
        val f = files()
        var go = true
        f.fetch({ go }, {}, { if (it > 300_000) go = false })
        val have = f.have()
        assertTrue(have in 300_001..899_999)
        assertFalse(f.ready)
        f.fetch({ true }, {}, {})
        assertTrue(f.ready)
        assertTrue("/one bytes=$have-" in asked)
        assertArrayEquals(one, f.model.readBytes())
    }

    @Test fun `goes on after a lost connection`() {
        breaks = 2
        val f = files()
        f.fetch({ true }, {}, {})
        assertArrayEquals(one, f.model.readBytes())
    }

    @Test fun `starts again when the server cannot go on in the middle`() {
        val f = files()
        var go = true
        f.fetch({ go }, {}, { if (it > 300_000) go = false })
        ignoreRange = true
        f.fetch({ true }, {}, {})
        assertArrayEquals(one, f.model.readBytes())
    }

    @Test fun `keeps nothing that is not what was published`() {
        val f = files(sha = "0".repeat(64))
        try { f.fetch({ true }, {}, {}); fail() } catch (e: LiveFiles.Failed) { assertEquals(LiveFiles.Trouble.WRONG, e.trouble) }
        assertFalse(f.ready)
        assertEquals(0L, f.have())
    }

    @Test fun `says what the page needs to know`() {
        assertEquals(
            """{"type":"live_files","state":"paused","have":5,"size":10,"missing":0,"trouble":"network","metered":true}""",
            LiveDownload.stateJson("live_files", true, false, "", 5, 10, 0, LiveFiles.Trouble.NETWORK, true),
        )
    }
}
