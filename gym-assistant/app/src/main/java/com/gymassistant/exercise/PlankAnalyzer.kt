package com.gymassistant.exercise

import com.gymassistant.pose.Pose
import kotlin.math.max

/** Plank: a timed hold. The clock only runs while shoulder, hip and foot stay in line. */
class PlankAnalyzer : ExerciseAnalyzer {
    override val type = ExerciseType.PLANK

    private val sidePicker = StickySide()
    private var holdMs = 0L
    private var bestHoldMs = 0L
    private var lastInPositionMs = -1L
    private var faultSinceMs = -1L

    override fun reset() {
        sidePicker.reset()
        holdMs = 0
        bestHoldMs = 0
        lastInPositionMs = -1
        faultSinceMs = -1
    }

    override fun analyze(pose: Pose): Feedback {
        val now = pose.timestampMs
        if (pose.visibleCount < RepExerciseAnalyzer.MIN_VISIBLE_JOINTS) {
            return outOfPosition(Stage.NO_PERSON, "Step into the frame", now)
        }
        val side = sidePicker.choose(pose) { listOf(it.shoulder, it.hip) }
        val foot = side?.let { Body.footJoint(pose, it) }
        if (side == null || foot == null) {
            return outOfPosition(Stage.POSITIONING, "Whole body in frame, side-on to the camera", now)
        }
        val shoulder = pose[side.shoulder]
        val hip = pose[side.hip]
        if (Geometry.tiltFromHorizontal(shoulder, pose[foot]) > MAX_BODY_TILT) {
            return outOfPosition(Stage.POSITIONING, "Get down into plank position, side-on", now)
        }

        val elapsed = if (lastInPositionMs < 0) 0 else (now - lastInPositionMs).coerceIn(0, MAX_FRAME_GAP_MS)
        lastInPositionMs = now

        val fault = when (BodyLine.check(shoulder, hip, pose[foot], SAG_BELOW, PIKE_BELOW)) {
            BodyLine.Break.SAG -> BodyLine.sagFault(side)
            BodyLine.Break.PIKE -> BodyLine.pikeFault(side)
            null -> null
        }
        if (fault == null) faultSinceMs = -1 else if (faultSinceMs < 0) faultSinceMs = now
        // A brief wobble does not stop the clock; a break that lasts does.
        val broken = fault != null && now - faultSinceMs >= FAULT_HOLD_MS
        if (!broken) {
            holdMs += elapsed
            bestHoldMs = max(bestHoldMs, holdMs)
        }

        return Feedback(
            exercise = type,
            stage = Stage.HOLDING,
            message = if (broken) fault!!.message else "Holding — strong straight line",
            formOk = !broken,
            activeFaults = if (broken) listOf(fault!!) else emptyList(),
            progress = 1f,
            angle = Geometry.angle(shoulder, hip, pose[foot]),
            angleJoint = side.hip,
            holdMs = holdMs,
            bestHoldMs = bestHoldMs,
        )
    }

    private fun outOfPosition(stage: Stage, message: String, now: Long): Feedback {
        // Getting up ends the hold; the next one starts from zero.
        if (lastInPositionMs >= 0 && now - lastInPositionMs > LEFT_POSITION_MS) {
            holdMs = 0
            lastInPositionMs = -1
            faultSinceMs = -1
        }
        return Feedback(
            exercise = type,
            stage = stage,
            message = message,
            formOk = null,
            holdMs = holdMs,
            bestHoldMs = bestHoldMs,
        )
    }

    companion object {
        const val MAX_BODY_TILT = 35f
        const val SAG_BELOW = 163f
        const val PIKE_BELOW = 158f
        private const val FAULT_HOLD_MS = 250L
        private const val MAX_FRAME_GAP_MS = 500L
        private const val LEFT_POSITION_MS = 2000L
    }
}
