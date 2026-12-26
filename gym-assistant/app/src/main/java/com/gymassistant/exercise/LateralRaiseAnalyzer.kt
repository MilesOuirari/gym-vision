package com.gymassistant.exercise

import com.gymassistant.pose.Joint
import com.gymassistant.pose.Pose
import com.gymassistant.pose.Side
import kotlin.math.abs

/**
 * Lateral raises, seen from the front. Progress is how far the upper arms are lifted away from
 * the body: hanging at the sides to level with the shoulders. The elbow is followed rather than
 * the hand, so a bend in the arm does not change the reading.
 *
 * From the front the camera sees the height of each arm, a shrug (the shoulders closing the gap
 * to the ears) and a sideways lean. Rocking back and forth to swing the weights up points at
 * the lens and cannot be seen.
 */
class LateralRaiseAnalyzer : RepExerciseAnalyzer(ExerciseType.LATERAL_RAISE) {

    override val rangeFault = Fault(
        id = "raise_low",
        message = "Raise your arms to shoulder height",
        spoken = "Raise to shoulder height",
        joints = setOf(Joint.LEFT_SHOULDER, Joint.RIGHT_SHOULDER, Joint.LEFT_ELBOW, Joint.RIGHT_ELBOW),
    )
    override val returnFault = Fault(
        id = "raise_no_return",
        message = "Lower your arms all the way to your sides",
        spoken = "Lower all the way down",
        joints = setOf(Joint.LEFT_ELBOW, Joint.RIGHT_ELBOW, Joint.LEFT_WRIST, Joint.RIGHT_WRIST),
    )
    override val returnCheck = CheckSpec(
        id = "raise_return", label = "Back to the sides", unit = "", pick = Pick.FLAG,
        target = 0f, limit = 0f, worst = 1f, weight = 15, faultIds = setOf("raise_no_return"),
        praise = "arms come all the way back down",
        advice = "Lower your arms to your sides before the next rep",
    )
    override val tempoCheck = loweringTempo("raise_lowering")
    override val lowersOnTheWayOut = false
    override val phaseNames = listOf("down", "raise", "top", "lower")

    private val heightCheck = CheckSpec(
        id = "raise_height", label = "Arm height", unit = "°", pick = Pick.HIGHEST,
        target = RAISED_ARM_ANGLE, limit = RAISED_ARM_ANGLE, worst = 45f, weight = 30,
        faultIds = setOf("raise_low"),
        praise = "arms reach shoulder height",
        advice = "Lift until your elbows are level with your shoulders",
    )
    private val evenCheck = CheckSpec(
        id = "raise_even", label = "Arm difference", unit = "°", pick = Pick.HIGHEST_HELD,
        target = 8f, limit = MAX_ARM_DIFFERENCE, worst = 35f, weight = 15,
        faultIds = setOf("raise_uneven"),
        praise = "both arms rise together",
        advice = "Lift both arms at the same speed and to the same height",
    )
    private val shrugCheck = CheckSpec(
        id = "raise_shrug", label = "Shoulder shrug", unit = "%", pick = Pick.HIGHEST_HELD,
        target = 18f, limit = MAX_SHRUG, worst = 50f, weight = 15,
        faultIds = setOf("raise_shrug"),
        praise = "shoulders stay down, away from the ears",
        advice = "Keep your shoulders down as you lift; use a lighter weight if they creep up",
    )
    private val leanCheck = CheckSpec(
        id = "raise_lean", label = "Body lean", unit = "°", pick = Pick.HIGHEST_HELD,
        target = 5f, limit = MAX_LEAN, worst = 22f, weight = 15,
        faultIds = setOf("raise_lean"),
        praise = "body stays still",
        advice = "Stand still and lift with the shoulders, not with a swing of the body",
    )
    override val readyMessage = "Ready — raise your arms out to the sides"
    override val outwardMessage = "Up — elbows to shoulder height"
    override val returnMessage = "Shoulder height — lower slowly"

    private val uneven = Fault(
        id = "raise_uneven",
        message = "Uneven — raise both arms together",
        spoken = "Raise both arms evenly",
        joints = setOf(Joint.LEFT_ELBOW, Joint.RIGHT_ELBOW, Joint.LEFT_WRIST, Joint.RIGHT_WRIST),
    )
    private val shrugging = Fault(
        id = "raise_shrug",
        message = "Shoulders down — don't shrug",
        spoken = "Relax your shoulders down",
        joints = setOf(Joint.LEFT_SHOULDER, Joint.RIGHT_SHOULDER),
    )
    private val leaning = Fault(
        id = "raise_lean",
        message = "Don't swing — keep your body still",
        spoken = "Don't swing your body",
        joints = setOf(Joint.LEFT_SHOULDER, Joint.RIGHT_SHOULDER, Joint.LEFT_HIP, Joint.RIGHT_HIP),
    )

