package com.gymassistant.ui

import android.content.Context
import android.content.Intent
import android.os.Build
import android.os.Bundle
import android.speech.RecognitionListener
import android.speech.RecognizerIntent
import android.speech.SpeechRecognizer
import android.util.Log

/**
 * Turns one spoken sentence into text. On the phone itself where Android can do that; otherwise
 * through the phone's speech service, which may use the internet: the page asks before that is
 * used for the first time. Main thread only.
 */
class CoachEars(private val context: Context, private val tell: (String) -> Unit) {

    private var recognizer: SpeechRecognizer? = null
    /** The language is not on this phone, although others may be. */
    private val missing = HashSet<String>()

    private fun onDevice() = Build.VERSION.SDK_INT >= Build.VERSION_CODES.S && SpeechRecognizer.isOnDeviceRecognitionAvailable(context)

    /** "device", "service" or "" when the phone cannot do it at all. */
    fun how(language: String? = null): String = when {
        onDevice() && language !in missing -> "device"
        SpeechRecognizer.isRecognitionAvailable(context) -> "service"
        else -> ""
    }

    fun listen(language: String) {
        close()
        val how = how(language)
        if (how.isEmpty()) { tell(micJson("failed")); return }
        val recognizer = if (how == "device" && Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            SpeechRecognizer.createOnDeviceSpeechRecognizer(context)
        } else {
            SpeechRecognizer.createSpeechRecognizer(context)
        }
        this.recognizer = recognizer
        recognizer.setRecognitionListener(Listener(recognizer, language, how == "device"))
        recognizer.startListening(
            Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH)
                .putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
                .putExtra(RecognizerIntent.EXTRA_LANGUAGE, tagFor(language))
                .putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true)
                .putExtra(RecognizerIntent.EXTRA_PREFER_OFFLINE, true)
                .putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 1),
        )
    }

    fun close() {
        recognizer?.destroy()
        recognizer = null
    }

    private inner class Listener(private val mine: SpeechRecognizer, private val language: String, private val device: Boolean) : RecognitionListener {
        private fun current() = recognizer === mine
        override fun onReadyForSpeech(params: Bundle?) { if (current()) tell(micJson("listening")) }
        override fun onPartialResults(partial: Bundle?) {
            val text = textIn(partial)
            if (current() && text.isNotEmpty()) tell(heardJson(text, false))
        }

        override fun onResults(results: Bundle?) {
            if (!current()) return
            val text = textIn(results)
            tell(if (text.isEmpty()) micJson("stopped") else heardJson(text, true))
            close()
        }

        override fun onError(error: Int) {
            if (!current()) return
            Log.i(TAG, "Speech recognition ended with error $error")
            close()
            if (device && (error == LANGUAGE_NOT_SUPPORTED || error == LANGUAGE_UNAVAILABLE)) {
                // Not switched silently: the page says first that the service may use the internet.
                missing += language
                tell(micJson(if (how(language) == "service") "elsewhere" else "failed"))
                return
            }
            tell(micJson(stateFor(error)))
        }

        override fun onBeginningOfSpeech() = Unit
        override fun onRmsChanged(rmsdB: Float) = Unit
        override fun onBufferReceived(buffer: ByteArray?) = Unit
        override fun onEndOfSpeech() = Unit
        override fun onEvent(eventType: Int, params: Bundle?) = Unit
    }

    companion object {
        private const val TAG = "CoachEars"
        // SpeechRecognizer.ERROR_LANGUAGE_*, named only from API 31 on.
        private const val LANGUAGE_NOT_SUPPORTED = 12
        private const val LANGUAGE_UNAVAILABLE = 13

        fun tagFor(language: String): String = when (language) {
            "de" -> "de-DE"
            "fr" -> "fr-FR"
            "ar" -> "ar-SA"
            else -> "en-US"
        }

        /** Hearing nothing is not a fault. */
        internal fun stateFor(error: Int): String = when (error) {
            SpeechRecognizer.ERROR_NO_MATCH, SpeechRecognizer.ERROR_SPEECH_TIMEOUT -> "stopped"
            SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS -> "denied"
            else -> "failed"
        }

        fun micJson(state: String): String = JsonWriter().apply { obj { field("type", "mic"); field("state", state) } }.toString()
        internal fun heardJson(text: String, final: Boolean): String =
            JsonWriter().apply { obj { field("type", "heard"); field("text", text); field("final", final) } }.toString()

        private fun textIn(bundle: Bundle?) =
            bundle?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)?.firstOrNull()?.trim().orEmpty()
    }
}
