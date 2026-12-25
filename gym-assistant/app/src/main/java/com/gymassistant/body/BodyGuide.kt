package com.gymassistant.body

import com.gymassistant.pose.Joint
import com.gymassistant.pose.Pose
import kotlin.math.abs
import kotlin.math.hypot

/** Leads a person who is alone with the phone: stand there, a photo, arms out, turn once around. */
class BodyGuide {
    enum class Step { FIND, FRONT, ARMS, TURN, DONE }

    /** What is not right yet; the page says it in the person's language. */
    enum class Hint { NOBODY, CLOSER, BACK, CENTRE, FACE, STILL, ARMS, TURN, OK }
    enum class Shot { FRONT, SIDE, BACK }

    /** @param shot the picture to keep from this frame. A later one of the same kind replaces it. */
    class Told(val step: Step, val hint: Hint, val part: Float, val shot: Shot? = null, val widthsAt: Boolean = false)

    var step = Step.FIND
        private set
    var watch = TurnWatch()
        private set
    private var goodSince = 0L
    private var lostSince = 0L
    private var turnSince = 0L
    private var last: Pose? = null
    private var facing = 0f
    private var narrowest = 1f
    private var widest = 0f

    /** @param top where the head ends and [bottom] where the feet end, as shares of the picture's height; null when there is no outline */
    fun see(pose: Pose, top: Float?, bottom: Float?): Told {
        val ms = pose.timestampMs
        val hint = place(pose, top, bottom)
        if (hint != Hint.OK) {
            goodSince = 0
            if (lostSince == 0L) lostSince = ms
            // A short look away does not end a turn.
            if (step != Step.FIND && ms - lostSince > LOST_MS) again(if (step == Step.FRONT) Step.FIND else Step.ARMS)
            last = pose
            return Told(step, hint, part())
        }
        lostSince = 0
        val still = last?.let { moved(it, pose) < STILL } ?: false
        last = pose
        return when (step) {
            Step.FIND, Step.FRONT -> front(pose, ms, still)
            Step.ARMS -> {
                if (!armsOut(pose)) { goodSince = 0; return Told(step, Hint.ARMS, 0f) }
                if (goodSince == 0L) goodSince = ms
                if (ms - goodSince < ARMS_MS) return Told(step, Hint.ARMS, 0f)
                step = Step.TURN
                turnSince = ms
                watch = TurnWatch()
                narrowest = 1f
                widest = 0f
                Told(step, Hint.TURN, 0f, widthsAt = true)
            }
            Step.TURN -> turn(pose, ms)
            Step.DONE -> Told(step, Hint.OK, 1f)
        }
    }

    private fun front(pose: Pose, ms: Long, still: Boolean): Told {
        val wide = shoulders(pose)
        if (wide < MIN_FACING || pose[Joint.LEFT_SHOULDER].x < pose[Joint.RIGHT_SHOULDER].x || !pose.isVisible(Joint.NOSE)) {
            step = Step.FIND
            goodSince = 0
            return Told(step, Hint.FACE, 0f)
        }
        step = Step.FRONT
        if (!still) { goodSince = 0; return Told(step, Hint.STILL, 0f) }
        if (goodSince == 0L) goodSince = ms
        val held = ms - goodSince
        if (held < HOLD_MS) return Told(step, Hint.OK, held.toFloat() / HOLD_MS)
        facing = wide
        step = Step.ARMS
        goodSince = 0
        return Told(step, Hint.ARMS, 0f, Shot.FRONT)
    }

    private fun turn(pose: Pose, ms: Long): Told {
        if (ms - turnSince > TURN_LIMIT_MS) { again(Step.ARMS); return Told(step, Hint.ARMS, 0f) }
        val wide = shoulders(pose) / facing
        val phase = watch.see(ms, wide)
        var shot: Shot? = null
        if (phase == TurnWatch.Phase.SIDE && wide < narrowest) { narrowest = wide; shot = Shot.SIDE }
        if (phase == TurnWatch.Phase.BACK && wide > widest) { widest = wide; shot = Shot.BACK }
        if (watch.done) step = Step.DONE
        return Told(step, Hint.TURN, part(), shot, widthsAt = true)
    }

    private fun part() = if (step == Step.TURN || step == Step.DONE) watch.phase.ordinal / 4f else 0f

    private fun again(from: Step) {
        step = from
        goodSince = 0
        lostSince = 0
        watch = TurnWatch()
    }

    /** Whether the whole body is in the picture, big enough and in the middle. */
    private fun place(pose: Pose, top: Float?, bottom: Float?): Hint {
        val trunk = listOf(Joint.LEFT_SHOULDER, Joint.RIGHT_SHOULDER, Joint.LEFT_HIP, Joint.RIGHT_HIP)
        if (trunk.count { pose.isVisible(it) } < 3) return Hint.NOBODY
        if (top == null || bottom == null || top < EDGE || bottom > 1 - EDGE) return Hint.BACK
        if (bottom - top < MIN_TALL) return Hint.CLOSER
        val x = trunk.map { pose[it].x }.average().toFloat() / pose.imageWidth
        return if (abs(x - 0.5f) > OFF_CENTRE) Hint.CENTRE else Hint.OK
    }

    companion object {
        private const val EDGE = 0.012f
        private const val MIN_TALL = 0.5f
        private const val OFF_CENTRE = 0.2f
        private const val MIN_FACING = 0.5f
        private const val STILL = 0.02f
        private const val HOLD_MS = 3000L
        private const val ARMS_MS = 700L
        private const val LOST_MS = 2500L
        private const val TURN_LIMIT_MS = 60_000L

        /** How wide the shoulders look, compared with the length of the trunk. */
        fun shoulders(pose: Pose): Float {
            val length = trunk(pose)
            return if (length > 0) abs(pose[Joint.LEFT_SHOULDER].x - pose[Joint.RIGHT_SHOULDER].x) / length else 0f
        }

        private fun trunk(pose: Pose): Float = hypot(
            (pose[Joint.LEFT_SHOULDER].x + pose[Joint.RIGHT_SHOULDER].x - pose[Joint.LEFT_HIP].x - pose[Joint.RIGHT_HIP].x) / 2,
            (pose[Joint.LEFT_SHOULDER].y + pose[Joint.RIGHT_SHOULDER].y - pose[Joint.LEFT_HIP].y - pose[Joint.RIGHT_HIP].y) / 2,
        )

        /** Out to the sides at about the height of the shoulders, so that they hide nothing below. */
        private fun armsOut(pose: Pose): Boolean {
            val length = trunk(pose)
            return listOf(Joint.LEFT_WRIST to Joint.LEFT_SHOULDER, Joint.RIGHT_WRIST to Joint.RIGHT_SHOULDER).all { (hand, shoulder) ->
                pose[hand].y < pose[shoulder].y + 0.5f * length && abs(pose[hand].x - pose[shoulder].x) > 0.4f * length
            }
        }

        /** How far the trunk moved since the last frame, compared with its length. */
        private fun moved(from: Pose, to: Pose): Float {
            val length = trunk(to)
            if (length <= 0) return 1f
            return listOf(Joint.LEFT_SHOULDER, Joint.RIGHT_SHOULDER, Joint.LEFT_HIP, Joint.RIGHT_HIP)
                .map { hypot(from[it].x - to[it].x, from[it].y - to[it].y) }.average().toFloat() / length
        }
    }
}
