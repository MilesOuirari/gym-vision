package com.gymassistant.live

import android.content.Context
import android.os.SystemClock
import android.util.Log
import com.gymassistant.soc.CpuTopology
import com.gymassistant.soc.SocInfo
import com.gymassistant.talk.Thinker
import com.gymassistant.ui.JsonWriter
import java.io.File
import java.util.concurrent.Executors

/**
 * Gemma while the page needs it: loads it, teaches it the page's instructions and answers one
 * question after the other, all on a thread of its own. [tell] gets ThinkEvents of the page's contract.
 */
class ThinkSession(context: Context, private val files: LiveFiles, private val lessons: List<List<String>>, private val tell: (String) -> Unit) {

    private val folder = File(context.applicationContext.cacheDir, "mind")
    private val thread = Executors.newSingleThreadExecutor { Thread(it, "mind") }
    @Volatile private var model: Thinker? = null
    @Volatile private var closed = false
    @Volatile private var ready = false
    /** Only the newest question matters; an older one is broken off. */
    @Volatile private var newest = 0

    init {
        thread.execute {
            if (closed) return@execute
            val start = SystemClock.elapsedRealtime()
            tell(stateJson("loading", 0f))
            val opened = Thinker.open(files.model, CpuTopology.strong(SocInfo.cores()))
            model = opened
            if (opened == null) { if (!closed) tell(stateJson("failed", 0f)); return@execute }
            folder.mkdirs()
            for ((slot, turns) in lessons.withIndex()) {
                var shown = 0L
                val ok = !closed && opened.learn(slot, turns, File(folder, "lesson$slot")) { part ->
                    val now = SystemClock.elapsedRealtime()
                    if (now - shown > 100) { shown = now; if (!closed) tell(stateJson("learning", (slot + part) / lessons.size)) }
                }
                if (!ok) { if (!closed) tell(stateJson("failed", 0f)); return@execute }
            }
            Log.i(TAG, "Ready after ${SystemClock.elapsedRealtime() - start} ms")
            ready = true
            if (!closed) tell(stateJson("ready", 1f))
        }
    }

    fun ask(id: Int, slot: Int, text: String, grammar: String, most: Int) {
        if (!ready || closed) return
        stop()
        newest = id
        thread.execute {
            val m = model
            if (closed || m == null || id != newest) return@execute
            m.goOn()
            // `stop` may have come in between.
            if (id != newest) return@execute
            val start = SystemClock.elapsedRealtime()
            var first = 0L
            val said = StringBuilder()
            val whole = m.answer(slot, text, grammar, most, object : Thinker.Listener {
                override fun onText(piece: ByteArray) {
                    if (first == 0L) first = SystemClock.elapsedRealtime() - start
                    said.append(piece.toString(Charsets.UTF_8))
                    if (grammar.isEmpty() && id == newest && !closed) tell(textJson("think_text", id, said.toString(), 0, 0))
                }
            })
            val ms = SystemClock.elapsedRealtime() - start
            Log.i(TAG, "Answered in $ms ms, first word after $first ms")
            if (id == newest && !closed) tell(textJson("think_done", id, whole, first, ms))
        }
    }

    /** Breaks off what is being answered. */
    fun stop() { newest = 0; if (ready) model?.stop() }

    fun close() {
        if (closed) return
        closed = true
        model?.stop()
        thread.execute { model?.close(); model = null }
        thread.shutdown()
    }

    companion object {
        private const val TAG = "ThinkSession"

        internal fun stateJson(state: String, part: Float) = JsonWriter().apply { obj { field("type", "think"); field("state", state); field("part", part) } }.toString()

        internal fun textJson(type: String, id: Int, text: String, first: Long, ms: Long) = JsonWriter().apply {
            obj { field("type", type); field("id", id); field("text", text); field("first", first); field("ms", ms) }
        }.toString()
    }
}
