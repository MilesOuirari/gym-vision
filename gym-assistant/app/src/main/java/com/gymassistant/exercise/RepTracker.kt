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
        /** From leaving the start position to the furthest point. */
        val outwardMs: Long = 0,
        /** From leaving the furthest point to the end of the repetition. */
        val returnMs: Long = 0,
    )

    var inRep = false
        private set
    var peak = 0f
        private set

    private var startMs = 0L

    // When the movement really began (the last moment at rest), when it was furthest out, and
    // when it was last near that point: the outward and return phases lie between them.
    private var lastRestMs = NEVER
    private var moveStartMs = 0L
    private var peakMs = 0L
    private var lastNearPeakMs = 0L
    private var valley = 0f
    private var valleyMs = 0L
    private val faultSince = HashMap<String, Long>()
    private val confirmed = LinkedHashMap<String, Fault>()

    /** True once the current repetition has reached full range. */
    val reachedTarget: Boolean get() = inRep && peak >= 1f

    /** Faults that have persisted long enough to count against the current repetition. */
    val confirmedFaults: List<Fault> get() = confirmed.values.toList()

    /** True while the movement is at its furthest point so far, give or take a little. */
    fun nearPeak(progress: Float): Boolean = inRep && progress >= peak - NEAR_PEAK

    fun reset() {
        inRep = false
        peak = 0f
        lastRestMs = NEVER
        faultSince.clear()
        confirmed.clear()
    }

    /**
     * @param faults the faults seen in this frame
     * @return the finished repetition, or null if none finished on this frame
     */
    fun update(progress: Float, timeMs: Long, faults: List<Fault>): Outcome? {
        if (!inRep) {
            if (progress <= config.restBelow) lastRestMs = timeMs
            if (progress < config.startAbove) return null
            val sinceRest = timeMs - lastRestMs
            begin(progress, timeMs, if (lastRestMs != NEVER && sinceRest in 0..MAX_LEAD_IN_MS) lastRestMs else timeMs)
        }

        trackFaults(faults, timeMs)

        if (progress > peak) {
            peak = progress
            peakMs = timeMs
            valley = progress
            valleyMs = timeMs
        } else if (progress < valley) {
            valley = progress
            valleyMs = timeMs
        }

        if (progress >= peak - NEAR_PEAK) lastNearPeakMs = timeMs

        if (progress <= config.restBelow) {
            lastRestMs = timeMs
            return finish(timeMs, returnedToStart = true)
        }

        val cameBack = peak >= config.attemptAbove && valley <= peak - config.returnDrop
        if (cameBack && progress >= valley + config.reboundRise) {
            // Went out, came part of the way back, and is going out again.
            val outcome = finish(valleyMs, returnedToStart = false)
            begin(progress, valleyMs, valleyMs)
            trackFaults(faults, timeMs)
            return outcome
        }
        return null
    }

    private fun begin(progress: Float, timeMs: Long, movingSinceMs: Long) {
        inRep = true
        startMs = timeMs
        moveStartMs = movingSinceMs
        peakMs = timeMs
        lastNearPeakMs = timeMs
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
            outwardMs = (peakMs - moveStartMs).coerceAtLeast(0),
            returnMs = (endMs - lastNearPeakMs).coerceAtLeast(0),
        )
        val counts = peak >= config.attemptAbove && outcome.durationMs >= config.minRepMs
        inRep = false
        peak = 0f
        faultSince.clear()
        confirmed.clear()
        return if (counts) outcome else null
    }

    private companion object {
        const val NEVER = Long.MIN_VALUE

        /** A movement that started longer ago than this is timed from where it was noticed. */
        const val MAX_LEAD_IN_MS = 3000L

        /** How close to the furthest point still counts as being there. */
        const val NEAR_PEAK = 0.1f
    }
}
