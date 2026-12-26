package com.gymassistant.exercise

import com.gymassistant.pose.Joint
import com.gymassistant.pose.Pose
import com.gymassistant.pose.Side
import kotlin.math.abs
import kotlin.math.max
import kotlin.math.min

/**
 * Squat depth is read from how much of the thigh's height is left: the vertical drop from hip
 * to knee, relative to the drop from knee to ankle. Standing, the two are about equal; with the
 * thighs parallel to the floor the hip is level with the knee and the ratio is zero.
 *
 * Unlike the knee angle, that reading is the same whether the camera sees the person from the
 * side or from the front.
 */
class SquatAnalyzer : RepExerciseAnalyzer(ExerciseType.SQUAT) {

    override val rangeFault = Fault(
        id = "squat_shallow",
        message = "Too shallow — thighs down to parallel",
        spoken = "Go deeper",
        joints = setOf(Joint.LEFT_HIP, Joint.RIGHT_HIP, Joint.LEFT_KNEE, Joint.RIGHT_KNEE),
    )
    override val returnFault = Fault(
        id = "squat_no_lockout",
        message = "Stand all the way up between reps",
        spoken = "Stand all the way up",
        joints = setOf(Joint.LEFT_HIP, Joint.RIGHT_HIP, Joint.LEFT_KNEE, Joint.RIGHT_KNEE),
    )
    override val returnCheck = CheckSpec(
        id = "squat_stand", label = "Standing up", unit = "", pick = Pick.FLAG,
        target = 0f, limit = 0f, worst = 1f, weight = 15, faultIds = setOf("squat_no_lockout"),
        praise = "stands fully up between reps",
        advice = "Stand all the way up before the next rep",
    )
    override val tempoCheck = loweringTempo("squat_lowering")
    override val lowersOnTheWayOut = true
    override val phaseNames = listOf("stand", "down", "bottom", "up")

    private val depthCheck = CheckSpec(
        id = "squat_depth", label = "Depth", unit = "°", pick = Pick.HIGHEST,
        target = PARALLEL_THIGH_ANGLE, limit = PARALLEL_THIGH_ANGLE, worst = 46f, weight = 35,
        faultIds = setOf("squat_shallow"),
        praise = "thighs reach parallel",
        advice = "Sit deeper, until your thighs are parallel to the floor",
    )
    private val kneeCheck = CheckSpec(
        id = "squat_knees", label = "Knee width", unit = "%", pick = Pick.LOWEST_HELD,
        target = 90f, limit = KNEE_CAVE_RATIO * 100f, worst = 50f, weight = 25,
        faultIds = setOf("squat_knees_in"),
        praise = "knees stay over the feet",
        advice = "Push your knees out, in line with your toes",
    )
    private val torsoCheck = CheckSpec(
        id = "squat_torso", label = "Torso lean", unit = "°", pick = Pick.HIGHEST_HELD,
        target = 45f, limit = MAX_TORSO_TILT, worst = 75f, weight = 25,
        faultIds = setOf("squat_chest_down"),
        praise = "chest stays up",
        advice = "Keep your chest up and your back from tipping forward",
    )
    override val readyMessage = "Ready — squat down"
    override val outwardMessage = "Down — hips back, thighs to parallel"
    override val returnMessage = "Good depth — drive up"

    private val kneesIn = Fault(
        id = "squat_knees_in",
        message = "Knees caving in — push them out",
        spoken = "Push your knees out",
        joints = setOf(Joint.LEFT_KNEE, Joint.RIGHT_KNEE),
    )
    private val chestDown = Fault(
        id = "squat_chest_down",
        message = "Leaning too far forward — chest up",
        spoken = "Keep your chest up",
        joints = setOf(Joint.LEFT_SHOULDER, Joint.RIGHT_SHOULDER, Joint.LEFT_HIP, Joint.RIGHT_HIP),
    )

    private val backWatch = BackWatch("squat", "squat")
    override val readsBack get() = true

    /** The thigh-to-shank height ratio of this person standing; learned as they move. */
    private var standingRatio = 0f
    private var lastTimeMs = -1L

    override fun resetMeasurement() {
        standingRatio = 0f
        lastTimeMs = -1L
        backWatch.reset()
    }

