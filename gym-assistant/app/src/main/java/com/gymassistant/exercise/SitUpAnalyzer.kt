package com.gymassistant.exercise

import com.gymassistant.pose.Joint
import com.gymassistant.pose.Pose
import com.gymassistant.pose.Side
import kotlin.math.min

/**
 * Sit-ups and crunches, seen from the side. Progress is how far the line from hip to shoulder
 * has risen from where it lies flat. A crunch only lifts the shoulder blades, so the movement
 * counts as full from there; sitting all the way up is as good.
 *
 * Also judged: the head being pulled forward on the neck, and the feet coming off the floor.
 * Whether the lower back stays pressed down cannot be seen.
 */
class SitUpAnalyzer : RepExerciseAnalyzer(ExerciseType.SIT_UP) {

    override val rangeFault = Fault(
        id = "situp_low",
        message = "Come up higher — shoulder blades off the floor",
        spoken = "Come up higher",
        joints = setOf(Joint.LEFT_SHOULDER, Joint.RIGHT_SHOULDER),
    )
    override val returnFault = Fault(
        id = "situp_no_return",
        message = "Lower your shoulders back to the floor",
        spoken = "Lower all the way down",
        joints = setOf(Joint.LEFT_SHOULDER, Joint.RIGHT_SHOULDER),
    )
    override val returnCheck = CheckSpec(
        id = "situp_return", label = "Back to the floor", unit = "", pick = Pick.FLAG,
        target = 0f, limit = 0f, worst = 1f, weight = 15, faultIds = setOf("situp_no_return"),
        praise = "shoulders come back down between reps",
        advice = "Lower your shoulders to the floor before the next rep",
    )

    /**
     * The way down is timed from leaving the top to the shoulders nearing the floor, which
     * leaves out the slow start and end and, for a crunch, is a short way: about a third to a
     * half of the whole descent. The bar is set for that stretch, not for the full second:
     * it is met by a crunch that takes about a second and a quarter to come down.
     */
    override val tempoCheck = CheckSpec(
        id = "situp_lowering", label = "Lowering time", unit = "s", pick = Pick.TIMING,
        target = 0.45f, limit = 0.3f, worst = 0.15f, weight = 10, advisory = true,
        praise = "controlled on the way down",
        advice = "Lower more slowly: roll back down instead of dropping",
        decimals = 1,
    )
    override val lowersOnTheWayOut = false
    override val phaseNames = listOf("down", "curl", "top", "lower")

    private val rangeCheck = CheckSpec(
        id = "situp_range", label = "Torso lift", unit = "°", pick = Pick.HIGHEST,
        target = RAISED_TORSO_LIFT, limit = RAISED_TORSO_LIFT, worst = 10f, weight = 35,
        faultIds = setOf("situp_low"),
        praise = "shoulders come well off the floor",
        advice = "Curl up higher, until your shoulder blades are clear of the floor",
    )
    private val neckCheck = CheckSpec(
        id = "situp_neck", label = "Neck bend", unit = "°", pick = Pick.HIGHEST_HELD,
        target = 20f, limit = MAX_NECK_BEND, worst = 55f, weight = 20,
        faultIds = setOf("situp_neck"),
        praise = "head stays in line with the torso",
        advice = "Keep a fist of space under your chin and lift with your stomach, not your neck",
    )
    private val feetCheck = CheckSpec(
        id = "situp_feet", label = "Foot lift", unit = "%", pick = Pick.HIGHEST_HELD,
        target = 10f, limit = MAX_FOOT_LIFT, worst = 60f, weight = 20,
        faultIds = setOf("situp_feet"),
        praise = "feet stay where they are",
        advice = "Keep your feet down: come up more slowly, or hook them under something",
    )
    override val readyMessage = "Ready — curl up"
    override val outwardMessage = "Up — shoulders off the floor"
    override val returnMessage = "Up — lower slowly"

    private fun neckPulled(side: Side) = Fault(
        id = "situp_neck",
        message = "Don't pull on your neck — chin off your chest",
        spoken = "Don't pull on your neck",
        joints = setOf(Joint.NOSE, side.shoulder),
    )
    private fun feetUp(side: Side) = Fault(
        id = "situp_feet",
        message = "Keep your feet down",
        spoken = "Keep your feet down",
        joints = setOf(side.knee, side.ankle),
    )

    private val sidePicker = StickySide()

    /** The torso's angle lying flat, learned as the person moves: floors and cameras are not level. */
    private var flatAngle = -1f
    private var lastTimeMs = -1L

    /** How the head sits on the torso, and how high the feet are, while lying down. */
    private var restHeadLine: Float? = null
    private var restFootHeight: Float? = null

