package com.gymassistant.exercise

import com.gymassistant.pose.Joint
import com.gymassistant.pose.Pose
import com.gymassistant.pose.Side
import kotlin.math.min

/**
 * Glute bridges and hip thrusts, seen from the side: lying with the knees bent and the feet on
 * the floor, the hips are pushed up until shoulders, hips and knees form one line.
 *
 * Progress is the angle at the hip between the torso and the thigh, which is about 120° with
 * the hips down and 180° in the full bridge. Where it rests depends on where the feet are and
 * on whether the shoulders are on a bench, so the resting angle is learned as the person moves.
 * At the top the shins should be upright, and the position held for a moment. Arching the lower back to get higher, and the hips tipping to one
 * side, cannot be told apart from a good bridge in a side view.
 */
class GluteBridgeAnalyzer : RepExerciseAnalyzer(ExerciseType.GLUTE_BRIDGE) {

    override val rangeFault = Fault(
        id = "bridge_low",
        message = "Hips higher — shoulders, hips and knees in one line",
        spoken = "Lift your hips higher",
        joints = setOf(Joint.LEFT_HIP, Joint.RIGHT_HIP),
    )
    override val returnFault = Fault(
        id = "bridge_no_return",
        message = "Lower your hips all the way down",
        spoken = "Lower all the way down",
        joints = setOf(Joint.LEFT_HIP, Joint.RIGHT_HIP),
    )
    override val returnCheck = CheckSpec(
        id = "bridge_return", label = "Back down", unit = "", pick = Pick.FLAG,
        target = 0f, limit = 0f, worst = 1f, weight = 15, faultIds = setOf("bridge_no_return"),
        praise = "hips come all the way down between reps",
        advice = "Lower your hips to the floor before the next rep",
    )
    override val tempoCheck = loweringTempo("bridge_lowering")
    override val lowersOnTheWayOut = false
    override val phaseNames = listOf("down", "lift", "top", "lower")

    private val extensionCheck = CheckSpec(
        id = "bridge_extension", label = "Hips at the top", unit = "°", pick = Pick.HIGHEST,
        target = TOP_HIP_ANGLE, limit = TOP_HIP_ANGLE, worst = 140f, weight = 40,
        faultIds = setOf("bridge_low"),
        praise = "hips open fully at the top",
        advice = "Drive your hips up until shoulders, hips and knees are in one line",
    )
    private val shinCheck = CheckSpec(
        id = "bridge_shins", label = "Shin angle at the top", unit = "°", pick = Pick.HIGHEST_HELD,
        target = 18f, limit = MAX_SHIN_TILT, worst = 50f, weight = 20,
        faultIds = setOf("bridge_feet"),
        praise = "feet sit under the knees",
        advice = "Place your feet so that your shins are upright when your hips are up",
    )
    private val holdCheck = CheckSpec(
        id = "bridge_hold", label = "Hold at the top", unit = "s", pick = Pick.HIGHEST,
        target = TOP_HOLD_SECONDS, limit = 0.2f, worst = 0f, weight = 15, advisory = true,
        praise = "pauses at the top",
        advice = "Squeeze for a moment at the top before you lower",
        decimals = 1,
    )
    override val readyMessage = "Ready — lift your hips"
    override val outwardMessage = "Up — hips to the ceiling"
    override val returnMessage = "Full bridge — squeeze, then lower slowly"

    private fun feetMisplaced(side: Side) = Fault(
        id = "bridge_feet",
        message = "Feet under your knees — shins upright",
        spoken = "Feet under your knees",
        joints = setOf(side.knee, side.ankle),
    )

    private val sidePicker = StickySide()

    /** The hip angle with the hips resting down; learned as the person moves. */
    private var restAngle = -1f

    // How long the hips have been at the top in this repetition.
    private var topMs = 0L
    private var leftTheTop = true
    private var lastTimeMs = -1L

    override fun resetMeasurement() {
        sidePicker.reset()
        restAngle = -1f
        topMs = 0L
        leftTheTop = true
        lastTimeMs = -1L
    }