    override fun measure(pose: Pose): Measurement {
        val legs = Side.entries.filter { pose.allVisible(it.hip, it.knee, it.ankle) }
        if (legs.isEmpty()) return Measurement.NotReady("Step back — hips, knees and ankles in view")

        var ratioSum = 0f
        var upright = 0
        for (side in legs) {
            val shankDrop = pose[side.ankle].y - pose[side.knee].y
            val shankLength = Geometry.distance(pose[side.knee], pose[side.ankle])
            if (shankLength < 1f || shankDrop < MIN_SHANK_UPRIGHTNESS * shankLength) continue
            ratioSum += (pose[side.knee].y - pose[side.hip].y) / shankDrop
            upright++
        }
        if (upright == 0) return Measurement.NotReady("Stand up straight to start")
        val ratio = ratioSum / upright

        calibrate(ratio, pose.timestampMs)
        val thighAngle = Geometry.acosDegrees(ratio / standingRatio)
        val progress = progressBetween(thighAngle, STANDING_THIGH_ANGLE, PARALLEL_THIGH_ANGLE)

        val frontal = Body.isFrontal(pose)
        val readings = ArrayList<Reading>()
        readings += Reading(depthCheck, thighAngle, legs.maxBy { pose[it.knee].score }.hip)
        val faults = buildList {
            if (frontal && legs.size == 2) {
                val kneeWidth = kneeWidthRatio(pose)
                if (kneeWidth != null) {
                    readings += Reading(kneeCheck, kneeWidth * 100f, Joint.LEFT_KNEE)
                    if (kneeWidth < KNEE_CAVE_RATIO) add(kneesIn)
                }
            }
            if (!frontal) {
                backWatch.look(pose, legs.first(), atRest = progress < 0.15f)?.let { (reading, fault) ->
                    readings += reading
                    fault?.let { add(it) }
                }
                val tilt = Body.torsoTilt(pose, legs.first())
                if (tilt != null) {
                    readings += Reading(torsoCheck, tilt, legs.first().shoulder)
                    if (tilt > MAX_TORSO_TILT) add(chestDown)
                }
            }
        }

        // The knee angle is only true to life from the side, so it is only shown then.
        val angleSide = legs.maxBy { pose[it.knee].score }
        val kneeAngle = if (frontal) null else {
            Geometry.angle(pose[angleSide.hip], pose[angleSide.knee], pose[angleSide.ankle])
        }
        // The same rule as the depth check, turned round: how high the hip is when the thigh is parallel.
        val shankDrop = pose[angleSide.ankle].y - pose[angleSide.knee].y
        val goal = Goal(angleSide.hip, pose[angleSide.knee].y - shankDrop * standingRatio * Geometry.cosDegrees(PARALLEL_THIGH_ANGLE))
        return Measurement.Ready(progress, faults, kneeAngle, if (kneeAngle != null) angleSide.knee else null, readings, goal)
    }

    /**
     * Follows the standing ratio: rises quickly to any taller reading, and sinks slowly so that
     * it recovers if the person moves relative to the camera.
     */
    private fun calibrate(ratio: Float, timeMs: Long) {
        val dtSec = if (lastTimeMs < 0) 0f else ((timeMs - lastTimeMs).coerceIn(0, 500)) / 1000f
        lastTimeMs = timeMs
        standingRatio = when {
            standingRatio == 0f -> ratio
            ratio > standingRatio -> standingRatio + (ratio - standingRatio) * min(1f, dtSec / RISE_SECONDS)
            else -> standingRatio - (standingRatio - ratio) * min(1f, dtSec / SINK_SECONDS)
        }.coerceIn(MIN_STANDING_RATIO, MAX_STANDING_RATIO)
    }

    /** The gap between the knees as a fraction of the gap between the ankles, or null if it cannot be judged. */
    private fun kneeWidthRatio(pose: Pose): Float? {
        val kneeGap = abs(pose[Joint.LEFT_KNEE].x - pose[Joint.RIGHT_KNEE].x)
        val ankleGap = abs(pose[Joint.LEFT_ANKLE].x - pose[Joint.RIGHT_ANKLE].x)
        val shank = max(
            Geometry.distance(pose[Joint.LEFT_KNEE], pose[Joint.LEFT_ANKLE]),
            Geometry.distance(pose[Joint.RIGHT_KNEE], pose[Joint.RIGHT_ANKLE]),
        )
        // With the feet almost together the gaps are too small to compare.
        if (ankleGap < 0.25f * shank) return null
        return kneeGap / ankleGap
    }

    companion object {
        /** Thigh angle from vertical at which the movement counts as started / complete. */
        const val STANDING_THIGH_ANGLE = 20f
        const val PARALLEL_THIGH_ANGLE = 72f

        const val MAX_TORSO_TILT = 58f
        const val KNEE_CAVE_RATIO = 0.72f

        private const val MIN_SHANK_UPRIGHTNESS = 0.5f
        private const val MIN_STANDING_RATIO = 0.8f
        private const val MAX_STANDING_RATIO = 1.6f
        private const val RISE_SECONDS = 0.3f
        private const val SINK_SECONDS = 20f
    }
}