    override fun resetMeasurement() {
        sidePicker.reset()
        flatAngle = -1f
        lastTimeMs = -1L
        restHeadLine = null
        restFootHeight = null
    }

    override fun measure(pose: Pose): Measurement {
        val side = sidePicker.choose(pose) { listOf(it.shoulder, it.hip, it.knee) }
            ?: return Measurement.NotReady("Whole body in frame, side-on to the camera")
        val shoulder = pose[side.shoulder]
        val hip = pose[side.hip]
        val knee = pose[side.knee]
        val thigh = Geometry.distance(hip, knee)
        // Image y grows downward: on the floor the knees are level with the hips or above them;
        // standing, they hang below.
        if (thigh < 1f || knee.y > hip.y + KNEE_DROP_ALLOWED * thigh) {
            return Measurement.NotReady("Lie on your back, knees bent, side-on to the camera")
        }

        val torsoAngle = Geometry.tiltFromHorizontal(shoulder, hip)
        calibrate(torsoAngle, pose.timestampMs)
        val lift = torsoAngle - flatAngle
        // A sit-up goes on far past the height of a crunch; all of it is followed.
        val progress = progressBeyond(lift, FLAT_TORSO_LIFT, RAISED_TORSO_LIFT, UPRIGHT_TORSO_LIFT)

        val headLine = Body.headLine(pose, side)
        val footHeight = if (pose.isVisible(side.ankle)) (hip.y - pose[side.ankle].y) / thigh else null
        if (progress < 0.15f) {
            if (headLine != null) restHeadLine = restHeadLine?.let { it + (headLine - it) * 0.1f } ?: headLine
            if (footHeight != null) restFootHeight = restFootHeight?.let { it + (footHeight - it) * 0.1f } ?: footHeight
        }

        val readings = ArrayList<Reading>()
        readings += Reading(rangeCheck, lift.coerceAtLeast(0f), side.shoulder)
        val faults = buildList {
            val headAtRest = restHeadLine
            if (headLine != null && headAtRest != null) {
                val bend = (headAtRest - headLine).coerceAtLeast(0f)
                readings += Reading(neckCheck, bend, Joint.NOSE.takeIf { pose.isVisible(it) } ?: side.shoulder)
                if (bend > MAX_NECK_BEND) add(neckPulled(side))
            }
            val feetAtRest = restFootHeight
            if (footHeight != null && feetAtRest != null) {
                val footLift = ((footHeight - feetAtRest) * 100f).coerceAtLeast(0f)
                readings += Reading(feetCheck, footLift, side.ankle)
                if (footLift > MAX_FOOT_LIFT) add(feetUp(side))
            }
        }
        return Measurement.Ready(progress, faults, Geometry.angle(shoulder, hip, knee), side.hip, readings)
    }

    /**
     * Follows the angle of the torso lying flat: drops quickly to any lower reading, and creeps
     * up slowly so that it recovers if the person or the camera moves.
     */
    private fun calibrate(torsoAngle: Float, timeMs: Long) {
        val dtSec = if (lastTimeMs < 0) 0f else ((timeMs - lastTimeMs).coerceIn(0, 500)) / 1000f
        lastTimeMs = timeMs
        flatAngle = when {
            flatAngle < 0f -> torsoAngle
            torsoAngle < flatAngle -> flatAngle - (flatAngle - torsoAngle) * min(1f, dtSec / DROP_SECONDS)
            else -> flatAngle + (torsoAngle - flatAngle) * min(1f, dtSec / CREEP_SECONDS)
        }.coerceIn(0f, MAX_FLAT_ANGLE)
    }

    companion object {
        /** Degrees the torso has risen from lying flat: resting on the floor is under the first of these. */
        const val FLAT_TORSO_LIFT = 5f

        /** From here the shoulder blades are clear of the floor, which is all a crunch asks for. */
        const val RAISED_TORSO_LIFT = 22f

        /** Sitting bolt upright. */
        private const val UPRIGHT_TORSO_LIFT = 90f

        /** Degrees the head may bend forward on the torso from where it lies at rest. */
        const val MAX_NECK_BEND = 35f

        /** How far the feet may rise, as a share of the thigh's length. */
        const val MAX_FOOT_LIFT = 25f

        /** Share of the thigh's length the knee may be below the hip and still count as lying. */
        private const val KNEE_DROP_ALLOWED = 0.25f

        /** A torso steeper than this is not lying flat, whatever the floor is like. */
        private const val MAX_FLAT_ANGLE = 15f

        private const val DROP_SECONDS = 0.3f
        private const val CREEP_SECONDS = 30f
    }
}
