package com.gymassistant

import com.gymassistant.pose.Joint
import com.gymassistant.pose.Keypoint
import com.gymassistant.pose.Pose
import com.gymassistant.pose.Side
import kotlin.math.PI
import kotlin.math.cos
import kotlin.math.sin
import kotlin.random.Random

/** Stick figures with known joint angles, standing in for what the pose model would see. */
object Figures {
    private data class P(val x: Float, val y: Float) {
        operator fun plus(o: P) = P(x + o.x, y + o.y)
        operator fun minus(o: P) = P(x - o.x, y - o.y)
        operator fun times(k: Float) = P(x * k, y * k)
        fun rotated(degrees: Float): P {
            val a = rad(degrees)
            return P(x * cos(a) - y * sin(a), x * sin(a) + y * cos(a))
        }
        fun unit(): P {
            val length = kotlin.math.hypot(x, y)
            return P(x / length, y / length)
        }
    }

    private fun rad(degrees: Float) = (degrees * PI / 180.0).toFloat()

    /** Straight up is -y in image coordinates. [degreesFromUp] tilts toward +x. */
    private fun up(length: Float, degreesFromUp: Float) =
        P(length * sin(rad(degreesFromUp)), -length * cos(rad(degreesFromUp)))

    private class Builder(val width: Int, val height: Int) {
        val points = HashMap<Joint, P>()
        operator fun set(joint: Joint, p: P) {
            points[joint] = p
        }

        /** Places a joint identically on both sides, as a side view shows it. */
        fun both(pick: (Side) -> Joint, p: P) {
            points[pick(Side.LEFT)] = p
            points[pick(Side.RIGHT)] = P(p.x + 2f, p.y + 1f)
        }

        fun build(timeMs: Long, noise: Random?, hidden: Set<Joint>): Pose {
            val keypoints = Joint.entries.map { joint ->
                val p = points[joint]
                if (p == null || joint in hidden) {
                    Keypoint(0f, 0f, 0.05f)
                } else {
                    val dx = noise?.let { (it.nextFloat() - 0.5f) * 3f } ?: 0f
                    val dy = noise?.let { (it.nextFloat() - 0.5f) * 3f } ?: 0f
                    Keypoint(p.x + dx, p.y + dy, 0.9f)
                }
            }
            return Pose(keypoints, width, height, timeMs)
        }
    }

    /**
     * A squat seen from the side.
     * @param thighAngle thigh from vertical: 0 standing, 90 parallel to the floor
     * @param torsoTilt forward lean of the torso from vertical
     */
    fun squatSide(
        thighAngle: Float,
        timeMs: Long,
        torsoTilt: Float = thighAngle * 0.4f,
        noise: Random? = null,
        hidden: Set<Joint> = emptySet(),
    ): Pose {
        val b = Builder(480, 640)
        val shinLean = minOf(thighAngle * 0.35f, 30f)
        val ankle = P(240f, 600f)
        val knee = ankle + up(120f, shinLean)
        val hip = knee + up(130f, -thighAngle)
        val shoulder = hip + up(150f, torsoTilt)
        b.both(Side::ankle, ankle)
        b.both(Side::knee, knee)
        b.both(Side::hip, hip)
        b.both(Side::shoulder, shoulder)
        b.both(Side::elbow, shoulder + P(45f, 25f))
        b.both(Side::wrist, shoulder + P(95f, 15f))
        b[Joint.NOSE] = shoulder + up(45f, torsoTilt) + P(15f, 0f)
        return b.build(timeMs, noise, hidden)
    }

    /**
     * A squat seen from the front.
     * @param kneeSpread knee gap as a multiple of the ankle gap; below about 0.7 the knees cave in
     */
    fun squatFront(thighAngle: Float, timeMs: Long, kneeSpread: Float = 1.15f, noise: Random? = null): Pose {
        val b = Builder(480, 640)
        val shinLean = minOf(thighAngle * 0.35f, 30f)
        val ankleY = 600f
        val kneeY = ankleY - 120f * cos(rad(shinLean))
        val hipY = kneeY - 130f * cos(rad(thighAngle))
        val shoulderY = hipY - 150f * cos(rad(thighAngle * 0.4f))
        // Facing the camera, the person's left is on the right of the image.
        for ((side, sign) in listOf(Side.LEFT to 1f, Side.RIGHT to -1f)) {
            b[side.ankle] = P(240f + sign * 60f, ankleY)
            b[side.knee] = P(240f + sign * 60f * kneeSpread, kneeY)
            b[side.hip] = P(240f + sign * 45f, hipY)
            b[side.shoulder] = P(240f + sign * 80f, shoulderY)
            b[side.elbow] = P(240f + sign * 95f, shoulderY + 70f)
            b[side.wrist] = P(240f + sign * 70f, shoulderY + 20f)
        }
        b[Joint.NOSE] = P(240f, shoulderY - 50f)
        return b.build(timeMs, noise, emptySet())
    }

