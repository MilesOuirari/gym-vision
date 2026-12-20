package com.gymassistant.exercise

import com.gymassistant.pose.Joint
import com.gymassistant.pose.Pose
import com.gymassistant.pose.Side
import kotlin.math.abs
import kotlin.math.max

/**
 * Jumping jacks, seen from the front. One repetition is a jump out and back: the arms swing
 * from the sides to overhead while the feet jump apart, and everything comes back together.
 *
 * The arms drive the count, since they travel furthest and are seen best. The feet are judged
 * by how wide they got while the arms were up. Rhythm is judged by how quickly each jump goes
 * out; whether the pace holds over the set is noted in the set report.
 */
class JumpingJackAnalyzer : RepExerciseAnalyzer(ExerciseType.JUMPING_JACK) {

    override val rangeFault = Fault(
        id = "jack_arms_low",
        message = "Arms all the way up — hands above your head",
        spoken = "Arms all the way up",
        joints = setOf(Joint.LEFT_ELBOW, Joint.RIGHT_ELBOW, Joint.LEFT_WRIST, Joint.RIGHT_WRIST),
    )
    override val returnFault = Fault(
        id = "jack_no_return",
        message = "Arms down to your sides between jumps",
        spoken = "Arms all the way down",
        joints = setOf(Joint.LEFT_ELBOW, Joint.RIGHT_ELBOW, Joint.LEFT_WRIST, Joint.RIGHT_WRIST),
    )
    override val returnCheck = CheckSpec(
        id = "jack_return", label = "Back together", unit = "", pick = Pick.FLAG,
        target = 0f, limit = 0f, worst = 1f, weight = 15, faultIds = setOf("jack_no_return"),
        praise = "arms come back to the sides after every jump",
        advice = "Bring your arms all the way down to your sides between jumps",
    )

    /** The jump out is the timed half, and a jumping jack should bounce rather than crawl. */
    override val tempoCheck = CheckSpec(
        id = "jack_jump_time", label = "Jump time", unit = "s", pick = Pick.TIMING,
        target = 0.6f, limit = 0.9f, worst = 1.4f, weight = 10, advisory = true,
        praise = "keeps a brisk, bouncing rhythm",
        advice = "Keep a steady bounce: jump out and back without pausing",
        decimals = 2,
    )
    override val lowersOnTheWayOut = true
    override val phaseNames = listOf("together", "out", "wide", "in")

    private val armsCheck = CheckSpec(
        id = "jack_arms", label = "Arms overhead", unit = "°", pick = Pick.HIGHEST,
        target = OVERHEAD_ARM_ANGLE, limit = OVERHEAD_ARM_ANGLE, worst = 100f, weight = 40,
        faultIds = setOf("jack_arms_low"),
        praise = "hands reach overhead",
        advice = "Swing your arms all the way up until your hands are above your head",
    )
    private val feetCheck = CheckSpec(
        id = "jack_feet", label = "Feet apart", unit = "%", pick = Pick.HIGHEST,
        target = FEET_APART, limit = FEET_APART, worst = 60f, weight = 35,
        faultIds = setOf("jack_feet_narrow"),
        praise = "feet land wider than the shoulders",
        advice = "Jump your feet out wider than your shoulders",
    )
    override val readyMessage = "Ready — jump"
    override val outwardMessage = "Out — arms up, feet wide"
    override val returnMessage = "Good — back together"

    private val feetNarrow = Fault(
        id = "jack_feet_narrow",
        message = "Feet wider — jump them apart",
        spoken = "Jump your feet wider",
        joints = setOf(Joint.LEFT_ANKLE, Joint.RIGHT_ANKLE),
    )

    /**
     * A jump is over in half a second, so everything is timed more tightly. The one fault here
     * is worked out from the whole jump rather than read off a single jittery frame, so it
     * needs to be seen for no longer than it takes to be sure the arms are on their way down.
     */
    override fun trackerConfig() = RepTracker.Config(faultHoldMs = 60, minRepMs = 250)

    /** The widest the feet have been in the repetition in progress. */
    private var widestFeet = 0f
    private var lastPeak = 0f
    private var feetSeenMs = -1L

    override fun resetMeasurement() {
        widestFeet = 0f
        lastPeak = 0f
        feetSeenMs = -1L
    }

    override fun measure(pose: Pose): Measurement {
        if (!pose.allVisible(Joint.LEFT_SHOULDER, Joint.RIGHT_SHOULDER, Joint.LEFT_HIP, Joint.RIGHT_HIP)) {
            return Measurement.NotReady("Whole body in view, facing the camera")
        }
        // Side-on, the arms and legs swing toward the lens and their spread cannot be read.
        if (!Body.isFrontal(pose)) return Measurement.NotReady("Turn to face the camera")
        // The hand says where the arm is; the elbow has to do when the hand is out of the picture.
        val arms = Side.entries.mapNotNull { side ->
            listOf(side.wrist, side.elbow).firstOrNull { pose.isVisible(it) }?.let { side to it }
        }
        if (arms.isEmpty()) return Measurement.NotReady("Step back — arms in view")
        val feetInView = pose.allVisible(Joint.LEFT_ANKLE, Joint.RIGHT_ANKLE)
        if (feetInView) feetSeenMs = pose.timestampMs
        // Feet that drop out of sight for the length of a jump are left out of it; feet that
        // have not been seen for longer are out of the picture.
        val feetLost = feetSeenMs < 0 || pose.timestampMs - feetSeenMs > FEET_LOST_MS
        if (feetLost && !tracker.inRep) return Measurement.NotReady("Step back — feet in view")

        val armAngle = arms.map { (side, end) -> Body.armLift(pose, side, end) }.average().toFloat()
        val progress = progressBetween(armAngle, ARMS_DOWN_ANGLE, OVERHEAD_ARM_ANGLE)

        // The tracker still holds the last frame: a lower peak means a new repetition has begun.
        if (!tracker.inRep || tracker.peak < lastPeak) widestFeet = 0f
        lastPeak = if (tracker.inRep) tracker.peak else 0f

        val (angleSide, angleEnd) = arms.maxBy { (_, end) -> pose[end].score }
        val readings = ArrayList<Reading>()
        readings += Reading(armsCheck, armAngle, angleEnd)
        val faults = buildList {
            if (feetInView) {
                val shoulderWidth = Geometry.distance(pose[Joint.LEFT_SHOULDER], pose[Joint.RIGHT_SHOULDER])
                val spread = abs(pose[Joint.LEFT_ANKLE].x - pose[Joint.RIGHT_ANKLE].x) / shoulderWidth * 100f
                widestFeet = max(widestFeet, spread)
                readings += Reading(feetCheck, spread, Joint.LEFT_ANKLE)
                // Only once the arms are on their way down is it known how wide the feet got.
                if (tracker.inRep && !tracker.nearPeak(progress) && widestFeet < FEET_APART) add(feetNarrow)
            }
        }
        return Measurement.Ready(progress, faults, armAngle, angleSide.shoulder, readings)
    }

    companion object {
        /** Arm away from the torso: arms at the sides are under the first of these. */
        const val ARMS_DOWN_ANGLE = 30f

        /** From here the hands are above the head, whether or not they touch. */
        const val OVERHEAD_ARM_ANGLE = 150f

        /** Gap between the ankles, in percent of the shoulders' width, that counts as feet apart. */
        const val FEET_APART = 120f

        /** How long the feet may go unseen before the person is asked to step back. */
        private const val FEET_LOST_MS = 1000L
    }
}
