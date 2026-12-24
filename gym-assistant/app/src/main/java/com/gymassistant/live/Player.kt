package com.gymassistant.live

import android.media.AudioAttributes
import android.media.AudioFormat
import android.media.AudioTrack
import com.gymassistant.talk.LiveVoice
import java.util.ArrayDeque

/** Plays an answer while it is still being made. */
class Player(private val lead: Lead) {

    private val track = AudioTrack.Builder()
        .setAudioAttributes(AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_MEDIA).setContentType(AudioAttributes.CONTENT_TYPE_SPEECH).build())
        .setAudioFormat(AudioFormat.Builder().setEncoding(AudioFormat.ENCODING_PCM_FLOAT).setSampleRate(LiveVoice.OUT_RATE).setChannelMask(AudioFormat.CHANNEL_OUT_MONO).build())
        .setBufferSizeInBytes(maxOf(AudioTrack.getMinBufferSize(LiveVoice.OUT_RATE, AudioFormat.CHANNEL_OUT_MONO, AudioFormat.ENCODING_PCM_FLOAT), BLOCK * 4 * 4))
        .setTransferMode(AudioTrack.MODE_STREAM)
        .build()

    private val lock = Object()
    private val waiting = ArrayDeque<FloatArray>()
    private var held = 0
    private var need = 0
    private var flowing = false
    private var complete = false
    private var closed = false
    private var generation = 0
    private var onStart: (() -> Unit)? = null
    private var onEnd: (() -> Unit)? = null

    /** The loudest of the last few blocks, for the figure and for telling echo from a voice. */
    @Volatile var level = 0f
        private set

    private val thread = Thread(::run, "live-player").apply { priority = Thread.MAX_PRIORITY; start() }

    /** [started] when the first sound is played, [ended] when all of it has been. Not called after [cut]. */
    fun begin(started: () -> Unit, ended: () -> Unit) = synchronized(lock) {
        clear()
        onStart = started; onEnd = ended
        need = (lead.seconds() * LiveVoice.OUT_RATE).toInt()
    }

    fun add(samples: FloatArray) = synchronized(lock) { waiting.add(samples); held += samples.size; lock.notifyAll() }

    /** Nothing more will be added. */
    fun finish() = synchronized(lock) { complete = true; lock.notifyAll() }

    /** Silence, now. */
    fun cut() = synchronized(lock) {
        clear()
        if (!closed) { track.pause(); track.flush() }
    }

    fun close() {
        synchronized(lock) { clear(); closed = true; lock.notifyAll() }
        thread.join(1000)
        track.release()
    }

    private fun clear() {
        generation++
        waiting.clear(); held = 0; flowing = false; complete = false; onStart = null; onEnd = null; level = 0f
    }

    private fun run() {
        val levels = FloatArray(LEVELS)
        var n = 0
        while (true) {
            var samples: FloatArray? = null
            var call: (() -> Unit)? = null
            var mine: Int
            synchronized(lock) {
                while (!closed && onEnd == null) lock.wait()
                if (closed) return
                mine = generation
                if (!flowing && (held >= need || complete)) {
                    flowing = true
                    if (held > 0) { call = onStart; onStart = null }
                }
                if (flowing) {
                    samples = waiting.poll()
                    samples?.let { held -= it.size }
                    if (samples == null && !complete) { flowing = false; need = (lead.again() * LiveVoice.OUT_RATE).toInt() }
                }
                if (samples == null && !(flowing && complete)) { level = 0f; lock.wait(200) }
            }
            call?.invoke()
            val s = samples
            if (s != null) {
                if (track.playState != AudioTrack.PLAYSTATE_PLAYING) track.play()
                var at = 0
                while (at < s.size && mine == synchronized(lock) { generation }) {
                    val count = minOf(BLOCK, s.size - at)
                    val block = s.copyOfRange(at, at + count)
                    levels[n++ % LEVELS] = TurnFinder.level(block)
                    level = levels.max()
                    val wrote = track.write(block, 0, count, AudioTrack.WRITE_BLOCKING)
                    if (wrote <= 0) break
                    at += wrote
                }
            } else {
                // All written; what is in the track's own buffer still has to be heard.
                val end = synchronized(lock) { if (flowing && complete && mine == generation) onEnd else null } ?: continue
                if (track.playState == AudioTrack.PLAYSTATE_PLAYING) { track.stop(); Thread.sleep(TAIL_MS) }
                val still = synchronized(lock) { (mine == generation).also { if (it) clear() } }
                levels.fill(0f)
                if (still) end()
            }
        }
    }

    private companion object {
        /** 20 ms. */
        const val BLOCK = 480
        const val LEVELS = 15
        const val TAIL_MS = 220L
    }
}
