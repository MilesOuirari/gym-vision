package com.gymassistant.exercise

import com.gymassistant.pose.Joint
import com.gymassistant.pose.Pose
import com.gymassistant.pose.Side

/** What an exercise reads off a single pose. */
sealed interface Measurement {
    /** The pose cannot be judged; [message] tells the person what to change. */
    data class NotReady(val message: String) : Measurement

    data class Ready(
        /** 0 at the start position, 1 at full range of motion. May go slightly outside. */
        val progress: Float,
        val faults: List<Fault> = emptyList(),
        val angle: Float? = null,
        val angleJoint: Joint? = null,
        /** The numbers the repetition will be scored on. */
        val readings: List<Reading> = emptyList(),
        /** The height to reach, if this exercise has one in the picture. */
        val goal: Goal? = null,
    ) : Measurement
}

/**
 * Shared behaviour of the repetition exercises: each subclass only says how far through the
 * movement a pose is and what is wrong with it.
 */
abstract class RepExerciseAnalyzer(final override val type: ExerciseType) : ExerciseAnalyzer {

    /** Held against a repetition that did not reach full range. */
    protected abstract val rangeFault: Fault

    /** Held against a repetition that did not return to the start position. */
    protected abstract val returnFault: Fault

    protected abstract val readyMessage: String

    /** Shown on the way toward full range. */
    protected abstract val outwardMessage: String

    /** Shown once full range is reached. */
    protected abstract val returnMessage: String

    /** The check that goes with [returnFault]; it has no number of its own. */
    protected abstract val returnCheck: CheckSpec

    /** Judges how long the lowering half of the repetition took. */
    protected abstract val tempoCheck: CheckSpec

    /**
     * True when the weight goes down on the way out (squat, push-up) and false when it goes
     * down on the way back (curl, press).
     */
    protected abstract val lowersOnTheWayOut: Boolean

    protected abstract fun measure(pose: Pose): Measurement

    /** Clears whatever a subclass remembers between frames. */
    protected open fun resetMeasurement() {}

    /** When a movement counts as a repetition; a fast exercise overrides the timings. */
    protected open fun trackerConfig(): RepTracker.Config = RepTracker.Config()

    protected val tracker by lazy { RepTracker(trackerConfig()) }
    private val scorer = RepScorer()

    private var goodReps = 0
    private var badReps = 0
    private var notReadySinceMs = -1L

    override fun reset() {
        tracker.reset()
        scorer.clear()
        goodReps = 0
        badReps = 0
        notReadySinceMs = -1L
        resetMeasurement()
    }

    override fun analyze(pose: Pose): Feedback {
        if (pose.visibleCount < MIN_VISIBLE_JOINTS) {
            abandonRepIfLost(pose.timestampMs)
            return idle(Stage.NO_PERSON, "Step into the frame")
        }
        return when (val measurement = measure(pose)) {
            is Measurement.NotReady -> {
                abandonRepIfLost(pose.timestampMs)
                idle(Stage.POSITIONING, measurement.message)
            }
            is Measurement.Ready -> onMeasured(measurement, pose.timestampMs)
        }
    }