    /**
     * A push-up (or, with straight arms, a plank) seen from the side, head to the left.
     * @param hipOffset pixels the hip sits below (+) or above (-) the shoulder-ankle line
     */
    fun pushUpSide(
        elbowAngle: Float,
        timeMs: Long,
        hipOffset: Float = 0f,
        noise: Random? = null,
        hidden: Set<Joint> = emptySet(),
    ): Pose {
        val b = Builder(640, 480)
        val upperArm = 70f
        val wrist = P(200f, 420f)
        val reach = 2f * upperArm * sin(rad(elbowAngle / 2f))
        val shoulder = P(200f, 420f - reach)
        val elbow = P(200f + upperArm * cos(rad(elbowAngle / 2f)), 420f - reach / 2f)
        val ankle = P(520f, 410f)
        val hip = shoulder + (ankle - shoulder) * 0.55f + P(0f, hipOffset)
        val knee = hip + (ankle - hip) * 0.5f
        b.both(Side::wrist, wrist)
        b.both(Side::elbow, elbow)
        b.both(Side::shoulder, shoulder)
        b.both(Side::hip, hip)
        b.both(Side::knee, knee)
        b.both(Side::ankle, ankle)
        b[Joint.NOSE] = shoulder + P(-45f, -5f)
        return b.build(timeMs, noise, hidden)
    }

    /**
     * A standing curl seen from the side, facing right.
     * @param elbowAngle 180 with the arm straight down, about 40 fully curled
     * @param upperArmSwing how far the upper arm has swung forward off the torso
     */
    fun curlSide(
        elbowAngle: Float,
        timeMs: Long,
        upperArmSwing: Float = 6f,
        torsoTilt: Float = 2f,
        noise: Random? = null,
    ): Pose {
        val b = Builder(480, 640)
        val hip = P(240f, 400f)
        val shoulder = hip + up(150f, torsoTilt)
        val torsoDown = (hip - shoulder).unit()
        val upperArm = torsoDown.rotated(-upperArmSwing)
        val elbow = shoulder + upperArm * 90f
        val forearm = (upperArm * -1f).rotated(elbowAngle)
        val wrist = elbow + forearm * 80f
        b.both(Side::hip, hip)
        b.both(Side::shoulder, shoulder)
        b.both(Side::elbow, elbow)
        b.both(Side::wrist, wrist)
        b.both(Side::knee, P(242f, 510f))
        b.both(Side::ankle, P(240f, 620f))
        b[Joint.NOSE] = shoulder + up(50f, torsoTilt) + P(12f, 0f)
        return b.build(timeMs, noise, emptySet())
    }

    /**
     * A boxer seen from the side, facing right, throwing a straight punch with the left hand.
     * @param elbowAngle of the punching arm: about 45 in the guard, 170 at full reach
     * @param guardElbowAngle of the other arm: 45 with the fist at the chin; larger lets it sink
     * @param guardSwing how far the other upper arm hangs forward of vertical
     * @param punchSwing the same for the punching arm; by default it rises to horizontal as the
     *   arm straightens
     */
    fun punchSide(
        elbowAngle: Float,
        timeMs: Long,
        guardElbowAngle: Float = 45f,
        guardSwing: Float = 20f,
        torsoTilt: Float = 4f,
        punchSwing: Float? = null,
        noise: Random? = null,
        hidden: Set<Joint> = emptySet(),
    ): Pose {
        val b = Builder(480, 640)
        val hip = P(200f, 420f)
        val shoulder = hip + up(150f, torsoTilt)
        // The arms are aimed at the target, whichever way the body leans.
        val down = P(0f, 1f)
        fun arm(side: Side, angle: Float, swing: Float) {
            val upperArm = down.rotated(-swing)
            val elbow = shoulder + upperArm * 90f
            val wrist = elbow + (upperArm * -1f).rotated(angle) * 80f
            b[side.elbow] = elbow
            b[side.wrist] = wrist
        }
        // The upper arm swings up to horizontal as the punching arm straightens.
        val reach = ((elbowAngle - 45f) / 125f).coerceIn(0f, 1f)
        arm(Side.LEFT, elbowAngle, punchSwing ?: (20f + 70f * reach))
        arm(Side.RIGHT, guardElbowAngle, guardSwing)
        b.both(Side::hip, hip)
        b.both(Side::shoulder, shoulder)
        b.both(Side::knee, P(205f, 520f))
        b.both(Side::ankle, P(200f, 625f))
        b[Joint.NOSE] = shoulder + up(50f, torsoTilt) + P(12f, 0f)
        return b.build(timeMs, noise, hidden)
    }

    /**
     * An overhead press seen from the front.
     * @param left how far the person's left arm is pressed: 0 racked at the shoulder, 1 locked out
     * @param right likewise for the right arm; null with [left] null means arms hanging down
     */
    fun pressFront(left: Float?, right: Float?, timeMs: Long, lean: Float = 0f, noise: Random? = null): Pose {
        val b = Builder(480, 640)
        val hipCenter = P(240f, 420f)
        val shoulderCenter = hipCenter + up(160f, lean)
        for ((side, sign, press) in listOf(Triple(Side.LEFT, 1f, left), Triple(Side.RIGHT, -1f, right))) {
            val shoulder = shoulderCenter + P(sign * 70f, 0f)
            b[side.shoulder] = shoulder
            b[side.hip] = hipCenter + P(sign * 45f, 0f)
            b[side.knee] = P(240f + sign * 45f, 530f)
            b[side.ankle] = P(240f + sign * 45f, 630f)
            if (press == null) {
                b[side.elbow] = shoulder + P(sign * 10f, 80f)
                b[side.wrist] = shoulder + P(sign * 10f, 155f)
            } else {
                val upperArmFromUp = 100f - 90f * press
                val forearmFromUp = 10f * press
                val elbow = shoulder + up(80f, sign * upperArmFromUp)
                b[side.elbow] = elbow
                b[side.wrist] = elbow + up(75f, sign * forearmFromUp)
            }
        }
        b[Joint.NOSE] = shoulderCenter + up(55f, lean)
        return b.build(timeMs, noise, emptySet())
    }
}
