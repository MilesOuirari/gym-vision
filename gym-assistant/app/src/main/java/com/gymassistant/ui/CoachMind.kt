package com.gymassistant.ui

import android.content.Context
import android.os.SystemClock
import android.util.Log
import com.gymassistant.talk.LanguageModel
import java.util.concurrent.Executors

/** Runs the coach's language model on a thread of its own and answers with CoachEvents. */
class CoachMind(private val context: Context, private val tell: (String) -> Unit) {

    private val thread = Executors.newSingleThreadExecutor { Thread(it, "coach-model") }
    private var model: LanguageModel? = null
    @Volatile private var wanted = false
    @Volatile private var newest = 0

    fun isPossible() = LanguageModel.isPossible(context)

    fun open() {
        wanted = true
        thread.execute {
            if (!wanted) return@execute
            val start = SystemClock.elapsedRealtime()
            if (model == null) model = LanguageModel.open(context)
            val ms = SystemClock.elapsedRealtime() - start
            Log.i(TAG, if (model != null) "The language model is ready after $ms ms" else "The language model did not start")
            tell(JsonWriter().apply { obj { field("type", "model"); field("state", if (model != null) "ready" else "failed"); field("ms", ms) } }.toString())
        }
    }

    fun ask(id: Int, prompt: String) {
        newest = id
        thread.execute {
            // Only the latest sentence matters.
            if (id != newest) return@execute
            val start = SystemClock.elapsedRealtime()
            val answer = model?.ask(prompt)
            val ms = SystemClock.elapsedRealtime() - start
            Log.i(TAG, "Answered in $ms ms")
            tell(answerJson(id, answer, ms))
        }
    }

    /** Frees the model's memory. It can be opened again. */
    fun close() {
        wanted = false
        thread.execute { if (!wanted) { model?.close(); model = null } }
    }

    fun shut() {
        close()
        thread.shutdown()
    }

    companion object {
        private const val TAG = "CoachMind"

        internal fun answerJson(id: Int, answer: LanguageModel.Answer?, ms: Long): String = JsonWriter().apply {
            obj {
                field("type", "answer"); field("id", id); field("text", answer?.actions ?: "")
                field("sureness", answer?.sureness ?: 0f); field("ms", ms)
            }
        }.toString()
    }
}
