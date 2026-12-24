package com.gymassistant.talk

import android.content.Context
import android.util.Log
import java.io.Closeable
import java.io.IOException

/**
 * The coach's language model: Granite 4.0 350M (IBM, Apache 2.0) with an adapter trained for this
 * app (tools/coach). It turns a sentence into a short list of actions and can say nothing else:
 * a grammar rules out every other answer.
 *
 * Not safe for use from several threads at once.
 */
class LanguageModel private constructor(private var handle: Long) : Closeable {

    /** [actions] as tools/coach/SPEC.md describes them; [sureness] is the model's own probability, 0..1. */
    data class Answer(val actions: String, val sureness: Float)

    /** Null when the model has no answer. Takes a fraction of a second. */
    fun ask(prompt: String): Answer? {
        check(handle != 0L) { "The model is closed" }
        val raw = ask(handle, prompt.toByteArray()) ?: return null
        val sureness = raw.substringBefore(' ').toFloatOrNull() ?: return null
        return Answer(raw.substringAfter(' '), sureness)
    }

    override fun close() {
        if (handle != 0L) close(handle)
        handle = 0L
    }

    companion object {
        private const val TAG = "LanguageModel"
        const val BASE = "models/granite-4.0-350m-Q4_K_M.gguf"
        const val ADAPTER = "coach/actions.gguf"
        const val GRAMMAR = "coach/actions.gbnf"

        /** Whether the app was built with the model and this phone's processor can run it. */
        fun isPossible(context: Context): Boolean = NativeCoach.runs && listOf(BASE, ADAPTER).all { has(context, it) }

        /** Reads the model into memory (about a second); null if that fails. */
        fun open(context: Context): LanguageModel? = try {
            NativeCoach.load()
            val grammar = context.assets.open(GRAMMAR).use { it.readBytes() }
            context.assets.openFd(BASE).use { base ->
                context.assets.openFd(ADAPTER).use { adapter ->
                    val threads = (Runtime.getRuntime().availableProcessors() / 2).coerceIn(1, 4)
                    val handle = open(base.parcelFileDescriptor.fd, base.startOffset, adapter.parcelFileDescriptor.fd, adapter.startOffset, grammar, threads)
                    if (handle != 0L) LanguageModel(handle) else null
                }
            }
        } catch (e: IOException) {
            Log.w(TAG, "The model cannot be read", e)
            null
        } catch (e: UnsatisfiedLinkError) {
            Log.w(TAG, "The model cannot run here", e)
            null
        }

        private fun has(context: Context, asset: String) = try {
            context.assets.openFd(asset).close()
            true
        } catch (e: IOException) {
            false
        }

        @JvmStatic private external fun open(base: Int, baseAt: Long, adapter: Int, adapterAt: Long, grammar: ByteArray, threads: Int): Long
        @JvmStatic private external fun ask(handle: Long, prompt: ByteArray): String?
        @JvmStatic private external fun close(handle: Long)
    }
}
