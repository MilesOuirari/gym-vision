package com.gymassistant.ui

import android.app.Activity
import android.os.Bundle
import android.os.SystemClock
import android.util.Log
import android.widget.TextView
import com.gymassistant.talk.LanguageModel
import kotlin.concurrent.thread

/**
 * Debug builds only: runs the coach's language model on a few sentences and writes the answers to
 * the log and the screen.
 *
 *     adb shell am start -n com.gymassistant/.ui.ModelCheckActivity
 *     adb logcat -s ModelCheck
 */
class ModelCheckActivity : Activity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val view = TextView(this).also { setContentView(it) }
        fun line(text: String) {
            Log.i("ModelCheck", text)
            runOnUiThread { view.append("$text\n") }
        }
        thread {
            line("possible: ${LanguageModel.isPossible(this)}")
            var start = SystemClock.elapsedRealtime()
            val model = LanguageModel.open(this)
            line("open: ${model != null} after ${SystemClock.elapsedRealtime() - start} ms")
            model?.use {
                for (prompt in PROMPTS) {
                    start = SystemClock.elapsedRealtime()
                    val answer = it.ask("$prompt\n")
                    line("$prompt => ${answer?.actions} (${answer?.sureness}) in ${SystemClock.elapsedRealtime() - start} ms")
                }
            }
            line("finished")
        }
    }

    private companion object {
        val PROMPTS = listOf(
            "rest effort: way too heavy take five kilos off",
            "ready none: my knee hurts give me something else",
            "rest reps: neun aber es war knapp",
            "set none: je me sens pas bien j'ai la tête qui tourne",
            "ready none: الجهاز مشغول",
        )
    }
}
