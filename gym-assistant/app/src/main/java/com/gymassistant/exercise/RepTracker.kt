package com.gymassistant.exercise

import kotlin.math.min

/**
 * Turns a stream of "progress" values into repetitions.
 *
 * Progress is 0 in the start position and 1 at the full range of motion. A repetition opens when
 * progress rises past [Config.startAbove] and closes when it falls back to [Config.restBelow].
 * It is correct when it reached 1 and no fault persisted during it.
 */
class RepTracker(private val config: Config = Config()) {

    data class Config(
        val restBelow: Float = 0.15f,
        val startAbove: Float = 0.30f,
        /** Movements that never get this far are fidgeting, not attempts, and are not counted. */
        val attemptAbove: Float = 0.50f,
        /** A fault must last this long without a break to be held against the repetition. */
        val faultHoldMs: Long = 200,
        val minRepMs: Long = 350,
        /** How far back toward the start counts as "coming back up". */
        val returnDrop: Float = 0.40f,
        /** Going this far out again without reaching the start begins a new repetition. */
        val reboundRise: Float = 0.30f,
    )

    /** How a repetition ended. */
    data class Outcome(
        val peakProgress: Float,
        val durationMs: Long,
        val reachedTarget: Boolean,
        /** False when the next repetition began before the start position was reached. */
        val returnedToStart: Boolean,
        val faults: List<Fault>,
    )

    var inRep = false
        private set
    var peak = 0f
        private set

    private var startMs = 0L
    private var valley = 0f
    private var valleyMs = 0L
    private val faultSince = HashMap<String, Long>()
    private val confirmed = LinkedHashMap<String, Fault>()

    /** True once the current repetition has reached full range. */
    val reachedTarget: Boolean get() = inRep && peak >= 1f

    /** Faults that have persisted long enough to count against the current repetition. */
    val confirmedFaults: List<Fault> get() = confirmed.values.toList()

    fun reset() {
        inRep = false
        peak = 0f
        faultSince.clear()
        confirmed.clear()
    }

    /**
     * @param faults the faults seen in this frame
     * @return the finished repetition, or null if none finished on this frame
     */
    fun update(progress: Float, timeMs: Long, faults: List<Fault>): Outcome? {
        if (!inRep) {
            if (progress < config.startAbove) return null
            begin(progress, timeMs)
        }

        trackFaults(faults, timeMs)

        if (progress > peak) {
            peak = progress
            valley = progress
            valleyMs = timeMs
        } else if (progress < valley) {
            valley = progress
            valleyMs = timeMs
        }

        if (progress <= config.restBelow) {
            return finish(timeMs, returnedToStart = true)
        }

        val cameBack = peak >= config.attemptAbove && valley <= peak - config.returnDrop
        if (cameBack && progress >= valley + config.reboundRise) {
            // Went out, came part of the way back, and is going out again.
            val outcome = finish(valleyMs, returnedToStart = false)
            begin(progress, valleyMs)
            trackFaults(faults, timeMs)
            return outcome
        }
        return null
    }

    private fun begin(progress: Float, timeMs: Long) {
        inRep = true
        startMs = timeMs
        peak = progress
        valley = progress
        valleyMs = timeMs
        faultSince.clear()
        confirmed.clear()
    }

    private fun trackFaults(faults: List<Fault>, timeMs: Long) {
        faultSince.keys.retainAll(faults.mapTo(HashSet()) { it.id })
        for (fault in faults) {
            val since = faultSince.getOrPut(fault.id) { timeMs }
            if (timeMs - since >= config.faultHoldMs) confirmed.putIfAbsent(fault.id, fault)
        }
    }

    private fun finish(endMs: Long, returnedToStart: Boolean): Outcome? {
        val outcome = Outcome(
            peakProgress = min(peak, 1.5f),
            durationMs = endMs - startMs,
            reachedTarget = peak >= 1f,
            returnedToStart = returnedToStart,
            faults = confirmed.values.toList(),
        )
        val counts = peak >= config.attemptAbove && outcome.durationMs >= config.minRepMs
        inRep = false
        peak = 0f
        faultSince.clear()
        confirmed.clear()
        return if (counts) outcome else null
    }
}
