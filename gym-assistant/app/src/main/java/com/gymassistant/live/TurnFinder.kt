package com.gymassistant.live

import kotlin.math.max
import kotlin.math.sqrt

/**
 * Hears when somebody begins and ends a sentence, from loudness alone, against whatever noise
 * there is: a fan, a gym's music. One [step] for every [FRAME] samples.
 */
class TurnFinder {

    enum class Event {
        BEGAN,
        /** A short silence: the sentence may be over. */
        QUIET,
        /** It was not. */
        AGAIN,
        ENDED,
    }

    private var noise = 0f
    private var frames = 0
    private var loud = 0
    private var silent = 0
    private var length = 0
    private var quiet = false
    var talking = false
        private set

    // While the coach speaks, how much of its voice reaches the microphone.
    private var echo = 0f
    private var echoFrames = 0

    /** Waits for the next sentence. What is known about the noise stays. */
    fun reset() { talking = false; quiet = false; loud = 0; silent = 0; length = 0 }

    /** The coach begins to speak: how its voice comes back is learned anew. */
    fun coachSpeaks() { reset(); echo = 0f; echoFrames = 0 }

    fun step(level: Float): Event? {
        if (frames < CALIBRATION) {
            // The quietest of the first frames: somebody may talk right away.
            noise = if (frames == 0) level else minOf(noise, level)
            frames++
        }
        noise = when {
            level < noise -> noise * 0.7f + level * 0.3f
            talking -> noise * 1.002f
            else -> max(noise, LOWEST) * 1.01f
        }
        val bar = max(noise * OVER_NOISE, LEAST)
        val isLoud = level > if (talking) bar * 0.6f else bar
        if (!talking) {
            loud = if (isLoud) loud + 1 else max(0, loud - 2)
            if (loud < BEGIN_FRAMES) return null
            talking = true; quiet = false; silent = 0; length = 0
            return Event.BEGAN
        }
        length++
        silent = if (isLoud) 0 else silent + 1
        return when {
            silent >= END_FRAMES || length >= LONGEST_FRAMES -> { reset(); Event.ENDED }
            !quiet && silent >= QUIET_FRAMES -> { quiet = true; Event.QUIET }
            quiet && silent == 0 -> { quiet = false; Event.AGAIN }
            else -> null
        }
    }

    /**
     * While the coach speaks: whether somebody talks over it. [out] is how loud the coach has just
     * been. Its own echo is learned during the first second, in which nobody can cut in by voice.
     */
    fun interrupts(level: Float, out: Float): Boolean {
        val returned = if (out > 0.01f) level / out else 0f
        if (echoFrames < ECHO_FRAMES) {
            if (out > 0.01f) { echoFrames++; echo = max(echo, returned) }
            return false
        }
        val bar = max(max(noise * OVER_NOISE, LEAST) * 1.5f, echo * out * OVER_ECHO)
        if (level > bar) loud++ else { loud = max(0, loud - 1); echo = max(echo * 0.9995f, returned) }
        if (loud < INTERRUPT_FRAMES) return false
        talking = true; quiet = false; silent = 0; length = 0; loud = 0
        return true
    }

    companion object {
        /** 20 ms at 16 kHz. */
        const val FRAME = 320
        private const val CALIBRATION = 10
        private const val LOWEST = 0.0008f
        private const val LEAST = 0.008f
        private const val OVER_NOISE = 3f
        private const val OVER_ECHO = 2f
        const val BEGIN_FRAMES = 8
        const val QUIET_FRAMES = 14
        const val END_FRAMES = 40
        private const val LONGEST_FRAMES = 30 * 50
        private const val ECHO_FRAMES = 50
        const val INTERRUPT_FRAMES = 16

        fun level(samples: FloatArray, count: Int = samples.size): Float {
            var sum = 0.0
            for (i in 0 until count) sum += samples[i] * samples[i].toDouble()
            return if (count == 0) 0f else sqrt(sum / count).toFloat()
        }
    }
}

/**
 * How much speech to have ready before it is played. A phone that makes speech faster than it is
 * spoken needs little; on a slower one a longer wait at the start is better than gaps.
 */
class Lead {
    /** Seconds of speech made in one second; null until known. */
    var pace: Float? = null
        private set

    fun measured(speech: Float, took: Float) {
        if (speech < 1f || took <= 0f) return
        val now = speech / took
        pace = pace?.let { it * 0.5f + now * 0.5f } ?: now
    }

    fun seconds(): Float {
        val p = pace ?: return 0.5f
        return if (p >= 1.15f) 0.2f else (0.3f + (1.15f - p) * TYPICAL).coerceAtMost(4f)
    }

    /** After running dry. */
    fun again(): Float = max(0.8f, seconds())

    private companion object { const val TYPICAL = 6f }
}
