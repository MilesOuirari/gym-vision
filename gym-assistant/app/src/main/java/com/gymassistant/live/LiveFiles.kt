package com.gymassistant.live

import java.io.File
import java.io.IOException
import java.io.RandomAccessFile
import java.net.HttpURLConnection
import java.net.URL
import java.security.MessageDigest

/** The files of the live voice: fetched on request, checked, and deleted on request. */
class LiveFiles(private val folder: File, private val parts: List<Part> = PARTS) {

    data class Part(val name: String, val url: String, val size: Long, val sha256: String)

    enum class Trouble { NETWORK, SPACE, WRONG }
    class Failed(val trouble: Trouble, cause: Throwable? = null) : IOException(trouble.name, cause)

    val size: Long = parts.sumOf { it.size }
    val model get() = File(folder, parts[0].name)
    val ears get() = File(folder, parts[1].name)

    /** Only a file whose checksum was right gets its final name. */
    val ready: Boolean get() = parts.all { File(folder, it.name).length() == it.size }

    fun have(): Long = parts.sumOf { p -> File(folder, p.name).takeIf { it.exists() }?.length() ?: half(p).length() }.coerceAtMost(size)

    /** Room that is still missing, 0 when there is enough. Some is left for the phone itself. */
    fun missingSpace(): Long = (size - have() + SPARE - (folder.apply { mkdirs() }).usableSpace).coerceAtLeast(0)

    fun delete() { parts.forEach { File(folder, it.name).delete(); half(it).delete() } }

    /** Fetches what is missing and goes on where it stopped before. Blocks. Ends early when [go] is false. */
    fun fetch(go: () -> Boolean, checking: () -> Unit, progress: (Long) -> Unit) {
        folder.mkdirs()
        if (missingSpace() > 0) throw Failed(Trouble.SPACE)
        for (part in parts) {
            val whole = File(folder, part.name)
            if (whole.length() == part.size) continue
            val half = half(part)
            if (half.length() > part.size) half.delete()
            var tries = 0
            while (half.length() < part.size) {
                if (!go()) return
                val before = half.length()
                try {
                    get(part, half, go) { progress(have()) }
                } catch (e: Failed) {
                    throw e
                } catch (e: IOException) {
                    if (!go()) return
                    if (folder.usableSpace < NEARLY_FULL) throw Failed(Trouble.SPACE, e)
                    if (half.length() > before) tries = 0
                    if (++tries >= TRIES) throw Failed(Trouble.NETWORK, e)
                    if (go()) Thread.sleep(1000L * tries)
                }
            }
            checking()
            if (sha256(half) != part.sha256) { half.delete(); throw Failed(Trouble.WRONG) }
            if (!half.renameTo(whole)) throw Failed(Trouble.SPACE)
        }
    }

    private fun get(part: Part, to: File, go: () -> Boolean, progress: () -> Unit) {
        val from = to.length()
        val c = URL(part.url).openConnection() as HttpURLConnection
        c.connectTimeout = 20_000
        c.readTimeout = 30_000
        c.setRequestProperty("Accept-Encoding", "identity")
        if (from > 0) c.setRequestProperty("Range", "bytes=$from-")
        try {
            val code = c.responseCode
            if (code != HttpURLConnection.HTTP_OK && code != HttpURLConnection.HTTP_PARTIAL) throw IOException("The server answered $code")
            RandomAccessFile(to, "rw").use { out ->
                // A server that ignores the range starts from the beginning.
                if (code == HttpURLConnection.HTTP_PARTIAL) {
                    if (c.getHeaderField("Content-Range")?.startsWith("bytes $from-") != true) throw IOException("The server sent another part")
                    out.seek(from)
                } else out.setLength(0)
                c.inputStream.use { input ->
                    val buffer = ByteArray(1 shl 16)
                    while (go()) {
                        val n = input.read(buffer)
                        if (n < 0) break
                        if (out.filePointer + n > part.size) throw Failed(Trouble.WRONG)
                        out.write(buffer, 0, n)
                        progress()
                    }
                }
            }
        } finally {
            c.disconnect()
        }
        if (go() && to.length() < part.size) throw IOException("The connection ended early")
    }

    private fun half(p: Part) = File(folder, p.name + ".part")

    companion object {
        private const val SPARE = 500L shl 20
        private const val NEARLY_FULL = 20L shl 20
        private const val TRIES = 5
        private const val FROM = "https://huggingface.co/LiquidAI/LFM3-Audio-2B-GGUF/resolve/16545e15b5d3a32fb419bc7a35a5874eff7ff830/"

        /** One published version, so that the checksums stay right. */
        val PARTS = listOf(
            Part("LFM3-Audio-2B-Q4_0.gguf", FROM + "LFM3-Audio-2B-Q4_0.gguf", 1_049_613_856, "112e4acb79be79dcd8df5749495614817e51c064cd9ca576aead02b64b2b7584"),
            Part("mmproj-LFM3-Audio-2B-Q4_0.gguf", FROM + "mmproj-LFM3-Audio-2B-Q4_0.gguf", 179_553_536, "d869f00a6b761c437d7c6dd1aeb46c394625fd4458df90d7585f1a070775d595"),
        )

        fun sha256(file: File): String {
            val digest = MessageDigest.getInstance("SHA-256")
            file.inputStream().use { input ->
                val buffer = ByteArray(1 shl 18)
                while (true) { val n = input.read(buffer); if (n < 0) break; digest.update(buffer, 0, n) }
            }
            return digest.digest().joinToString("") { "%02x".format(it) }
        }
    }
}
