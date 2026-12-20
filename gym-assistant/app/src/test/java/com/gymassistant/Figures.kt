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

    /**
     * A lunge or split squat seen from the side, facing right, with the left leg in front.
     * @param thighAngle front thigh from vertical: 0 standing, 90 parallel to the floor
     * @param torsoTilt forward lean of the torso from vertical
     * @param shinLean how far the front knee is ahead of its ankle, as the shin's angle from vertical
     */
    fun lungeSide(
        thighAngle: Float,
        timeMs: Long,
        torsoTilt: Float = 4f + thighAngle * 0.1f,
        shinLean: Float = thighAngle * 0.15f,
        noise: Random? = null,
        hidden: Set<Joint> = emptySet(),
    ): Pose {
        val b = Builder(480, 640)
        val frontAnkle = P(300f, 600f)
        val frontKnee = frontAnkle + up(120f, shinLean)
        val hip = frontKnee + up(130f, -thighAngle)
        // The back knee sinks toward the floor behind the hips, and the back foot slides away.
        val backKnee = hip - up(130f, 5f + thighAngle * 0.25f)
        val backAnkle = backKnee - up(120f, thighAngle)
        val shoulder = hip + up(150f, torsoTilt)
        b[Side.LEFT.ankle] = frontAnkle
        b[Side.LEFT.knee] = frontKnee
        b[Side.RIGHT.ankle] = backAnkle
        b[Side.RIGHT.knee] = backKnee
        b.both(Side::hip, hip)
        b.both(Side::shoulder, shoulder)
        // Hands on the hips.
        b.both(Side::elbow, shoulder + (hip - shoulder) * 0.55f + P(-30f, 0f))
        b.both(Side::wrist, hip + P(5f, -10f))
        b[Joint.NOSE] = shoulder + up(45f, torsoTilt) + P(15f, 0f)
        return b.build(timeMs, noise, hidden)
    }

    /**
     * A deadlift or hip hinge seen from the side, facing right.
     * @param torsoAngle torso from vertical: 0 standing, 90 parallel to the floor
     * @param kneeAngle 180 with the legs straight; by default the knees soften as the hips go back
     * @param headTurn how far the head is lifted (+) or dropped (-) out of its line with the torso
     */
    fun hingeSide(
        torsoAngle: Float,
        timeMs: Long,
        kneeAngle: Float = 175f - torsoAngle * 0.4f,
        headTurn: Float = 0f,
        noise: Random? = null,
        hidden: Set<Joint> = emptySet(),
    ): Pose {
        val b = Builder(480, 640)
        val bend = 180f - kneeAngle
        val ankle = P(240f, 600f)
        val knee = ankle + up(120f, bend / 3f)
        val hip = knee + up(130f, -bend * 2f / 3f)
        val shoulder = hip + up(150f, torsoAngle)
        b.both(Side::ankle, ankle)
        b.both(Side::knee, knee)
        b.both(Side::hip, hip)
        b.both(Side::shoulder, shoulder)
        // The arms hang straight down with the weight.
        b.both(Side::elbow, shoulder + P(0f, 80f))
        b.both(Side::wrist, shoulder + P(0f, 155f))
        b[Joint.LEFT_EAR] = shoulder + up(40f, torsoAngle + 10f - headTurn)
        b[Joint.NOSE] = shoulder + up(50f, torsoAngle + 30f - headTurn)
        return b.build(timeMs, noise, hidden)
    }

    /**
     * A lateral raise seen from the front.
     * @param left how far the person's left upper arm is lifted from the body, in degrees:
     *   about 8 hanging, 90 at shoulder height
     * @param right likewise for the right arm
     * @param lean sideways tilt of the torso
     * @param shrug how much of the gap between shoulders and ears the shoulders have closed, 0..1
     */
    fun raiseFront(
        left: Float,
        right: Float,
        timeMs: Long,
        lean: Float = 0f,
        shrug: Float = 0f,
        noise: Random? = null,
        hidden: Set<Joint> = emptySet(),
    ): Pose {
        val b = Builder(480, 640)
        val hipCenter = P(240f, 420f)
        val relaxed = hipCenter + up(160f, lean)
        val head = hipCenter + up(210f, lean)
        val shoulderCenter = relaxed + (head - relaxed) * shrug
        val down = (hipCenter - relaxed).unit()
        // Facing the camera, the person's left is on the right of the image.
        for ((side, sign, lift) in listOf(Triple(Side.LEFT, 1f, left), Triple(Side.RIGHT, -1f, right))) {
            val shoulder = shoulderCenter + P(sign * 70f, 0f)
            val arm = down.rotated(-sign * lift)
            b[side.shoulder] = shoulder
            b[side.elbow] = shoulder + arm * 80f
            b[side.wrist] = shoulder + arm * 155f
            b[side.hip] = hipCenter + P(sign * 45f, 0f)
            b[side.knee] = P(240f + sign * 45f, 530f)
            b[side.ankle] = P(240f + sign * 45f, 630f)
        }
        b[Joint.LEFT_EAR] = head + P(18f, 0f)
        b[Joint.RIGHT_EAR] = head + P(-18f, 0f)
        b[Joint.NOSE] = head + P(0f, 8f)
        return b.build(timeMs, noise, hidden)
    }

    /**
     * A bent-over row seen from the side, facing right.
     * @param pull 0 with the arm hanging straight down, 1 with the elbow on the line of the back
     * @param torsoTilt torso from vertical: 90 is parallel to the floor
     */
    fun rowSide(
        pull: Float,
        timeMs: Long,
        torsoTilt: Float = 55f,
        noise: Random? = null,
        hidden: Set<Joint> = emptySet(),
    ): Pose {
        val b = Builder(480, 640)
        val hip = P(200f, 380f)
        val shoulder = hip + up(150f, torsoTilt)
        // The upper arm swings back toward the hips; the forearm keeps hanging.
        val elbow = shoulder + P(0f, 1f).rotated(pull * torsoTilt) * 90f
        b.both(Side::hip, hip)
        b.both(Side::shoulder, shoulder)
        b.both(Side::elbow, elbow)
        b.both(Side::wrist, elbow + P(0f, 80f))
        b.both(Side::knee, P(218f, 490f))
        b.both(Side::ankle, P(200f, 605f))
        b[Joint.NOSE] = shoulder + up(48f, torsoTilt + 15f)
        return b.build(timeMs, noise, hidden)
    }

    /**
     * A glute bridge seen from the side, lying with the head to the left and the feet planted.
     * @param lift 0 with the hips on the floor, 1 with shoulders, hips and knees in one line
     * @param feetOut pixels the feet are placed further from the hips than usual
     */
    fun bridgeSide(
        lift: Float,
        timeMs: Long,
        feetOut: Float = 0f,
        noise: Random? = null,
        hidden: Set<Joint> = emptySet(),
    ): Pose {
        val b = Builder(640, 480)
        val shoulder = P(180f, 400f)
        val ankle = P(445f + feetOut, 405f)
        fun hipAt(height: Float) = P(180f + kotlin.math.sqrt(150f * 150f - height * height), 400f - height)

        /** Where a 120-long thigh from [hip] meets a 110-long shin from the ankle, knee up. */
        fun kneeFor(hip: P): P {
            val toAnkle = ankle - hip
            val reach = kotlin.math.hypot(toAnkle.x, toAnkle.y)
            if (reach >= 230f) return hip + toAnkle.unit() * 120f
            val along = (120f * 120f - 110f * 110f + reach * reach) / (2f * reach)
            val off = kotlin.math.sqrt((120f * 120f - along * along).coerceAtLeast(0f))
            val foot = hip + toAnkle.unit() * along
            val side = P(toAnkle.y, -toAnkle.x).unit() * off
            return if ((foot + side).y < (foot - side).y) foot + side else foot - side
        }

        /** How far the hip is below the line from shoulder to knee. */
        fun below(height: Float): Float {
            val hip = hipAt(height)
            val knee = kneeFor(hip)
            return hip.y - (shoulder.y + (knee.y - shoulder.y) * (hip.x - shoulder.x) / (knee.x - shoulder.x))
        }
        var low = 0f
        var high = 140f
        repeat(30) {
            val middle = (low + high) / 2f
            if (below(middle) > 0f) low = middle else high = middle
        }
        val hip = hipAt(high * lift)
        b.both(Side::shoulder, shoulder)
        b.both(Side::hip, hip)
        b.both(Side::knee, kneeFor(hip))
        b.both(Side::ankle, ankle)
        // The arms lie on the floor beside the body.
        b.both(Side::elbow, shoulder + P(70f, 6f))
        b.both(Side::wrist, shoulder + P(140f, 8f))
        b[Joint.LEFT_EAR] = shoulder + P(-40f, -4f)
        b[Joint.NOSE] = shoulder + P(-50f, -22f)
        return b.build(timeMs, noise, hidden)
    }

    /**
     * A sit-up or crunch seen from the side, lying with the head to the left and the knees bent.
     * @param torsoAngle torso from the floor: 0 lying flat, 90 sitting upright
     * @param neckBend how far the head is pulled forward out of its line with the torso
     * @param footLift pixels the feet have come off the floor
     */
    fun sitUpSide(
        torsoAngle: Float,
        timeMs: Long,
        neckBend: Float = 0f,
        footLift: Float = 0f,
        noise: Random? = null,
        hidden: Set<Joint> = emptySet(),
    ): Pose {
        val b = Builder(640, 480)
        val hip = P(330f, 400f)
        // Toward the head: along the floor when lying, straight up when sitting.
        fun toward(degrees: Float) = P(-1f, 0f).rotated(degrees)
        val shoulder = hip + toward(torsoAngle) * 150f
        b.both(Side::hip, hip)
        b.both(Side::shoulder, shoulder)
        b.both(Side::knee, P(402f, 304f))
        b.both(Side::ankle, P(455f, 405f - footLift))
        // The arms are folded across the chest.
        b.both(Side::elbow, shoulder + (hip - shoulder).unit() * 55f + toward(torsoAngle + 90f) * 25f)
        b.both(Side::wrist, shoulder + (hip - shoulder).unit() * 15f + toward(torsoAngle + 90f) * 30f)
        b[Joint.LEFT_EAR] = shoulder + toward(torsoAngle + 8f + neckBend) * 40f
        b[Joint.NOSE] = shoulder + toward(torsoAngle + 32f + neckBend) * 48f
        return b.build(timeMs, noise, hidden)
    }

    /**
     * A jumping jack seen from the front.
     * @param arms 0 with the arms at the sides, 1 with the hands together overhead
     * @param feet 0 with the feet together, 1 with them jumped wide apart
     */
    fun jackFront(
        arms: Float,
        timeMs: Long,
        feet: Float = arms,
        noise: Random? = null,
        hidden: Set<Joint> = emptySet(),
    ): Pose {
        val b = Builder(480, 640)
        val hipCenter = P(240f, 400f)
        val shoulderCenter = hipCenter + up(160f, 0f)
        for ((side, sign) in listOf(Side.LEFT to 1f, Side.RIGHT to -1f)) {
            val shoulder = shoulderCenter + P(sign * 70f, 0f)
            val arm = P(0f, 1f).rotated(-sign * (8f + 167f * arms))
            val hip = hipCenter + P(sign * 45f, 0f)
            val ankle = P(240f + sign * (25f + 95f * feet), 620f)
            b[side.shoulder] = shoulder
            b[side.elbow] = shoulder + arm * 75f
            b[side.wrist] = shoulder + arm * 145f
            b[side.hip] = hip
            b[side.knee] = hip + (ankle - hip) * 0.5f
            b[side.ankle] = ankle
        }
        b[Joint.NOSE] = shoulderCenter + P(0f, -55f)
        return b.build(timeMs, noise, hidden)
    }
}