    /** The torso's tilt and the ear-to-shoulder gap while the arms hang, to compare against. */
    private var restTilt: Float? = null
    private var restNeck: Float? = null

    override fun resetMeasurement() {
        restTilt = null
        restNeck = null
    }

    override fun measure(pose: Pose): Measurement {
        if (!pose.allVisible(Joint.LEFT_SHOULDER, Joint.RIGHT_SHOULDER, Joint.LEFT_HIP, Joint.RIGHT_HIP)) {
            return Measurement.NotReady("Shoulders and hips in view, facing the camera")
        }
        // Side-on, an arm raised to the side points at the lens and its height cannot be read.
        if (!Body.isFrontal(pose)) return Measurement.NotReady("Turn to face the camera")
        val arms = Side.entries.filter { pose.isVisible(it.elbow) }
        if (arms.isEmpty()) return Measurement.NotReady("Step back — elbows in view")

        val angles = arms.map { Body.armLift(pose, it, it.elbow) }
        val armAngle = angles.average().toFloat()
        val progress = progressBetween(armAngle, HANGING_ARM_ANGLE, RAISED_ARM_ANGLE)

        val tilt = Body.torsoTilt(pose)
        val neck = neckGap(pose)
        if (progress < 0.15f) {
            if (tilt != null) restTilt = restTilt?.let { it + (tilt - it) * 0.1f } ?: tilt
            if (neck != null) restNeck = restNeck?.let { it + (neck - it) * 0.1f } ?: neck
        }

        val angleSide = arms.maxBy { pose[it.elbow].score }
        val readings = ArrayList<Reading>()
        readings += Reading(heightCheck, armAngle, angleSide.elbow)
        val faults = buildList {
            if (angles.size == 2) {
                val difference = abs(angles[0] - angles[1])
                readings += Reading(evenCheck, difference, arms.first { it != angleSide }.elbow)
                if (difference > MAX_ARM_DIFFERENCE) add(uneven)
            }
            val neckAtRest = restNeck
            if (neck != null && neckAtRest != null && neckAtRest > 0f) {
                val shrug = ((neckAtRest - neck) / neckAtRest * 100f).coerceAtLeast(0f)
                readings += Reading(shrugCheck, shrug, angleSide.shoulder)
                if (shrug > MAX_SHRUG) add(shrugging)
            }
            val tiltAtRest = restTilt
            if (tilt != null && tiltAtRest != null) {
                readings += Reading(leanCheck, abs(tilt - tiltAtRest), angleSide.hip)
                if (abs(tilt - tiltAtRest) > MAX_LEAN) add(leaning)
            }
        }
        val shoulder = pose[angleSide.shoulder]
        val goal = Goal(angleSide.elbow, shoulder.y + Geometry.distance(shoulder, pose[angleSide.elbow]) * Geometry.cosDegrees(RAISED_ARM_ANGLE))
        return Measurement.Ready(progress, faults, armAngle, angleSide.shoulder, readings, goal)
    }

    /**
     * The gap between the ears and the shoulders as a share of the torso's length, which a shrug
     * closes. Null when both ears are not in view.
     */
    private fun neckGap(pose: Pose): Float? {
        if (!pose.allVisible(Joint.LEFT_EAR, Joint.RIGHT_EAR)) return null
        val ears = Geometry.midpoint(pose[Joint.LEFT_EAR], pose[Joint.RIGHT_EAR])
        val shoulders = Geometry.midpoint(pose[Joint.LEFT_SHOULDER], pose[Joint.RIGHT_SHOULDER])
        val hips = Geometry.midpoint(pose[Joint.LEFT_HIP], pose[Joint.RIGHT_HIP])
        val torso = Geometry.distance(shoulders, hips)
        if (torso < 1f) return null
        return Geometry.distance(ears, shoulders) / torso
    }

    companion object {
        /** Upper arm away from the torso: arms hanging at the sides are under the first of these. */
        const val HANGING_ARM_ANGLE = 20f

        /** Counts as shoulder height; a little short of 90° because the arms are raised slightly forward. */
        const val RAISED_ARM_ANGLE = 75f

        /** Degrees one arm may be above the other. */
        const val MAX_ARM_DIFFERENCE = 18f

        /** Share of the ear-to-shoulder gap that may close: some is natural as the arms rise. */
        const val MAX_SHRUG = 30f

        /** Degrees the torso may tip sideways from where it was at rest. */
        const val MAX_LEAN = 10f
    }
}
