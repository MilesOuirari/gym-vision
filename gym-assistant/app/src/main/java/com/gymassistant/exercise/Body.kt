package com.gymassistant.exercise

import com.gymassistant.pose.Joint
import com.gymassistant.pose.Keypoint
import com.gymassistant.pose.Pose
import com.gymassistant.pose.Side
import kotlin.math.abs

/** Readings that several exercises share. */
internal object Body {

    /**
     * True when the person faces the camera (or has their back to it) rather than standing
     * side-on: the shoulders then appear wide compared with the length of the torso.
     */
    fun isFrontal(pose: Pose): Boolean {
        val joints = arrayOf(Joint.LEFT_SHOULDER, Joint.RIGHT_SHOULDER, Joint.LEFT_HIP, Joint.RIGHT_HIP)
        if (!pose.allVisible(*joints)) return false
        val shoulders = Geometry.midpoint(pose[Joint.LEFT_SHOULDER], pose[Joint.RIGHT_SHOULDER])
        val hips = Geometry.midpoint(pose[Joint.LEFT_HIP], pose[Joint.RIGHT_HIP])
        val torso = Geometry.distance(shoulders, hips)
        if (torso < 1f) return false
        val shoulderWidth = Geometry.distance(pose[Joint.LEFT_SHOULDER], pose[Joint.RIGHT_SHOULDER])
        return shoulderWidth / torso > 0.5f
    }

    /**
     * How far the torso tilts from vertical, in degrees, or null if it cannot be seen.
     * Uses both sides when they are visible and [preferred] otherwise.
     */
    fun torsoTilt(pose: Pose, preferred: Side? = null): Float? {
        val both = pose.allVisible(Joint.LEFT_SHOULDER, Joint.RIGHT_SHOULDER, Joint.LEFT_HIP, Joint.RIGHT_HIP)
        if (both) {
            val shoulders = Geometry.midpoint(pose[Joint.LEFT_SHOULDER], pose[Joint.RIGHT_SHOULDER])
            val hips = Geometry.midpoint(pose[Joint.LEFT_HIP], pose[Joint.RIGHT_HIP])
            return Geometry.tiltFromVertical(shoulders, hips)
        }
        val side = listOfNotNull(preferred, Side.LEFT, Side.RIGHT)
            .firstOrNull { pose.allVisible(it.shoulder, it.hip) } ?: return null
        return Geometry.tiltFromVertical(pose[side.shoulder], pose[side.hip])
    }

    /** The ankle if it is in view, otherwise the knee: the far end of the body line. */
    fun footJoint(pose: Pose, side: Side): Joint? = when {
        pose.isVisible(side.ankle) -> side.ankle
        pose.isVisible(side.knee) -> side.knee
        else -> null
    }

    fun elbowAngle(pose: Pose, side: Side): Float =
        Geometry.angle(pose[side.shoulder], pose[side.elbow], pose[side.wrist])

    /**
     * How far an arm is lifted away from the body, seen from the front: 0 hanging along the
     * torso, 90 level with the shoulder, 180 straight overhead. Measured from the shoulder to
     * [end] (the elbow or the wrist) against the line from the shoulders to the hips, so that
     * leaning the body does not count as lifting the arm. Needs both shoulders and both hips.
     */
    fun armLift(pose: Pose, side: Side, end: Joint): Float {
        val shoulders = Geometry.midpoint(pose[Joint.LEFT_SHOULDER], pose[Joint.RIGHT_SHOULDER])
        val hips = Geometry.midpoint(pose[Joint.LEFT_HIP], pose[Joint.RIGHT_HIP])
        val shoulder = pose[side.shoulder]
        val alongTorso = Keypoint(shoulder.x + hips.x - shoulders.x, shoulder.y + hips.y - shoulders.y, shoulder.score)
        return Geometry.angle(pose[end], shoulder, alongTorso)
    }

    /**
     * The angle at the shoulder between the ear and the hip, seen from the side: how the head
     * sits on the torso. Null when no ear is in view. Only changes of it mean anything, since
     * where it sits at rest differs from person to person.
     */
    fun headLine(pose: Pose, side: Side): Float? {
        val ear = listOf(Joint.LEFT_EAR, Joint.RIGHT_EAR)
            .filter { pose.isVisible(it) }
            .maxByOrNull { pose[it].score } ?: return null
        return Geometry.angle(pose[ear], pose[side.shoulder], pose[side.hip])
    }
}

/** Whether shoulder, hip and foot form the straight line that push-ups and planks need. */
internal object BodyLine {
    enum class Break { SAG, PIKE }

    /**
     * @param sagBelow hip angle under which a dropped hip counts as sagging
     * @param pikeBelow hip angle under which a raised hip counts as piking
     */
    fun check(shoulder: Keypoint, hip: Keypoint, foot: Keypoint, sagBelow: Float, pikeBelow: Float): Break? {
        val span = foot.x - shoulder.x
        if (abs(span) < 1f) return null
        val hipAngle = Geometry.angle(shoulder, hip, foot)
        val lineYAtHip = shoulder.y + (foot.y - shoulder.y) * (hip.x - shoulder.x) / span
        val hipBelowLine = hip.y > lineYAtHip // image y grows downward
        return when {
            hipBelowLine && hipAngle < sagBelow -> Break.SAG
            !hipBelowLine && hipAngle < pikeBelow -> Break.PIKE
            else -> null
        }
    }

    fun sagFault(side: Side) = Fault(
        id = "hips_sag",
        message = "Hips are sagging — brace your core",
        spoken = "Lift your hips",
        joints = setOf(side.shoulder, side.hip, side.knee),
    )

    fun pikeFault(side: Side) = Fault(
        id = "hips_high",
        message = "Hips too high — make one straight line",
        spoken = "Lower your hips",
        joints = setOf(side.shoulder, side.hip, side.knee),
    )
}