    override fun measure(pose: Pose): Measurement {
        val side = sidePicker.choose(pose) { listOf(it.shoulder, it.hip, it.knee) }
            ?: return Measurement.NotReady("Whole body in frame, side-on to the camera")
        val shoulder = pose[side.shoulder]
        val hip = pose[side.hip]
        val knee = pose[side.knee]
        val thigh = Geometry.distance(hip, knee)
        // Image y grows downward: lying, the knees are up; standing, they hang below the hips.
        val lying = Geometry.tiltFromHorizontal(shoulder, hip) <= MAX_TORSO_RISE && knee.y <= hip.y + KNEE_DROP_ALLOWED * thigh
        if (!lying) return Measurement.NotReady("Lie on your back, knees bent, side-on to the camera")
        val ankle = if (pose.isVisible(side.ankle)) pose[side.ankle] else null
        if (ankle != null && ankle.y - knee.y < MIN_SHIN_DROP * Geometry.distance(knee, ankle)) {
            return Measurement.NotReady("Bend your knees — feet flat on the floor")
        }

        val hipAngle = Geometry.angle(shoulder, hip, knee)
        val elapsed = if (lastTimeMs < 0) 0L else (pose.timestampMs - lastTimeMs).coerceIn(0, MAX_FRAME_GAP_MS)
        lastTimeMs = pose.timestampMs
        calibrate(hipAngle, elapsed / 1000f)
        val progress = progressBeyond(hipAngle, restAngle + REST_MARGIN, TOP_HIP_ANGLE, STRAIGHT_HIP_ANGLE)
        val atTheTop = progress >= TOP_ZONE

        if (atTheTop) {
            // Coming back to the top after going down starts a new hold.
            if (leftTheTop) topMs = 0L
            leftTheTop = false
            topMs += elapsed
        } else if (progress < 0.5f) {
            leftTheTop = true
        }

        val readings = ArrayList<Reading>()
        readings += Reading(extensionCheck, hipAngle, side.hip)
        readings += Reading(holdCheck, topMs / 1000f, side.hip)
        val faults = buildList {
            // Where the feet are only matters once the hips are up.
            if (ankle != null && atTheTop) {
                val shinTilt = Geometry.tiltFromVertical(knee, ankle)
                readings += Reading(shinCheck, shinTilt, side.knee)
                if (shinTilt > MAX_SHIN_TILT) add(feetMisplaced(side))
            }
        }
        return Measurement.Ready(progress, faults, hipAngle, side.hip, readings)
    }

    /**
     * Follows the resting hip angle: drops quickly to any lower reading, and creeps up slowly so
     * that it recovers if the person moves their feet.
     */
    private fun calibrate(hipAngle: Float, dtSec: Float) {
        restAngle = when {
            restAngle < 0f -> hipAngle
            hipAngle < restAngle -> restAngle - (restAngle - hipAngle) * min(1f, dtSec / DROP_SECONDS)
            else -> restAngle + (hipAngle - restAngle) * min(1f, dtSec / CREEP_SECONDS)
        }.coerceAtMost(MAX_REST_HIP_ANGLE)
    }

    companion object {
        /** The highest the resting hip angle is taken to be: lying with the feet a long way out. */
        const val MAX_REST_HIP_ANGLE = 145f

        /** Degrees above the resting angle within which the hips still count as down. */
        const val REST_MARGIN = 5f

        /** Counts as one line from shoulders to knees; a little short of the true 180°. */
        const val TOP_HIP_ANGLE = 165f

        /** Shin from vertical at the top: beyond this the feet are too far away or too close. */
        const val MAX_SHIN_TILT = 30f

        /** How long the top should be held for the squeeze to count. */
        const val TOP_HOLD_SECONDS = 0.5f

        /** Progress from which the hips count as being at the top. */
        private const val TOP_ZONE = 0.85f

        /** Torso from the floor: more than this is sitting or standing, not lying. */
        private const val MAX_TORSO_RISE = 55f

        /** Share of the thigh's length the knee may be below the hip and still count as lying. */
        private const val KNEE_DROP_ALLOWED = 0.25f

        /** Share of the shin's length the ankle must be below the knee for the knees to count as bent. */
        private const val MIN_SHIN_DROP = 0.4f

        private const val STRAIGHT_HIP_ANGLE = 180f
        private const val MAX_FRAME_GAP_MS = 200L
        private const val DROP_SECONDS = 0.3f
        private const val CREEP_SECONDS = 30f
    }
}
