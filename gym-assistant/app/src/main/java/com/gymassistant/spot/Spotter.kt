package com.gymassistant.spot

import com.gymassistant.exercise.ExerciseType
import com.gymassistant.exercise.Feedback
import com.gymassistant.exercise.Phase
import com.gymassistant.exercise.RepResult
import com.gymassistant.exercise.Stage
import com.gymassistant.pose.Pose
import kotlin.math.max
import kotlin.math.min

/** What a spotter would say about the set as it stands, from nothing to the urgent. */
enum class Call {
    /** Nothing to say but the count. */
    GO_ON,
    /** The first repetitions, fast ones. */
    STRONG,
    /** Clearly slower than the best one; still some left. */
    SLOWING,
    TWO_MORE,
    ONE_MORE,
    /** The set is done: enough repetitions, or as many as should be. */
    RACK,
    /** Done because the form goes while the speed goes. */
    RACK_FORM,
    /** The weight hangs on the way up. Said while it happens. */
    PUSH,
    /** It is going down again: the set is over. */
    LET_DOWN,
}

/** The set as the spotter sees it. */
data class Spot(
    /** Mean speed of each lift in m/s (with an average height when the person's is not known), in the order of the repetitions. */
    val speeds: List<Float?>,
    /** Whether the metres are real ones. */
    val scaled: Boolean,
    /** The speed at which nothing is left. */
    val limit: Float,
    val left: Left?,
    val call: Call,
    /** Counts the calls, so that the same one twice can be told from one that is still standing. */
    val callNo: Int = 0,
    /** The lift in progress takes long. */
    val hanging: Boolean = false,
    /** The set ended in a lift that did not go up. */
    val failed: Boolean = false,
    /** False when it is known that there is no weight to rack. */
    val loaded: Boolean = true,
    /** The way of the weight in the repetition in progress: x, y, x, y … in pixels of the picture. */
    val trail: FloatArray = NOTHING,
) {
    val best: Float? get() = speeds.filterNotNull().maxOrNull()
    val last: Float? get() = speeds.lastOrNull()
    /** How much slower the last one was than the best, 0..1. */
    val lost: Float
        get() {
            val best = best ?: return 0f
            return (1f - (last ?: return 0f) / best).coerceIn(0f, 1f)
        }

    companion object { private val NOTHING = FloatArray(0) }
}

/**
 * Watches a heavy set next to the analyzer: the analyzer says how a repetition was done, the
 * spotter how much it cost, and when to stop. It cannot hold the bar.
 */
class Spotter(private val type: ExerciseType, @Volatile var setup: SpotSetup = SpotSetup()) {
    private val track = BarTrack(type)
    private val speeds = ArrayList<Float?>()
    private val clean = ArrayList<Boolean>()
    private val liftMs = ArrayList<Long>()
    /** The way of each lift, in body heights. */
    private val ways = ArrayList<Float>()
    private var left: Left? = null
    private var call = Call.GO_ON
    private var callNo = 0
    private var failed = false

    private var restMs = -1L
    private var liftingSinceMs = -1L
    private var lowest = Float.NaN
    private var highest = Float.NaN
    private var reached = 0f
    private var hanging = false
    private var sank = false

    fun reset() {
        track.reset()
        speeds.clear()
        clean.clear()
        liftMs.clear()
        ways.clear()
        left = null
        call = Call.GO_ON
        callNo = 0
        failed = false
        restMs = -1
        endLift()
    }

    /** @param pose the joints as the model found them, not smoothed */
    fun watch(pose: Pose, feedback: Feedback): Feedback {
        val now = pose.timestampMs
        val rest = feedback.stage == Stage.READY && feedback.progress < 0.15f
        if (feedback.stage == Stage.READY || feedback.stage == Stage.MOVING) track.add(pose, rest)

        val rep = feedback.completedRep
        var judged: RepResult? = null
        if (rep != null && sank) {
            // It went back down: no repetition, whatever the counter makes of the way down and out again.
            if (feedback.stage != Stage.MOVING) endLift()
        } else if (rep != null) {
            // The repetition was noticed a little after it began, and the way down belongs to it.
            val from = max(now - rep.durationMs - LEAD_MS, if (restMs in (now - rep.durationMs - LEAD_MS)..now) restMs - 200 else 0)
            val lift = track.lift(from)
            // Half a repetition is slower than a whole one without costing more: it says nothing about what is left.
            val short = lift != null && ways.isNotEmpty() && lift.way < WHOLE * middle(ways)
            val speed = lift?.takeIf { !short }?.let { it.speed * height() }?.takeIf { it in 0.03f..2.5f }
            speeds += speed
            clean += rep.correct
            val longer = lift != null && liftMs.isNotEmpty() && lift.ms > LONGER * liftMs.min()
            lift?.let { liftMs += it.ms; if (!short) ways += it.way }
            failed = false
            left = Reserve.estimate(speeds, type, setup.limit, setup.limitSpread, setup.expected)
            decide(longer)
            judged = rep.copy(speed = speed)
            endLift()
        } else {
            live(feedback, now)
        }
        if (rest) restMs = now
        return feedback.copy(
            completedRep = judged,
            spot = Spot(
                speeds = speeds.toList(),
                scaled = setup.heightCm > 0f,
                limit = limit(),
                left = left,
                call = call,
                callNo = callNo,
                hanging = hanging,
                failed = failed,
                loaded = setup.lift?.let { it.load > 0f } ?: true,
                trail = if (feedback.stage == Stage.MOVING) track.trail(max(restMs - 100, now - TRAIL_MS)) else FloatArray(0),
            ),
        )
    }

