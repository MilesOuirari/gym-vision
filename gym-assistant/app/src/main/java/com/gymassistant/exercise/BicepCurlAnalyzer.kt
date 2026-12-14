package com.gymassistant.exercise

import com.gymassistant.pose.Joint
import com.gymassistant.pose.Pose
import com.gymassistant.pose.Side
import kotlin.math.abs

/** Bicep curls: full elbow range, upper arms still, no swinging of the body. */
class BicepCurlAnalyzer : RepExerciseAnalyzer(ExerciseType.BICEP_CURL) {

    override val rangeFault = Fault(
        id = "curl_partial",
        message = "Curl all the way up to your shoulders",
        spoken = "Curl all the way up",
        joints = setOf(Joint.LEFT_ELBOW, Joint.RIGHT_ELBOW, Joint.LEFT_WRIST, Joint.RIGHT_WRIST),
    )
    override val returnFault = Fault(
        id = "curl_no_extension",
        message = "Lower fully — straighten your arms",
        spoken = "Straighten your arms at the bottom",
        joints = setOf(Joint.LEFT_ELBOW, Joint.RIGHT_ELBOW),
    )
    override val returnCheck = CheckSpec(
        id = "curl_extension", label = "Full extension", unit = "", pick = Pick.FLAG,
        target = 0f, limit = 0f, worst = 1f, weight = 15, faultIds = setOf("curl_no_extension"),
        praise = "arm straightens at the bottom",
        advice = "Lower all the way until your arm is straight",
    )
    override val tempoCheck = loweringTempo("curl_lowering")
    override val lowersOnTheWayOut = false
    override val phaseNames = listOf("down", "curl", "top", "lower")

    private val heightCheck = CheckSpec(
        id = "curl_height", label = "Elbow at the top", unit = "°", pick = Pick.LOWEST,
        target = CURLED_ELBOW_ANGLE, limit = CURLED_ELBOW_ANGLE, worst = 100f, weight = 30,
        faultIds = setOf("curl_partial"),
        praise = "curls all the way up",
        advice = "Curl higher, until your forearm comes right up",
    )
    private val elbowCheck = CheckSpec(
        id = "curl_elbow", label = "Upper arm swing", unit = "°", pick = Pick.HIGHEST_HELD,
        target = 20f, limit = MAX_UPPER_ARM_SWING, worst = 55f, weight = 25,
        faultIds = setOf("curl_elbow_drift"),
        praise = "elbows stay at your sides",
        advice = "Pin your elbows to your sides and move only the forearm",
    )
    private val swingCheck = CheckSpec(
        id = "curl_swing", label = "Body swing", unit = "°", pick = Pick.HIGHEST_HELD,
        target = 6f, limit = MAX_BODY_SWING, worst = 25f, weight = 20,
        faultIds = setOf("curl_body_swing"),
        praise = "body stays still",
        advice = "Stand still and lift with the arm, not with a swing of the body",
    )
    override val readyMessage = "Ready — curl up"
    override val outwardMessage = "Up — squeeze to your shoulders"
    override val returnMessage = "Good squeeze — lower slowly"

    /** The torso's tilt while the arms hang at rest, to tell a swing from a natural stance. */
    private var restTilt: Float? = null

    override fun resetMeasurement() {
        restTilt = null
    }

    override fun measure(pose: Pose): Measurement {
        val arms = Side.entries.filter { pose.allVisible(it.shoulder, it.elbow, it.wrist) }
        if (arms.isEmpty()) return Measurement.NotReady("Shoulders, elbows and wrists in view")

        // The arm that is curled further leads, which also follows alternating curls.
        val side = arms.minBy { Body.elbowAngle(pose, it) }
        val elbowAngle = Body.elbowAngle(pose, side)
        val progress = progressBetween(elbowAngle, EXTENDED_ELBOW_ANGLE, CURLED_ELBOW_ANGLE)

        val tilt = Body.torsoTilt(pose, side)
        if (tilt != null && progress < 0.15f) {
            restTilt = restTilt?.let { it + (tilt - it) * 0.1f } ?: tilt
        }

        val readings = ArrayList<Reading>()
        readings += Reading(heightCheck, elbowAngle, side.elbow)
        val faults = buildList {
            if (pose.isVisible(side.hip)) {
                val upperArmSwing = Geometry.angle(pose[side.elbow], pose[side.shoulder], pose[side.hip])
                readings += Reading(elbowCheck, upperArmSwing, side.shoulder)
                if (upperArmSwing > MAX_UPPER_ARM_SWING) add(elbowDrift(side))
            }
            val rest = restTilt
            if (tilt != null && rest != null) {
                readings += Reading(swingCheck, abs(tilt - rest), side.hip)
                if (abs(tilt - rest) > MAX_BODY_SWING) add(bodySwing)
            }
        }
        return Measurement.Ready(progress, faults, elbowAngle, side.elbow, readings)
    }

    private fun elbowDrift(side: Side) = Fault(
        id = "curl_elbow_drift",
        message = "Elbows drifting — pin them to your sides",
        spoken = "Keep your elbows at your sides",
        joints = setOf(side.shoulder, side.elbow),
    )

    private val bodySwing = Fault(
        id = "curl_body_swing",
        message = "Don't swing — keep your body still",
        spoken = "Don't swing your body",
        joints = setOf(Joint.LEFT_SHOULDER, Joint.RIGHT_SHOULDER, Joint.LEFT_HIP, Joint.RIGHT_HIP),
    )

    companion object {
        const val EXTENDED_ELBOW_ANGLE = 155f
        const val CURLED_ELBOW_ANGLE = 60f
        const val MAX_UPPER_ARM_SWING = 35f
        const val MAX_BODY_SWING = 12f
    }
}
