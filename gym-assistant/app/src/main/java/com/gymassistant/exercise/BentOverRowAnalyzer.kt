package com.gymassistant.exercise

import com.gymassistant.pose.Joint
import com.gymassistant.pose.Pose
import com.gymassistant.pose.Side
import kotlin.math.abs
import kotlin.math.max

/**
 * Bent-over rows, seen from the side. The torso is hinged forward and stays there; the arm
 * hangs straight down and the elbow is pulled up to the line of the back.
 *
 * Progress is how far the upper arm has swung from hanging toward that line. It is measured
 * against the torso rather than against the floor, so standing up to meet the weight does not
 * pass for pulling it higher: that shows up as the torso moving instead.
 */
class BentOverRowAnalyzer : RepExerciseAnalyzer(ExerciseType.BENT_OVER_ROW) {

    override val rangeFault = Fault(
        id = "row_short",
        message = "Pull higher — elbows up to your back",
        spoken = "Pull higher",
        joints = setOf(Joint.LEFT_SHOULDER, Joint.RIGHT_SHOULDER, Joint.LEFT_ELBOW, Joint.RIGHT_ELBOW),
    )
    override val returnFault = Fault(
        id = "row_no_return",
        message = "Lower all the way — let your arms hang straight",
        spoken = "Lower all the way down",
        joints = setOf(Joint.LEFT_ELBOW, Joint.RIGHT_ELBOW, Joint.LEFT_WRIST, Joint.RIGHT_WRIST),
    )
    override val returnCheck = CheckSpec(
        id = "row_return", label = "Full stretch", unit = "", pick = Pick.FLAG,
        target = 0f, limit = 0f, worst = 1f, weight = 15, faultIds = setOf("row_no_return"),
        praise = "arms hang straight at the bottom",
        advice = "Let your arms hang straight before the next pull",
    )
    override val tempoCheck = loweringTempo("row_lowering")
    override val lowersOnTheWayOut = false
    override val phaseNames = listOf("hang", "pull", "top", "lower")

    private val pullCheck = CheckSpec(
        id = "row_pull", label = "Elbow below the back", unit = "°", pick = Pick.LOWEST,
        target = TOP_ARM_ANGLE, limit = TOP_ARM_ANGLE, worst = 50f, weight = 35,
        faultIds = setOf("row_short"),
        praise = "elbows come up to the line of the back",
        advice = "Pull your elbows up and back until they are level with your back",
    )
    private val torsoCheck = CheckSpec(
        id = "row_torso", label = "Torso angle", unit = "°", pick = Pick.LOWEST_HELD,
        target = 45f, limit = MIN_TORSO_TILT, worst = 15f, weight = 20,
        faultIds = setOf("row_upright"),
        praise = "torso stays hinged forward",
        advice = "Hinge further forward at the hips, with your chest toward the floor",
    )
    private val swingCheck = CheckSpec(
        id = "row_swing", label = "Torso movement", unit = "°", pick = Pick.HIGHEST_HELD,
        target = 8f, limit = MAX_TORSO_SWING, worst = 30f, weight = 20,
        faultIds = setOf("row_swing"),
        praise = "back stays still while the arms pull",
        advice = "Hold your torso still and pull with your arms; use less weight if you have to heave",
    )
    override val readyMessage = "Ready — pull your elbows up"
    override val outwardMessage = "Up — elbows to your back"
    override val returnMessage = "Good pull — lower slowly"

    private fun upright(side: Side) = Fault(
        id = "row_upright",
        message = "Too upright — chest toward the floor",
        spoken = "Bend further forward",
        joints = setOf(side.shoulder, side.hip),
    )
    private fun swinging(side: Side) = Fault(
        id = "row_swing",
        message = "Don't heave — keep your back still",
        spoken = "Keep your back still",
        joints = setOf(side.shoulder, side.hip),
    )

    private val sidePicker = StickySide()
    private val backWatch = BackWatch("row", "pull")
    override val readsBack get() = true

    /** The torso's tilt while the arms hang, to tell heaving from the chosen position. */
    private var restTilt: Float? = null

    override fun resetMeasurement() {
        sidePicker.reset()
        backWatch.reset()
        restTilt = null
    }

    override fun measure(pose: Pose): Measurement {
        // Facing the camera, the elbow is pulled straight away from the lens.
        if (Body.isFrontal(pose)) return Measurement.NotReady("Turn side-on to the camera")
        val side = sidePicker.choose(pose) { listOf(it.shoulder, it.elbow, it.hip) }
            ?: return Measurement.NotReady("Upper body and arm in frame, side-on to the camera")
        val shoulder = pose[side.shoulder]
        val elbow = pose[side.elbow]
        val hip = pose[side.hip]

        val torsoTilt = Geometry.tiltFromVertical(shoulder, hip)
        if (torsoTilt < READY_TORSO_TILT || shoulder.y > hip.y) {
            return Measurement.NotReady("Hinge forward — chest toward the floor")
        }

        // Positive while the elbow is under the line of the back, negative once it is above it.
        val lineYAtElbow = shoulder.y + (hip.y - shoulder.y) * (elbow.x - shoulder.x) / (hip.x - shoulder.x)
        val armToTorso = Geometry.angle(elbow, shoulder, hip)
        val armAngle = if (elbow.y >= lineYAtElbow) armToTorso else -armToTorso
        // An arm that hangs straight down makes the same angle with the back as the back does
        // with the vertical; from there it has to travel to the back.
        val pullRange = max(torsoTilt - TOP_ARM_ANGLE, MIN_PULL_RANGE)
        val progress = ((torsoTilt - armAngle) / pullRange).coerceIn(-0.5f, 1.5f)

        if (progress < 0.15f) {
            restTilt = restTilt?.let { it + (torsoTilt - it) * 0.1f } ?: torsoTilt
        }

        val readings = ArrayList<Reading>()
        readings += Reading(pullCheck, armAngle.coerceAtLeast(0f), side.elbow)
        readings += Reading(torsoCheck, torsoTilt, side.hip)
        // Hanging in the hinge is not standing: the zero is the plain neutral back.
        val back = backWatch.look(pose, side, atRest = false)
        val faults = buildList {
            if (back != null) {
                readings += back.first
                back.second?.let { add(it) }
            }
            if (torsoTilt < MIN_TORSO_TILT) add(upright(side))
            val rest = restTilt
            if (rest != null) {
                readings += Reading(swingCheck, abs(torsoTilt - rest), side.shoulder)
                if (abs(torsoTilt - rest) > MAX_TORSO_SWING) add(swinging(side))
            }
        }
        val elbowAngle = if (pose.isVisible(side.wrist)) Body.elbowAngle(pose, side) else null
        return Measurement.Ready(progress, faults, elbowAngle, if (elbowAngle != null) side.elbow else null, readings)
    }

    companion object {
        /** Upper arm below the line of the back at the top; under this the elbow is level with it. */
        const val TOP_ARM_ANGLE = 20f

        /** Torso from vertical: more upright than this and the row turns into a shrug. */
        const val MIN_TORSO_TILT = 30f

        /** Degrees the torso may rise or drop from where it was with the arms hanging. */
        const val MAX_TORSO_SWING = 15f

        /** More upright than this is standing, not a row position. */
        private const val READY_TORSO_TILT = 20f

        /** The least swing of the arm that counts as a full pull, however upright the torso. */
        private const val MIN_PULL_RANGE = 20f
    }
}
