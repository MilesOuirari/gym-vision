package com.gymassistant.exercise

import com.gymassistant.pose.Joint
import com.gymassistant.pose.Pose
import com.gymassistant.pose.Side
import kotlin.math.abs

/**
 * Deadlifts and other hip hinges (Romanian deadlift, good morning), seen from the side. A
 * repetition is counted from standing: hinge down, then stand tall again, so a lift that starts
 * from the floor is counted when it is locked out.
 *
 * Progress is the angle of the torso: upright when standing, tipped well forward at the bottom.
 * Judged are how far the hinge goes, whether it turns into a squat, whether the back rounds
 * ([BackWatch]), whether the head stays in line with the torso, and the lockout.
 */
class DeadliftAnalyzer : RepExerciseAnalyzer(ExerciseType.DEADLIFT) {

    override val rangeFault = Fault(
        id = "hinge_shallow",
        message = "Hinge further — hips back, chest down",
        spoken = "Hinge further",
        joints = setOf(Joint.LEFT_SHOULDER, Joint.RIGHT_SHOULDER, Joint.LEFT_HIP, Joint.RIGHT_HIP),
    )
    override val returnFault = Fault(
        id = "hinge_no_lockout",
        message = "Stand tall — hips through at the top",
        spoken = "Stand all the way up",
        joints = setOf(Joint.LEFT_SHOULDER, Joint.RIGHT_SHOULDER, Joint.LEFT_HIP, Joint.RIGHT_HIP),
    )
    override val returnCheck = CheckSpec(
        id = "hinge_lockout", label = "Lockout", unit = "", pick = Pick.FLAG,
        target = 0f, limit = 0f, worst = 1f, weight = 15, faultIds = setOf("hinge_no_lockout"),
        praise = "stands tall at the top of every rep",
        advice = "Finish every rep standing tall, with your hips pushed through",
    )
    override val tempoCheck = loweringTempo("hinge_lowering")
    override val lowersOnTheWayOut = true
    override val phaseNames = listOf("stand", "hinge", "bottom", "lift")

    private val depthCheck = CheckSpec(
        id = "hinge_depth", label = "Torso at the bottom", unit = "°", pick = Pick.HIGHEST,
        target = HINGED_TORSO_ANGLE, limit = HINGED_TORSO_ANGLE, worst = 25f, weight = 35,
        faultIds = setOf("hinge_shallow"),
        praise = "hinges well forward at the hips",
        advice = "Push your hips further back and let your chest come down",
    )
    private val kneeCheck = CheckSpec(
        id = "hinge_knees", label = "Knee bend", unit = "°", pick = Pick.LOWEST_HELD,
        target = 100f, limit = SQUATTING_KNEE_ANGLE, worst = 60f, weight = 20,
        faultIds = setOf("hinge_squatting"),
        praise = "hips go back rather than down",
        advice = "Bend your knees less: send your hips back, not down",
    )
    private val headCheck = CheckSpec(
        id = "hinge_head", label = "Head off the back line", unit = "°", pick = Pick.HIGHEST_HELD,
        target = 15f, limit = MAX_HEAD_SHIFT, worst = 50f, weight = 20,
        faultIds = setOf("hinge_head"),
        praise = "head stays in line with the back",
        advice = "Keep your neck in line with your back: look at the floor ahead, not up",
    )
    override val readyMessage = "Ready — hinge at the hips"
    override val outwardMessage = "Down — hips back, back flat"
    override val returnMessage = "Good hinge — stand tall"

    private fun squatting(side: Side) = Fault(
        id = "hinge_squatting",
        message = "Hips too low — push them back, not down",
        spoken = "Hips back, not down",
        joints = setOf(side.hip, side.knee),
    )
    private fun headOffLine(side: Side) = Fault(
        id = "hinge_head",
        message = "Head in line with your back",
        spoken = "Keep your neck in line",
        joints = setOf(Joint.NOSE, side.shoulder),
    )

    private val sidePicker = StickySide()
    private val backWatch = BackWatch("hinge", "lift")
    override val readsBack get() = true

    /** How the head sits on the torso while standing, to tell craning the neck from posture. */
    private var restHeadLine: Float? = null

    override fun resetMeasurement() {
        sidePicker.reset()
        backWatch.reset()
        restHeadLine = null
    }

    override fun measure(pose: Pose): Measurement {
        // Facing the camera, tipping forward only makes the torso look shorter.
        if (Body.isFrontal(pose)) return Measurement.NotReady("Turn side-on to the camera")
        val side = sidePicker.choose(pose) { listOf(it.shoulder, it.hip, it.knee) }
            ?: return Measurement.NotReady("Whole body in frame, side-on to the camera")
        val shoulder = pose[side.shoulder]
        val hip = pose[side.hip]
        val knee = pose[side.knee]
        if (knee.y - hip.y < MIN_THIGH_DROP * Geometry.distance(hip, knee)) {
            return Measurement.NotReady("Stand up to start")
        }

        // Past horizontal the shoulders are below the hips, and the angle keeps growing.
        val tilt = Geometry.tiltFromVertical(shoulder, hip)
        val torsoAngle = if (shoulder.y > hip.y) 180f - tilt else tilt
        val progress = progressBeyond(torsoAngle, STANDING_TORSO_ANGLE, HINGED_TORSO_ANGLE, FLAT_TORSO_ANGLE)

        val headLine = Body.headLine(pose, side)
        if (headLine != null && progress < 0.15f) {
            restHeadLine = restHeadLine?.let { it + (headLine - it) * 0.1f } ?: headLine
        }

        val readings = ArrayList<Reading>()
        readings += Reading(depthCheck, torsoAngle, side.shoulder)
        val back = backWatch.look(pose, side, atRest = progress < 0.15f)
        val faults = buildList {
            // A rounded back under load matters most, so it is said first.
            if (back != null) {
                readings += back.first
                back.second?.let { add(it) }
            }
            if (pose.isVisible(side.ankle)) {
                val kneeAngle = Geometry.angle(hip, knee, pose[side.ankle])
                readings += Reading(kneeCheck, kneeAngle, side.knee)
                if (kneeAngle < SQUATTING_KNEE_ANGLE) add(squatting(side))
            }
            val rest = restHeadLine
            if (headLine != null && rest != null) {
                readings += Reading(headCheck, abs(headLine - rest), Joint.NOSE.takeIf { pose.isVisible(it) } ?: side.shoulder)
                if (abs(headLine - rest) > MAX_HEAD_SHIFT) add(headOffLine(side))
            }
        }
        return Measurement.Ready(progress, faults, Geometry.angle(shoulder, hip, knee), side.hip, readings)
    }

    companion object {
        /** Torso from vertical: standing with a load in the hands is still under the first of these. */
        const val STANDING_TORSO_ANGLE = 15f

        /** A hinge counts from here: about where the hands pass the knees. Lower is as good. */
        const val HINGED_TORSO_ANGLE = 45f

        /** Torso parallel to the floor: as far as a hinge usefully goes. */
        private const val FLAT_TORSO_ANGLE = 90f

        /** A knee bent past a right angle means the hips went down, not back: a squat. */
        const val SQUATTING_KNEE_ANGLE = 90f

        /** How far the head may turn on the torso, from where it sits when standing. */
        const val MAX_HEAD_SHIFT = 30f

        /** The knee must be at least this share of the thigh's length below the hip to be standing. */
        private const val MIN_THIGH_DROP = 0.3f
    }
}
