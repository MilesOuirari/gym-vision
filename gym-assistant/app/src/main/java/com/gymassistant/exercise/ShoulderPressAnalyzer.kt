package com.gymassistant.exercise

import com.gymassistant.pose.Joint
import com.gymassistant.pose.Pose
import com.gymassistant.pose.Side
import kotlin.math.abs

/**
 * Overhead press. Progress is how high the wrists are above the shoulders as a fraction of the
 * arm's length: about one half with the elbows bent at shoulder height, and one at lockout.
 * (The elbow angle alone cannot be used: arms hanging straight down are also "straight".)
 */
class ShoulderPressAnalyzer : RepExerciseAnalyzer(ExerciseType.SHOULDER_PRESS) {

    override val rangeFault = Fault(
        id = "press_no_lockout",
        message = "Press all the way up — lock out overhead",
        spoken = "Press all the way up",
        joints = setOf(Joint.LEFT_ELBOW, Joint.RIGHT_ELBOW, Joint.LEFT_WRIST, Joint.RIGHT_WRIST),
    )
    override val returnFault = Fault(
        id = "press_no_return",
        message = "Lower the weights to shoulder height",
        spoken = "Lower to your shoulders",
        joints = setOf(Joint.LEFT_ELBOW, Joint.RIGHT_ELBOW, Joint.LEFT_WRIST, Joint.RIGHT_WRIST),
    )
    override val returnCheck = CheckSpec(
        id = "press_return", label = "Back to the shoulders", unit = "", pick = Pick.FLAG,
        target = 0f, limit = 0f, worst = 1f, weight = 15, faultIds = setOf("press_no_return"),
        praise = "hands come back down to the shoulders",
        advice = "Lower your hands to shoulder height before the next rep",
    )
    override val tempoCheck = loweringTempo("press_lowering")
    override val lowersOnTheWayOut = false
    override val phaseNames = listOf("rack", "press", "lockout", "lower")

    private val lockoutCheck = CheckSpec(
        id = "press_lockout", label = "Arm reach overhead", unit = "%", pick = Pick.HIGHEST,
        target = LOCKOUT_ELEVATION * 100f, limit = LOCKOUT_ELEVATION * 100f, worst = 70f, weight = 30,
        faultIds = setOf("press_no_lockout"),
        praise = "arms lock out overhead",
        advice = "Press all the way up until your arms are straight",
    )
    private val evenCheck = CheckSpec(
        id = "press_even", label = "Arm difference", unit = "%", pick = Pick.HIGHEST_HELD,
        target = 10f, limit = MAX_ARM_DIFFERENCE * 100f, worst = 40f, weight = 25,
        faultIds = setOf("press_uneven"),
        praise = "both arms move together",
        advice = "Press both arms at the same speed and to the same height",
    )
    private val leanCheck = CheckSpec(
        id = "press_lean", label = "Lean back", unit = "°", pick = Pick.HIGHEST_HELD,
        target = 6f, limit = MAX_LEAN, worst = 25f, weight = 20,
        faultIds = setOf("press_lean"),
        praise = "torso stays upright",
        advice = "Brace your core and keep from leaning back as you press",
    )
    override val readyMessage = "Ready — press overhead"
    override val outwardMessage = "Up — press to lockout"
    override val returnMessage = "Locked out — lower with control"

    private val uneven = Fault(
        id = "press_uneven",
        message = "Uneven — press both arms together",
        spoken = "Press both arms evenly",
        joints = setOf(Joint.LEFT_WRIST, Joint.RIGHT_WRIST, Joint.LEFT_ELBOW, Joint.RIGHT_ELBOW),
    )
    private val leaning = Fault(
        id = "press_lean",
        message = "Don't lean — ribs down, core tight",
        spoken = "Don't lean back",
        joints = setOf(Joint.LEFT_SHOULDER, Joint.RIGHT_SHOULDER, Joint.LEFT_HIP, Joint.RIGHT_HIP),
    )

    private var restTilt: Float? = null

    override fun resetMeasurement() {
        restTilt = null
    }

    override fun measure(pose: Pose): Measurement {
        val arms = Side.entries.filter { pose.allVisible(it.shoulder, it.elbow, it.wrist) }
        if (arms.isEmpty()) return Measurement.NotReady("Shoulders, elbows and wrists in view")

        val elevations = arms.map { wristElevation(pose, it) }
        val elevation = elevations.average().toFloat()
        if (elevation < ARMS_DOWN_BELOW) return Measurement.NotReady("Bring your hands up to shoulder height")
        val progress = progressBetween(elevation, RACK_ELEVATION, LOCKOUT_ELEVATION)

        val tilt = Body.torsoTilt(pose)
        if (tilt != null && progress < 0.15f) {
            restTilt = restTilt?.let { it + (tilt - it) * 0.1f } ?: tilt
        }

        val angleSide = arms.maxBy { pose[it.elbow].score }
        val readings = ArrayList<Reading>()
        readings += Reading(lockoutCheck, elevation * 100f, angleSide.wrist)
        val faults = buildList {
            if (elevations.size == 2) {
                val difference = abs(elevations[0] - elevations[1])
                readings += Reading(evenCheck, difference * 100f, arms.first { it != angleSide }.wrist)
                if (difference > MAX_ARM_DIFFERENCE) add(uneven)
            }
            val rest = restTilt
            if (tilt != null && rest != null) {
                readings += Reading(leanCheck, (tilt - rest).coerceAtLeast(0f), angleSide.shoulder)
                if (tilt - rest > MAX_LEAN) add(leaning)
            }
        }
        return Measurement.Ready(progress, faults, Body.elbowAngle(pose, angleSide), angleSide.elbow, readings)
    }

    private fun wristElevation(pose: Pose, side: Side): Float {
        val shoulder = pose[side.shoulder]
        val elbow = pose[side.elbow]
        val wrist = pose[side.wrist]
        val armLength = Geometry.distance(shoulder, elbow) + Geometry.distance(elbow, wrist)
        if (armLength < 1f) return 0f
        return (shoulder.y - wrist.y) / armLength
    }

    companion object {
        const val RACK_ELEVATION = 0.45f
        const val LOCKOUT_ELEVATION = 0.92f
        const val ARMS_DOWN_BELOW = -0.1f
        const val MAX_ARM_DIFFERENCE = 0.22f
        const val MAX_LEAN = 12f
    }
}