    private fun height() = (if (setup.heightCm > 0f) setup.heightCm else AVERAGE_CM) / 100f
    private fun limit() = if (setup.limit > 0f) setup.limit else Reserve.habit(type).limit

    private fun say(call: Call) {
        this.call = call
        callNo++
    }

    /** @param longer whether the last lift took clearly longer than the quickest one, however far it went */
    private fun decide(longer: Boolean) {
        val done = speeds.size
        val best = speeds.filterNotNull().maxOrNull()
        val lost = if (best == null) 0f else 1f - (speeds.last() ?: best) / best
        val left = left
        // Somebody who lifts slowly from the start is not tired: only a falling speed ends a set, or a weight known to allow no more.
        val tiring = lost >= TIRING || setup.expected != null && lost >= TIRING / 2
        val bySpeed = if (left != null && done >= 3 && tiring) max(left.likely - setup.reserve, 0) else Int.MAX_VALUE
        // Said once: who goes on beyond the goal has decided to, and only the speed speaks then.
        val byGoal = if (setup.goal >= done) setup.goal - done else Int.MAX_VALUE
        val more = min(bySpeed, byGoal)
        val formGone = done >= 3 && longer && !clean[done - 1] && !clean[done - 2]
        say(
            when {
                formGone -> Call.RACK_FORM
                more == 0 -> Call.RACK
                more == 1 -> Call.ONE_MORE
                more == 2 -> Call.TWO_MORE
                lost >= SLOW && call != Call.SLOWING -> Call.SLOWING
                lost < FRESH && done % 3 == 2 && best != null -> Call.STRONG
                else -> Call.GO_ON
            },
        )
    }

    /** Looks at the lift while it happens: does it hang, or sink back? */
    private fun live(feedback: Feedback, now: Long) {
        val lifting = feedback.stage == Stage.MOVING && feedback.phase == if (type == ExerciseType.SHOULDER_PRESS) Phase.OUTWARD else Phase.RETURN
        val height = track.heightNow()
        if (feedback.stage != Stage.MOVING || height.isNaN()) {
            if (feedback.stage != Stage.MOVING) endLift()
            return
        }
        if (lowest.isNaN() || height < lowest) lowest = height
        if (!lifting) {
            if (liftingSinceMs < 0) return
        } else if (liftingSinceMs < 0) {
            liftingSinceMs = now
            highest = height
        }
        if (height > highest) highest = height
        val way = (usualWay() ?: return)
        if (lifting) reached = max(reached, if (type == ExerciseType.SHOULDER_PRESS) feedback.progress else 1f - feedback.progress)
        // Up is up, whether the joints say so or the way of the earlier repetitions.
        val risen = max((highest - lowest) / way, reached)
        val usual = if (liftMs.isEmpty()) FIRST_LIFT_MS else liftMs.sorted()[liftMs.size / 2]
        val took = now - liftingSinceMs
        if (!hanging && !sank && risen < ALMOST_UP && took > max(usual * 2, HANGS_MS)) {
            hanging = true
            say(Call.PUSH)
        }
        val sunk = (highest - height) / way
        if (!sank && took > SINKS_AFTER_MS && risen in 0.08f..ALMOST_UP && sunk > SUNK) {
            failed = true
            sank = true
            hanging = false
            left = Left(0, 0, 0)
            say(Call.LET_DOWN)
        }
    }

    private fun middle(of: List<Float>) = of.sorted()[of.size / 2]

    /** The way of a lift in pixels: this person's, or roughly, from the body's size. */
    private fun usualWay(): Float? = (track.bodyPx * if (ways.isNotEmpty()) middle(ways) else if (type == ExerciseType.SHOULDER_PRESS) 0.20f else 0.27f).takeIf { it > 1f }

    private fun endLift() {
        liftingSinceMs = -1
        lowest = Float.NaN
        highest = Float.NaN
        reached = 0f
        hanging = false
        sank = false
    }

    private companion object {
        const val AVERAGE_CM = 172f
        const val LEAD_MS = 2500L
        const val TRAIL_MS = 6000L

        const val FRESH = 0.10f
        const val TIRING = 0.12f
        const val SLOW = 0.20f
        const val LONGER = 1.25f
        const val WHOLE = 0.75f

        const val FIRST_LIFT_MS = 1300L
        const val HANGS_MS = 2200L
        const val SINKS_AFTER_MS = 900L
        const val ALMOST_UP = 0.8f
        const val SUNK = 0.14f
    }
}
