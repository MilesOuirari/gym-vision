package com.gymassistant.talk

import android.util.Log
import java.io.Closeable
import java.io.File

/**
 * One model that hears and speaks itself: LFM3-Audio-2B (Liquid AI). It is not part of the app
 * but fetched when somebody wants it. English only.
 *
 * Not safe for use from several threads at once, except [stop].
 */
class LiveVoice private constructor(private var handle: Long) : Closeable {

    /** [onText] gets pieces of UTF-8, which may end in the middle of a letter. */
    interface Listener {
        fun onText(piece: ByteArray)
        fun onSound(samples: FloatArray)
    }

    private val lock = Any()

    /** Forgets the conversation and starts one with these instructions. */
    fun begin(instructions: String): Boolean = begin(open(), instructions.toByteArray())

    /** Takes in what the person says, while they say it: mono, [IN_RATE], -1..1. */
    fun hear(samples: FloatArray): Boolean = hear(open(), samples)

    /** Adds something in writing to what the person says. */
    fun read(text: String): Boolean = read(open(), text.toByteArray())

    /** Ends the person's turn and answers it: mono, [OUT_RATE]. */
    fun answer(to: Listener, steps: Int = MOST_STEPS): Boolean = answer(open(), to, steps)

    /** Reads exactly this text aloud; the conversation does not know of it. */
    fun speak(text: String, to: Listener): Boolean = speak(open(), text.toByteArray(), VOICE.toByteArray(), to)

    /** What was said, in writing; "" when it was stopped or there was nothing. */
    fun writeDown(samples: FloatArray): String = writeDown(open(), samples, LANGUAGE.toByteArray())?.toString(Charsets.UTF_8)?.trim().orEmpty()

    /** How full the model's memory of the conversation is, 0..1. */
    fun fullness(): Float = fullness(open())

    /** Ends whatever is going on at its next step, from any thread. Nothing works again until [goOn]. */
    fun stop() = synchronized(lock) { if (handle != 0L) stop(handle) }
    fun goOn() = goOn(open())

    override fun close() = synchronized(lock) {
        if (handle != 0L) close(handle)
        handle = 0L
    }

    private fun open(): Long = handle.also { check(it != 0L) { "The voice is closed" } }

    companion object {
        private const val TAG = "LiveVoice"
        const val IN_RATE = 16_000
        const val OUT_RATE = 24_000
        private const val LANGUAGE = "English"
        private const val VOICE = "American English using a female"
        /** About 40 seconds of speech. */
        private const val MOST_STEPS = 760

        /** Whether this phone's processor can run it. */
        fun isPossible(): Boolean = LanguageModel.runs

        /** Reads the model into memory; null if that fails. */
        fun open(model: File, ears: File): LiveVoice? = try {
            System.loadLibrary("coach")
            val threads = (Runtime.getRuntime().availableProcessors() / 2).coerceIn(2, 4)
            open(model.path.toByteArray(), ears.path.toByteArray(), threads).takeIf { it != 0L }?.let(::LiveVoice)
        } catch (e: UnsatisfiedLinkError) {
            Log.w(TAG, "The voice cannot run here", e)
            null
        }

        @JvmStatic private external fun open(model: ByteArray, ears: ByteArray, threads: Int): Long
        @JvmStatic private external fun begin(handle: Long, instructions: ByteArray): Boolean
        @JvmStatic private external fun hear(handle: Long, samples: FloatArray): Boolean
        @JvmStatic private external fun read(handle: Long, text: ByteArray): Boolean
        @JvmStatic private external fun answer(handle: Long, to: Listener, steps: Int): Boolean
        @JvmStatic private external fun speak(handle: Long, text: ByteArray, how: ByteArray, to: Listener): Boolean
        @JvmStatic private external fun writeDown(handle: Long, samples: FloatArray, language: ByteArray): ByteArray?
        @JvmStatic private external fun fullness(handle: Long): Float
        @JvmStatic private external fun stop(handle: Long)
        @JvmStatic private external fun goOn(handle: Long)
        @JvmStatic private external fun close(handle: Long)
    }
}
