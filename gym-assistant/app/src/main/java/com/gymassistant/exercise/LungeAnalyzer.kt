package com.gymassistant.exercise

import com.gymassistant.pose.Joint
import com.gymassistant.pose.Pose
import com.gymassistant.pose.Side
import kotlin.math.atan2
import kotlin.math.sign

/**
 * Lunges and split squats, seen from the side. Depth is read from the front thigh: upright when
 * standing, parallel to the floor at the bottom. The front leg is the one whose knee stays up
 * while the other knee sinks toward the floor, so stepping forward, stepping back, alternating
 * legs and staying in a split stance are all followed the same way.
 *
 * Only what a side view shows is judged: depth, how far the front knee travels over the foot,
 * and the lean of the torso. A knee falling inward cannot be seen from here.
 */
class LungeAnalyzer : RepExerciseAnalyzer(ExerciseType.LUNGE) {

    override val rangeFault = Fault(
        id = "lunge_shallow",
        message = "Too shallow — front thigh down to parallel",
        spoken = "Go deeper",
        joints = setOf(Joint.LEFT_HIP, Joint.RIGHT_HIP, Joint.LEFT_KNEE, Joint.RIGHT_KNEE),
    )
    override val returnFault = Fault(
        id = "lunge_no_lockout",
        message = "Stand all the way up between reps",
        spoken = "Stand all the way up",
        joints = setOf(Joint.LEFT_HIP, Joint.RIGHT_HIP, Joint.LEFT_KNEE, Joint.RIGHT_KNEE),
    )
    override val returnCheck = CheckSpec(
        id = "lunge_stand", label = "Standing up", unit = "", pick = Pick.FLAG,
        target = 0f, limit = 0f, worst = 1f, weight = 15, faultIds = setOf("lunge_no_lockout"),
        praise = "stands fully up between reps",
        advice = "Straighten your legs at the top before the next rep",
    )
    override val tempoCheck = loweringTempo("lunge_lowering")
    override val lowersOnTheWayOut = true
    override val phaseNames = listOf("stand", "down", "bottom", "up")

    private val depthCheck = CheckSpec(
        id = "lunge_depth", label = "Front thigh", unit = "°", pick = Pick.HIGHEST,
        target = DEEP_THIGH_ANGLE, limit = DEEP_THIGH_ANGLE, worst = 40f, weight = 35,
        faultIds = setOf("lunge_shallow"),
        praise = "front thigh reaches parallel",
        advice = "Sink lower, until your front thigh is parallel to the floor",
    )
    private val kneeCheck = CheckSpec(
        id = "lunge_knee", label = "Front shin lean", unit = "°", pick = Pick.HIGHEST_HELD,
        target = 28f, limit = MAX_SHIN_LEAN, worst = 55f, weight = 20,
        faultIds = setOf("lunge_knee_forward"),
        praise = "front knee stays over the foot",
        advice = "Take a longer step and drop straight down, so the front knee stays over the foot",
    )
    private val torsoCheck = CheckSpec(
        id = "lunge_torso", label = "Torso lean", unit = "°", pick = Pick.HIGHEST_HELD,
        target = 25f, limit = MAX_TORSO_TILT, worst = 60f, weight = 20,
        faultIds = setOf("lunge_chest_down"),
        praise = "chest stays up",
        advice = "Keep your chest up and your shoulders over your hips",
    )
    override val readyMessage = "Ready — lunge down"
    override val outwardMessage = "Down — front thigh to parallel"
    override val returnMessage = "Good depth — drive up"

    private fun kneeForward(side: Side) = Fault(
        id = "lunge_knee_forward",
        message = "Front knee too far forward — sit straight down",
        spoken = "Knee back over your foot",
        joints = setOf(side.knee, side.ankle),
    )
    private val chestDown = Fault(
        id = "lunge_chest_down",
        message = "Leaning too far forward — chest up",
        spoken = "Keep your chest up",
        joints = setOf(Joint.LEFT_SHOULDER, Joint.RIGHT_SHOULDER, Joint.LEFT_HIP, Joint.RIGHT_HIP),
    )

    override fun measure(pose: Pose): Measurement {
        val legs = Side.entries.filter { pose.allVisible(it.hip, it.knee, it.ankle) }
        if (legs.isEmpty()) return Measurement.NotReady("Step back — hips, knees and ankles in view")
        // Facing the camera, the front thigh points at the lens and its angle cannot be read.
        if (Body.isFrontal(pose)) return Measurement.NotReady("Turn side-on to the camera")

        // Image y grows downward, so the knee that stays up has the smaller y.
        val front = legs.minBy { pose[it.knee].y }
        val hip = pose[front.hip]
        val knee = pose[front.knee]
        val ankle = pose[front.ankle]

        val tilt = Body.torsoTilt(pose, front)
        if (tilt != null && tilt > MAX_UPRIGHT_TILT) return Measurement.NotReady("Stand up tall to start")

        val thighAngle = Geometry.tiltFromVertical(hip, knee)
        val progress = progressBetween(thighAngle, STANDING_THIGH_ANGLE, DEEP_THIGH_ANGLE)

        // The thigh points the way the person faces; the shin leans when the knee is ahead of the ankle.
        val forward = sign(knee.x - hip.x)
        val shinLean = (atan2((knee.x - ankle.x) * forward, ankle.y - knee.y) * RAD_TO_DEG).coerceAtLeast(0f)

        val readings = ArrayList<Reading>()
        readings += Reading(depthCheck, thighAngle, front.hip)
        readings += Reading(kneeCheck, shinLean, front.knee)
        val faults = buildList {
            if (shinLean > MAX_SHIN_LEAN) add(kneeForward(front))
            if (tilt != null) {
                readings += Reading(torsoCheck, tilt, front.shoulder)
                if (tilt > MAX_TORSO_TILT) add(chestDown)
            }
        }
        val goal = Goal(front.hip, knee.y - Geometry.distance(hip, knee) * Geometry.cosDegrees(DEEP_THIGH_ANGLE))
        return Measurement.Ready(progress, faults, Geometry.angle(hip, knee, ankle), front.knee, readings, goal)
    }

    companion object {
        /** Front thigh from vertical: a split stance at the top is still under the first of these. */
        const val STANDING_THIGH_ANGLE = 25f

        /** Counts as parallel; a little short of the true 90° to allow for the camera's angle. */
        const val DEEP_THIGH_ANGLE = 70f

        /** Front shin from vertical: beyond this the knee is clearly past the toes. */
        const val MAX_SHIN_LEAN = 40f

        /** Torso from vertical: a slight forward lean is fine, folding over the front leg is not. */
        const val MAX_TORSO_TILT = 40f

        /** A torso flatter than this belongs to someone who is not standing at all. */
        private const val MAX_UPRIGHT_TILT = 70f

        private const val RAD_TO_DEG = (180.0 / Math.PI).toFloat()
    }
}
