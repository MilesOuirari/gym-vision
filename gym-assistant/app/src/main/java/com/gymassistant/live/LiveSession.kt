package com.gymassistant.live

import android.annotation.SuppressLint
import android.content.Context
import android.media.AudioAttributes
import android.media.AudioFocusRequest
import android.media.AudioFormat
import android.media.AudioManager
import android.media.AudioRecord
import android.media.MediaRecorder
import android.media.audiofx.AcousticEchoCanceler
import android.media.audiofx.NoiseSuppressor
import android.os.SystemClock
import android.util.Log
import com.gymassistant.talk.LiveVoice
import com.gymassistant.ui.JsonWriter
import java.io.ByteArrayOutputStream
import java.util.concurrent.Executors
import java.util.concurrent.RejectedExecutionException

/**
 * One spoken conversation, from [LiveSession] being made until [close]. The microphone is always
 * open in it; a turn goes: somebody talks, falls silent, what was said is written down and shown
 * to the page, the page answers with [reply] or [say], the coach speaks, and listens again.
 *
 * Three threads: the microphone's, the model's (`engine`), and the player's.
 */
class LiveSession(context: Context, private val files: LiveFiles, private val instructions: String, private val tell: (String) -> Unit) {

    enum class State { LOADING, LISTENING, HEARING, THINKING, SPEAKING, CLOSED }

