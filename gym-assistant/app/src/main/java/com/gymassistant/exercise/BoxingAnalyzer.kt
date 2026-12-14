package com.gymassistant.exercise

import com.gymassistant.pose.Joint
import com.gymassistant.pose.Pose
import com.gymassistant.pose.Side
import kotlin.math.abs

/**
 * Straight punches (jab or cross) seen from the side: the arm reaches full extension, the hand
 * comes back to the guard, the other hand stays up, and the body does not tip after the punch.
 *
 * A punch is one repetition: out from the guard and back. Either hand may punch; the arm that is
 * further extended is the one being judged, and the other is the guard hand.
 */
class BoxingAnalyzer : RepExerciseAnalyzer(ExerciseType.BOXING) {

    override val rangeFault = Fault(
        id = "punch_short",
        message = "Punch through — straighten your arm",
        spoken = "Reach all the way",
        joints = setOf(Joint.LEFT_ELBOW, Joint.RIGHT_ELBOW, Joint.LEFT_WRIST, Joint.RIGHT_WRIST),
    )
    override val returnFault = Fault(
        id = "punch_no_return",
        message = "Bring your hand back to your chin",
        spoken = "Back to your guard",
        joints = setOf(Joint.LEFT_WRIST, Joint.RIGHT_WRIST),
    )
    override val returnCheck = CheckSpec(
        id = "punch_return", label = "Back to guard", unit = "", pick = Pick.FLAG,
        target = 0f, limit = 0f, worst = 1f, weight = 20, faultIds = setOf("punch_no_return"),
        praise = "hand comes back to the guard after every punch",
        advice = "Snap the hand straight back to your chin before the next punch",
    )

    /** The strike is the "out" half, and here quicker is better. */
    override val tempoCheck = CheckSpec(
        id = "punch_strike_time", label = "Strike time", unit = "s", pick = Pick.TIMING,
        target = 0.35f, limit = 0.6f, worst = 1.0f, weight = 10, advisory = true,
        praise = "the hand leaves the guard fast",
        advice = "Punch faster: let the hand snap out from the guard without winding up",
        decimals = 2,
    )
    override val lowersOnTheWayOut = true
    override val phaseNames = listOf("guard", "punch", "reach", "back")

    private val extensionCheck = CheckSpec(
        id = "punch_extension", label = "Arm at full reach", unit = "°", pick = Pick.HIGHEST,
        target = EXTENDED_ELBOW_ANGLE, limit = EXTENDED_ELBOW_ANGLE, worst = 115f, weight = 35,
        faultIds = setOf("punch_short"),
        praise = "arm straightens at the end of the punch",
        advice = "Punch through the target until the arm is almost straight",
    )
    private val guardCheck = CheckSpec(
        id = "punch_guard", label = "Guard hand drop", unit = "%", pick = Pick.HIGHEST_HELD,
        target = 15f, limit = MAX_GUARD_DROP, worst = 80f, weight = 20,
        faultIds = setOf("punch_guard_down"),
        praise = "the other hand stays up by the chin",
        advice = "Keep the other hand glued to your chin while you punch",
    )
    private val leanCheck = CheckSpec(
        id = "punch_lean", label = "Body lean", unit = "°", pick = Pick.HIGHEST_HELD,
        target = 12f, limit = MAX_LEAN, worst = 45f, weight = 15,
        faultIds = setOf("punch_overreach"),
        praise = "body stays balanced behind the punch",
        advice = "Step closer rather than leaning: keep your weight between your feet",
    )

    override val readyMessage = "Guard up — punch"
    override val outwardMessage = "Punch — reach all the way"
    override val returnMessage = "Good — snap it back to your guard"

    /** A punch is over in a few camera frames, so everything is timed much more tightly. */
    override fun trackerConfig() = RepTracker.Config(faultHoldMs = 100, minRepMs = 120)

    /** The torso's tilt in the guard, to tell overreaching from a natural stance. */
    private var restTilt: Float? = null

    override fun resetMeasurement() {
        restTilt = null
    }

    override fun measure(pose: Pose): Measurement {
        val arms = Side.entries.filter { pose.allVisible(it.shoulder, it.elbow, it.wrist) }
        if (arms.isEmpty()) return Measurement.NotReady("Shoulders, elbows and wrists in view")

        // An arm hanging by the side is as straight as a punch, so only raised hands can punch.
        val raised = arms.filter { handDrop(pose, it) < RAISED_BELOW }
        if (raised.isEmpty()) return Measurement.NotReady("Hands up in your guard")

        val side = raised.maxBy { Body.elbowAngle(pose, it) }
        val elbowAngle = Body.elbowAngle(pose, side)
        val progress = progressBetween(elbowAngle, GUARD_ELBOW_ANGLE, EXTENDED_ELBOW_ANGLE)

        val tilt = Body.torsoTilt(pose, side)
        if (tilt != null && progress < 0.15f) {
            restTilt = restTilt?.let { it + (tilt - it) * 0.1f } ?: tilt
        }

        val readings = ArrayList<Reading>()
        readings += Reading(extensionCheck, elbowAngle, side.elbow)
        val faults = buildList {
            val guardSide = arms.firstOrNull { it != side }
            if (guardSide != null) {
                val drop = (handDrop(pose, guardSide) * 100f).coerceAtLeast(0f)
                readings += Reading(guardCheck, drop, guardSide.wrist)
                if (drop > MAX_GUARD_DROP) add(guardDown(guardSide))
            }
            val rest = restTilt
            if (tilt != null && rest != null) {
                readings += Reading(leanCheck, abs(tilt - rest), side.hip.takeIf { pose.isVisible(it) } ?: side.shoulder)
                if (abs(tilt - rest) > MAX_LEAN) add(overreach)
            }
        }
        return Measurement.Ready(progress, faults, elbowAngle, side.elbow, readings)
    }

    /**
     * How far the hand hangs below the shoulder, as a share of the arm's length: 0 or less with
     * the fist at shoulder height or above, about 1 with the arm hanging straight down.
     */
    private fun handDrop(pose: Pose, side: Side): Float {
        val shoulder = pose[side.shoulder]
        val elbow = pose[side.elbow]
        val wrist = pose[side.wrist]
        val armLength = Geometry.distance(shoulder, elbow) + Geometry.distance(elbow, wrist)
        if (armLength < 1f) return 0f
        return (wrist.y - shoulder.y) / armLength
    }

    private fun guardDown(side: Side) = Fault(
        id = "punch_guard_down",
        message = "Other hand up — protect your chin",
        spoken = "Keep your guard up",
        joints = setOf(side.elbow, side.wrist),
    )

    private val overreach = Fault(
        id = "punch_overreach",
        message = "Don't lean into it — stay balanced",
        spoken = "Don't overreach",
        joints = setOf(Joint.LEFT_SHOULDER, Joint.RIGHT_SHOULDER, Joint.LEFT_HIP, Joint.RIGHT_HIP),
    )

    companion object {
        /** Elbow angle taken as the guard: a loose guard is still well under this. */
        const val GUARD_ELBOW_ANGLE = 95f
        const val EXTENDED_ELBOW_ANGLE = 150f

        /** A hand lower than this share of the arm's length below the shoulder is not "up". */
        const val RAISED_BELOW = 0.45f
        const val MAX_GUARD_DROP = 35f
        const val MAX_LEAN = 25f
    }
}
