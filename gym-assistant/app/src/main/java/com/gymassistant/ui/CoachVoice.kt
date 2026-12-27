package com.gymassistant.ui

import android.content.Context
import android.media.AudioAttributes
import android.media.AudioFocusRequest
import android.media.AudioManager
import android.speech.tts.TextToSpeech
import android.speech.tts.UtteranceProgressListener
import android.util.Log
import java.util.Locale

/**
 * The app's voice: the phone's text-to-speech, in the language of each line. Music playing on the
 * phone is turned down while a line is said, not stopped. Main thread only.
 */
class CoachVoice(private val context: Context, private val onSilent: () -> Unit) {

    private data class Line(val text: String, val locale: Locale, val now: Boolean, val urgent: Boolean)

    private var engine: TextToSpeech? = null
    private var ready = false
    private val waiting = ArrayDeque<Line>()
    private var spoken: Locale? = null
    private var count = 0
    @Volatile private var last = ""

    private val audio = context.getSystemService(AudioManager::class.java)
    private val sound = AudioAttributes.Builder()
        .setUsage(AudioAttributes.USAGE_ASSISTANCE_NAVIGATION_GUIDANCE)
        .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
        .build()
    private val quieter = AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN_TRANSIENT_MAY_DUCK).setAudioAttributes(sound).build()

    /** [now] cuts off what is being said; otherwise the line waits its turn. */
    fun say(text: String, language: String, now: Boolean, urgent: Boolean = false) {
        val line = Line(text, Locale.forLanguageTag(language), now, urgent)
        if (engine == null) start()
        if (ready) speak(line) else {
            if (now) waiting.clear()
            waiting += line
        }
    }

    fun hush() {
        waiting.clear()
        last = ""
        engine?.stop()
        audio.abandonAudioFocusRequest(quieter)
    }

    fun close() {
        hush()
        engine?.shutdown()
        engine = null
        ready = false
    }

    private fun start() {
        engine = TextToSpeech(context) { status ->
            val engine = engine
            if (status != TextToSpeech.SUCCESS || engine == null) {
                Log.w(TAG, "Text-to-speech is not available ($status)")
                waiting.clear()
                return@TextToSpeech
            }
            engine.setAudioAttributes(sound)
            engine.setOnUtteranceProgressListener(object : UtteranceProgressListener() {
                override fun onStart(id: String) = Unit
                override fun onDone(id: String) = ended(id)
                override fun onStop(id: String, interrupted: Boolean) = Unit
                @Deprecated("Deprecated in Java") override fun onError(id: String) = ended(id)
                override fun onError(id: String, errorCode: Int) = ended(id)
            })
            ready = true
            while (waiting.isNotEmpty()) speak(waiting.removeFirst())
        }
    }

    private fun speak(line: Line) {
        val engine = engine ?: return
        if (line.locale != spoken) {
            if (engine.setLanguage(line.locale) < TextToSpeech.LANG_AVAILABLE) {
                Log.w(TAG, "This phone has no voice for ${line.locale}")
                return
            }
            // A voice on the phone answers at once and needs no network.
            val voice = engine.voice
            if (voice != null && voice.isNetworkConnectionRequired) {
                engine.voices.orEmpty()
                    .filter { !it.isNetworkConnectionRequired && it.locale.language == line.locale.language && TextToSpeech.Engine.KEY_FEATURE_NOT_INSTALLED !in it.features }
                    .maxByOrNull { it.quality }?.let { engine.voice = it }
            }
            spoken = line.locale
        }
        engine.setSpeechRate(if (line.urgent) 1.2f else 1f)
        engine.setPitch(if (line.urgent) 1.12f else 1f)
        audio.requestAudioFocus(quieter)
        last = "line${count++}"
        engine.speak(line.text, if (line.now) TextToSpeech.QUEUE_FLUSH else TextToSpeech.QUEUE_ADD, null, last)
    }

    /** Called on a thread of the speech engine. */
    private fun ended(id: String) {
        if (id != last) return
        audio.abandonAudioFocusRequest(quieter)
        onSilent()
    }

    private companion object { const val TAG = "CoachVoice" }
}