    private val audio = context.getSystemService(AudioManager::class.java)
    private val focus = AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN_TRANSIENT)
        .setAudioAttributes(AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_MEDIA).setContentType(AudioAttributes.CONTENT_TYPE_SPEECH).build())
        .build()
    private val engine = Executors.newSingleThreadExecutor { Thread(it, "live-model") }
    private val lead = Lead()
    private val player = Player(lead)
    private var microphone: Thread? = null

    private val lock = Any()
    @Volatile private var state = State.LOADING
    /** Counts the sentences of the person; an answer belongs to one of them. */
    @Volatile private var turn = 0
    /** Falls silent for a moment, while the sentence may still go on. */
    @Volatile private var quiet = false
    @Volatile private var tapped = false
    @Volatile private var voice: LiveVoice? = null

    // Only touched by the engine.
    private val said = ArrayList<FloatArray>()
    private var written: String? = null

    init {
        audio.requestAudioFocus(focus)
        run {
            val start = SystemClock.elapsedRealtime()
            val v = LiveVoice.open(files.model, files.ears)
            if (v == null || !v.begin(instructions)) { v?.close(); fail("model"); return@run }
            voice = v
            Log.i(TAG, "Ready after ${SystemClock.elapsedRealtime() - start} ms")
            if (state == State.CLOSED) return@run
            microphone = Thread(::listen, "live-microphone").apply { start() }
        }
    }

    // --- What the page asks for ------------------------------------------------------------------

    /** Lets the model answer turn [of]; [note] is what the app knows about it, or "". */
    fun reply(of: Int, note: String) = speak(of) { v, to -> (note.isEmpty() || v.read(note)) && v.answer(to) }

    /** Speaks this text, word for word. [of] 0: without having been asked. */
    fun say(of: Int, text: String) = speak(of) { v, to ->
        to.onText(text.toByteArray())
        // The model has to know what "it" said, or the next answer makes no sense.
        if (of > 0) v.read("\n(The coach app has already answered this: $text)\n")
        v.speak(Spell.out(text), object : LiveVoice.Listener by to { override fun onText(piece: ByteArray) = Unit })
    }

    /** Nothing to answer: listens on. */
    fun skip(of: Int) = synchronized(lock) { if (of == turn && state == State.THINKING) become(State.LISTENING) }

    /** The person taps: while they talk, that was it; while the coach does, it stops. */
    fun tap() { tapped = true }

    fun close() {
        synchronized(lock) { if (state == State.CLOSED) return; become(State.CLOSED) }
        voice?.stop()
        run { voice?.close(); voice = null; player.close() }
        engine.shutdown()
        audio.abandonAudioFocusRequest(focus)
    }

    // --- The model -------------------------------------------------------------------------------

    private fun run(what: () -> Unit) {
        try {
            engine.execute { try { what() } catch (e: IllegalStateException) { Log.w(TAG, "The voice stopped", e); fail("model") } }
        } catch (e: RejectedExecutionException) { /* closed meanwhile */ }
    }

    private fun hear(samples: FloatArray) = run {
        val v = voice ?: return@run
        v.goOn()
        said += samples
        written = null
        if (!v.hear(samples)) fail("model")
    }

    /** Written down already in the short silence that ends a sentence, so that nobody waits for it. */
    private fun writeDown() {
        val v = voice ?: return
        if (written != null) return
        v.goOn()
        val all = FloatArray(said.sumOf { it.size }).also { a -> var at = 0; said.forEach { it.copyInto(a, at); at += it.size } }
        val text = v.writeDown(all)
        // Stopped because the sentence went on: then it is "" and wrong.
        if (quiet) written = text
    }

    private fun ended(of: Int) = run {
        val start = SystemClock.elapsedRealtime()
        writeDown()
        val text = written.orEmpty()
        said.clear(); written = null
        Log.i(TAG, "Written down ${SystemClock.elapsedRealtime() - start} ms after the end")
        // A cough, a dropped weight.
        if (text.none { it.isLetterOrDigit() }) { skip(of); return@run }
        event("live_heard") { field("turn", of); field("text", text.take(MOST_TEXT)) }
    }

    private fun speak(of: Int, how: (LiveVoice, LiveVoice.Listener) -> Boolean) = run {
        val v = voice ?: return@run
        synchronized(lock) {
            if (of != turn || (state != State.THINKING && !(of == 0 && state == State.LISTENING))) return@run
            become(State.THINKING)
        }
        v.goOn()
        val start = SystemClock.elapsedRealtime()
        var first = 0L
        var samples = 0L
        val mine = { of == turn && (state == State.THINKING || state == State.SPEAKING) }
        val text = ByteArrayOutputStream()
        player.begin(
            started = { synchronized(lock) { if (mine()) become(State.SPEAKING) } },
            ended = { synchronized(lock) { if (mine()) become(State.LISTENING) } },
        )
        val fine = how(v, object : LiveVoice.Listener {
            override fun onText(piece: ByteArray) {
                text.write(piece)
                if (mine()) event("live_said") { field("turn", of); field("text", text.toString("UTF-8").trimEnd('\uFFFD').trim()) }
            }

            override fun onSound(samples_: FloatArray) {
                if (!mine()) { v.stop(); return }
                if (first == 0L) first = SystemClock.elapsedRealtime()
                samples += samples_.size
                player.add(samples_)
            }
        })
        if (!fine) { fail("model"); return@run }
        val now = SystemClock.elapsedRealtime()
        if (mine()) {
            player.finish()
            if (samples == 0L) skip(of)
        }
        val speech = samples / LiveVoice.OUT_RATE.toFloat()
        lead.measured(speech, (now - start) / 1000f)
        if (first > 0) {
            Log.i(TAG, "First sound after ${first - start} ms, $speech s of speech in ${now - start} ms")
            event("live_pace") { field("first", first - start); field("pace", lead.pace ?: 0f) }
        }
        // Its memory is nearly full: it starts afresh while the last words are still being played.
        if (v.fullness() > 0.8f) { v.goOn(); if (!v.begin(instructions)) fail("model") }
    }

    // --- The microphone --------------------------------------------------------------------------

    /** The permission is checked by the activity before a session is made. */
    @SuppressLint("MissingPermission")
    private fun listen() {
        val size = maxOf(AudioRecord.getMinBufferSize(LiveVoice.IN_RATE, AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT), TurnFinder.FRAME * 2 * 10)
        val record = try {
            AudioRecord(MediaRecorder.AudioSource.VOICE_COMMUNICATION, LiveVoice.IN_RATE, AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT, size)
        } catch (e: IllegalArgumentException) { fail("microphone"); return }
        if (record.state != AudioRecord.STATE_INITIALIZED) { record.release(); fail("microphone"); return }
        val helpers = listOfNotNull(
            if (AcousticEchoCanceler.isAvailable()) AcousticEchoCanceler.create(record.audioSessionId) else null,
            if (NoiseSuppressor.isAvailable()) NoiseSuppressor.create(record.audioSessionId) else null,
        )
        helpers.forEach { it.enabled = true }
        try {
            record.startRecording()
            synchronized(lock) { if (state == State.LOADING) become(State.LISTENING) }
            turns(record)
        } catch (e: IllegalStateException) {
            Log.w(TAG, "The microphone failed", e)
            fail("microphone")
        } finally {
            helpers.forEach { it.release() }
            record.release()
        }
    }

    private fun turns(record: AudioRecord) {
        val finder = TurnFinder()
        val raw = ShortArray(TurnFinder.FRAME)
        val before = ArrayDeque<FloatArray>()
        val chunk = ArrayList<FloatArray>()
        var last = State.LISTENING
        var n = 0
        fun send() {
            if (chunk.isEmpty()) return
            hear(FloatArray(chunk.size * TurnFinder.FRAME) { chunk[it / TurnFinder.FRAME][it % TurnFinder.FRAME] })
            chunk.clear()
        }
        fun began() { chunk.clear(); chunk += before; before.clear(); quiet = false; send() }

        while (state != State.CLOSED) {
            var got = 0
            while (got < raw.size) { val r = record.read(raw, got, raw.size - got); if (r <= 0) { if (state != State.CLOSED) fail("microphone"); return }; got += r }
            val frame = FloatArray(raw.size) { raw[it] / 32768f }
            val level = TurnFinder.level(frame)
            val tap = tapped.also { if (it) tapped = false }
            val now = state
            if (now != last) { if (now == State.SPEAKING) finder.coachSpeaks() else if (now == State.LISTENING) finder.reset(); last = now }
            if (++n % LEVEL_EVERY == 0) event("live_level") { field("mic", level); field("voice", player.level) }

            if (now != State.HEARING) { before += frame; while (before.size > PRE_ROLL) before.removeFirst() }
            when (now) {
                State.LISTENING -> if (finder.step(level) == TurnFinder.Event.BEGAN) {
                    if (synchronized(lock) { (state == State.LISTENING).also { if (it) { turn++; become(State.HEARING) } } }) began()
                }
                State.HEARING -> {
                    chunk += frame
                    if (chunk.size >= CHUNK) send()
                    val event = if (tap) TurnFinder.Event.ENDED.also { finder.reset() } else finder.step(level)
                    when (event) {
                        TurnFinder.Event.QUIET -> { send(); quiet = true; run { if (quiet) writeDown() } }
                        TurnFinder.Event.AGAIN -> { quiet = false; voice?.stop() }
                        TurnFinder.Event.ENDED -> {
                            send(); quiet = true
                            synchronized(lock) { if (state == State.HEARING) become(State.THINKING) }
                            ended(turn)
                        }
                        else -> Unit
                    }
                }
                State.SPEAKING -> if (tap || finder.interrupts(level, player.level)) {
                    val cut = synchronized(lock) { (state == State.SPEAKING).also { if (it) { turn++; become(if (tap) State.LISTENING else State.HEARING) } } }
                    if (cut) { voice?.stop(); player.cut(); if (!tap) began() }
                }
                else -> Unit
            }
        }
    }

    // --- Telling the page ------------------------------------------------------------------------

    private fun become(next: State) {
        if (state == next || state == State.CLOSED) return
        state = next
        event("live") { field("state", next.name.lowercase()); field("turn", turn) }
    }

    private fun fail(what: String) {
        synchronized(lock) { if (state == State.CLOSED) return }
        event("live_failed") { field("what", what) }
        close()
    }

    private fun event(type: String, more: JsonWriter.() -> Unit) = tell(JsonWriter().apply { obj { field("type", type); more() } }.toString())

    private companion object {
        const val TAG = "LiveSession"
        /** The first sounds of a sentence come before it is recognised as one: 400 ms. */
        const val PRE_ROLL = 20
        /** 100 ms. */
        const val CHUNK = 5
        const val LEVEL_EVERY = 3
        const val MOST_TEXT = 600
    }
}
