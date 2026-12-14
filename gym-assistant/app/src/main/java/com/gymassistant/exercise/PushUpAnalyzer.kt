package com.gymassistant.exercise

import com.gymassistant.pose.Joint
import com.gymassistant.pose.Pose

/** Push-ups, seen from the side: depth from the elbow angle, and a straight shoulder-hip-foot line. */
class PushUpAnalyzer : RepExerciseAnalyzer(ExerciseType.PUSH_UP) {

    override val rangeFault = Fault(
        id = "pushup_shallow",
        message = "Too shallow — chest down to the floor",
        spoken = "Go lower",
        joints = setOf(Joint.LEFT_ELBOW, Joint.RIGHT_ELBOW),
    )
    override val returnFault = Fault(
        id = "pushup_no_lockout",
        message = "Push all the way up between reps",
        spoken = "Push all the way up",
        joints = setOf(Joint.LEFT_ELBOW, Joint.RIGHT_ELBOW),
    )
    override val returnCheck = CheckSpec(
        id = "pushup_lockout", label = "Lockout", unit = "", pick = Pick.FLAG,
        target = 0f, limit = 0f, worst = 1f, weight = 15, faultIds = setOf("pushup_no_lockout"),
        praise = "arms straighten at the top",
        advice = "Push all the way up before the next rep",
    )
    override val tempoCheck = loweringTempo("pushup_lowering")
    override val lowersOnTheWayOut = true
    override val phaseNames = listOf("top", "down", "bottom", "up")

    private val depthCheck = CheckSpec(
        id = "pushup_depth", label = "Elbow at the bottom", unit = "°", pick = Pick.LOWEST,
        target = BOTTOM_ELBOW_ANGLE, limit = BOTTOM_ELBOW_ANGLE, worst = 125f, weight = 40,
        faultIds = setOf("pushup_shallow"),
        praise = "chest comes all the way down",
        advice = "Go lower, until your elbows bend to a right angle",
    )
    private val lineCheck = CheckSpec(
        id = "pushup_line", label = "Body line", unit = "°", pick = Pick.LOWEST_HELD,
        target = 170f, limit = SAG_BELOW, worst = 140f, weight = 35,
        faultIds = setOf("hips_sag", "hips_high"),
        praise = "shoulders, hips and feet stay in one line",
        advice = "Brace your core so that shoulders, hips and feet stay in one straight line",
    )
    override val readyMessage = "Ready — lower your chest"
    override val outwardMessage = "Down — elbows to 90°"
    override val returnMessage = "Good depth — push up"

    private val sidePicker = StickySide()

    override fun resetMeasurement() = sidePicker.reset()

    override fun measure(pose: Pose): Measurement {
        val side = sidePicker.choose(pose) { listOf(it.shoulder, it.elbow, it.wrist, it.hip) }
            ?: return Measurement.NotReady("Whole body in frame, side-on to the camera")
        val foot = Body.footJoint(pose, side)
            ?: return Measurement.NotReady("Step back — legs out of view")

        val shoulder = pose[side.shoulder]
        val hip = pose[side.hip]
        if (Geometry.tiltFromHorizontal(shoulder, pose[foot]) > MAX_BODY_TILT) {
            return Measurement.NotReady("Get down into push-up position, side-on")
        }

        val elbowAngle = Body.elbowAngle(pose, side)
        val progress = progressBetween(elbowAngle, TOP_ELBOW_ANGLE, BOTTOM_ELBOW_ANGLE)
        val faults = when (BodyLine.check(shoulder, hip, pose[foot], SAG_BELOW, PIKE_BELOW)) {
            BodyLine.Break.SAG -> listOf(BodyLine.sagFault(side))
            BodyLine.Break.PIKE -> listOf(BodyLine.pikeFault(side))
            null -> emptyList()
        }
        val readings = listOf(
            Reading(depthCheck, elbowAngle, side.elbow),
            Reading(lineCheck, Geometry.angle(shoulder, hip, pose[foot]), side.hip),
        )
        return Measurement.Ready(progress, faults, elbowAngle, side.elbow, readings)
    }

    companion object {
        const val TOP_ELBOW_ANGLE = 150f
        const val BOTTOM_ELBOW_ANGLE = 95f
        const val MAX_BODY_TILT = 40f
        const val SAG_BELOW = 162f
        const val PIKE_BELOW = 155f
    }
}
