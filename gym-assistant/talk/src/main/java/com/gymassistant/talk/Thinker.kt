package com.gymassistant.talk

import android.util.Log
import java.io.Closeable
import java.io.File

/**
 * The bigger language model: Gemma 4 E2B (Google, Apache 2.0). It is not part of the app but
 * fetched when somebody wants it. English, German, French, Arabic and more.
 *
 * Not safe for use from several threads at once, except [stop].
 */
class Thinker private constructor(private var handle: Long) : Closeable {

    interface Listener {
        /** The next piece of the answer, UTF-8 with whole letters. */
        fun onText(piece: ByteArray)
    }

    fun interface Progress { fun onPart(part: Float) }

    private val lock = Any()

    /**
     * Learns instructions and examples: what the system says, then by turns the person and the
     * model. Slow the first time; [keep] holds what came of it for the next.
     */
    fun learn(slot: Int, turns: List<String>, keep: File, progress: Progress): Boolean =
        learn(open(), slot, Array(turns.size) { turns[it].toByteArray() }, keep.path.toByteArray(), progress)

    /** Answers one text; with a [grammar] nothing else than that allows can come out. "" when stopped or on an error. */
    fun answer(slot: Int, text: String, grammar: String, most: Int, to: Listener): String =
        answer(open(), slot, text.toByteArray(), grammar.toByteArray(), most, to)?.toString(Charsets.UTF_8)?.trim().orEmpty()

    /** Ends whatever is going on, from any thread. Nothing works again until [goOn]. */
    fun stop() = synchronized(lock) { if (handle != 0L) stop(handle) }
    fun goOn() = goOn(open())

    override fun close() = synchronized(lock) {
        if (handle != 0L) close(handle)
        handle = 0L
    }

    private fun open(): Long = handle.also { check(it != 0L) { "The model is closed" } }

    companion object {
        private const val TAG = "Thinker"
        const val SLOTS = 2

        /** Whether this phone's processor can run it. */
        fun isPossible(): Boolean = NativeCoach.runs

        /** Reads the model into memory; null if that fails. [strong]: how many fast cores there are. */
        fun open(model: File, strong: Int): Thinker? = try {
            NativeCoach.load()
            // Writing waits for the memory, reading for the cores.
            open(model.path.toByteArray(), strong.coerceIn(2, 4), (strong - 1).coerceIn(2, 6)).takeIf { it != 0L }?.let(::Thinker)
        } catch (e: UnsatisfiedLinkError) {
            Log.w(TAG, "The model cannot run here", e)
            null
        }

        @JvmStatic private external fun open(model: ByteArray, threads: Int, readingThreads: Int): Long
        @JvmStatic private external fun learn(handle: Long, slot: Int, turns: Array<ByteArray>, keep: ByteArray, progress: Progress): Boolean
        @JvmStatic private external fun answer(handle: Long, slot: Int, text: ByteArray, grammar: ByteArray, most: Int, to: Listener): ByteArray?
        @JvmStatic private external fun stop(handle: Long)
        @JvmStatic private external fun goOn(handle: Long)
        @JvmStatic private external fun close(handle: Long)
    }
}