    private fun onMeasured(measurement: Measurement.Ready, timeMs: Long): Feedback {
        notReadySinceMs = -1L
        // Faults only mean something during the movement, not while standing around between reps.
        val faults = if (measurement.progress >= FAULT_CHECK_ABOVE) measurement.faults else emptyList()
        val wasInRep = tracker.inRep
        val outcome = tracker.update(measurement.progress, timeMs, faults)

        var completed: RepResult? = null
        if (outcome != null) {
            val repFaults = buildList {
                addAll(outcome.faults)
                if (!outcome.reachedTarget) add(rangeFault)
                if (!outcome.returnedToStart) add(returnFault)
            }
            if (repFaults.isEmpty()) goodReps++ else badReps++
            val loweringMs = if (lowersOnTheWayOut) outcome.outwardMs else outcome.returnMs
            val liftingMs = if (lowersOnTheWayOut) outcome.returnMs else outcome.outwardMs
            val checks = scorer.judge(
                extra = listOf(returnCheck to null, tempoCheck to loweringMs / 1000f),
                faultIds = repFaults.mapTo(HashSet()) { it.id },
            )
            completed = RepResult(
                number = goodReps + badReps,
                correct = repFaults.isEmpty(),
                faults = repFaults,
                peakProgress = outcome.peakProgress,
                durationMs = outcome.durationMs,
                score = RepScorer.score(checks),
                checks = checks,
                loweringMs = loweringMs,
                liftingMs = liftingMs,
            )
        }
        // A finished repetition, or one dropped as fidgeting, takes its readings with it.
        if (outcome != null || (wasInRep && !tracker.inRep)) scorer.clear()
        if (tracker.inRep) scorer.collect(measurement.readings, sustained = measurement.progress >= FAULT_CHECK_ABOVE)

        val stage = if (tracker.inRep) Stage.MOVING else Stage.READY
        val message = when {
            faults.isNotEmpty() -> faults.first().message
            !tracker.inRep -> readyMessage
            tracker.reachedTarget -> returnMessage
            else -> outwardMessage
        }
        return Feedback(
            exercise = type,
            stage = stage,
            message = message,
            formOk = if (tracker.inRep) faults.isEmpty() else null,
            activeFaults = faults,
            progress = measurement.progress.coerceIn(0f, 1f),
            angle = measurement.angle,
            angleJoint = measurement.angleJoint,
            goodReps = goodReps,
            badReps = badReps,
            completedRep = completed,
            readings = measurement.readings,
            goal = measurement.goal,
            phase = when {
                !tracker.inRep -> Phase.START
                !tracker.nearPeak(measurement.progress) -> Phase.RETURN
                tracker.reachedTarget -> Phase.TURN
                else -> Phase.OUTWARD
            },
        )
    }

    /** A repetition is dropped, uncounted, if the person stays out of view or out of position. */
    private fun abandonRepIfLost(timeMs: Long) {
        if (notReadySinceMs < 0) notReadySinceMs = timeMs
        if (tracker.inRep && timeMs - notReadySinceMs > LOST_TIMEOUT_MS) {
            tracker.reset()
            scorer.clear()
        }
    }

    private fun idle(stage: Stage, message: String) = Feedback(
        exercise = type,
        stage = stage,
        message = message,
        formOk = null,
        goodReps = goodReps,
        badReps = badReps,
    )

    companion object {
        const val MIN_VISIBLE_JOINTS = 5
        private const val FAULT_CHECK_ABOVE = 0.30f
        private const val LOST_TIMEOUT_MS = 1500L

        /** The lowering half of a repetition should take about a second or more. */
        fun loweringTempo(id: String) = CheckSpec(
            id = id,
            label = "Lowering time",
            unit = "s",
            pick = Pick.TIMING,
            target = 1.0f,
            limit = 0.6f,
            worst = 0.3f,
            weight = 10,
            advisory = true,
            praise = "controlled on the way down",
            advice = "Lower more slowly: take a full second or more on the way down",
            decimals = 1,
        )

        /** Maps [value] linearly so that [start] gives 0 and [target] gives 1. */
        fun progressBetween(value: Float, start: Float, target: Float): Float =
            ((value - start) / (target - start)).coerceIn(-0.5f, 1.5f)

        /**
         * Like [progressBetween], for a movement that may rightly go far past its [target]
         * (which must lie above [start]): the rest of the way to [end] is squeezed into the
         * half step from 1 to 1.5, so that the furthest point still registers as the peak and
         * the way out to it, or back from it, is timed in full.
         */
        fun progressBeyond(value: Float, start: Float, target: Float, end: Float): Float =
            if (value <= target) {
                progressBetween(value, start, target)
            } else {
                (1f + 0.5f * (value - target) / (end - target)).coerceAtMost(1.5f)
            }
    }
}

/**
 * Picks which side of the body to measure and stays with it, so that the choice does not flip
 * back and forth between two sides that are seen about equally well.
 */
class StickySide(private val margin: Float = 0.15f) {
    private var current: Side? = null

    fun reset() {
        current = null
    }

    /** The better-seen side for [joints], or null if neither side has all of them visible. */
    fun choose(pose: Pose, joints: (Side) -> List<Joint>): Side? {
        fun usable(side: Side) = joints(side).all { pose.isVisible(it) }
        fun score(side: Side) = joints(side).sumOf { pose[it].score.toDouble() }.toFloat() / joints(side).size

        val candidates = Side.entries.filter { usable(it) }
        if (candidates.isEmpty()) {
            return null
        }
        val best = candidates.maxBy { score(it) }
        val held = current
        current = if (held != null && held in candidates && score(best) - score(held) < margin) held else best
        return current
    }
}
