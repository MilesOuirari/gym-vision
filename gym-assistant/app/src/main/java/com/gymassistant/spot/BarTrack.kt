package com.gymassistant.spot

import com.gymassistant.exercise.ExerciseType
import com.gymassistant.exercise.Geometry
import com.gymassistant.exercise.StickySide
import com.gymassistant.pose.Joint
import com.gymassistant.pose.Pose
import kotlin.math.max

/**
 * Follows the weight through the picture and reads how fast it goes up.
 *
 * The bar itself is not looked for. In a squat it lies on the shoulders, in a deadlift it hangs from
 * them on straight arms, and in a press it is in the hands, so the height of those joints is its
 * height. Centimetres come from the person's own height. A joint found in a picture trembles, which
 * makes the exact start and end of a lift uncertain, and a repetition is counted a little before the
 * person stands tall; the speed is therefore taken between a tenth and three quarters of the way up,
 * where neither matters, and brought to the usual mean speed of the whole lift.
 */
class BarTrack(private val type: ExerciseType) {
    private val times = LongArray(ROOM)
    private val ys = FloatArray(ROOM)
    private val xs = FloatArray(ROOM)
    private var next = 0
    private var size = 0
    private val side = StickySide()
    private val lengths = ArrayDeque<Float>()

    /** Pixels of the picture for the person's whole height, or 0 while unknown. */
    var bodyPx = 0f
        private set

    fun reset() {
        next = 0
        size = 0
        side.reset()
        lengths.clear()
        bodyPx = 0f
    }

    /** @param atRest whether the person stands in the start position, which is when the body is measured */
    fun add(pose: Pose, atRest: Boolean) {
        val at = point(pose) ?: return
        // Time only goes forward; after a gap the old samples belong to something else.
        if (size > 0) {
            val gap = pose.timestampMs - times[index(size - 1)]
            if (gap <= 0) return
            if (gap > LOST_MS) size = 0
        }
        times[next] = pose.timestampMs
        xs[next] = at.first
        ys[next] = at.second
        next = (next + 1) % ROOM
        if (size < ROOM) size++
        if (atRest || type == ExerciseType.SHOULDER_PRESS) measureBody(pose)
    }

    private fun index(i: Int) = (next - size + i + 2 * ROOM) % ROOM
    private fun time(i: Int) = times[index(i)]
    private fun raise(i: Int) = -ys[index(i)]

    private fun point(pose: Pose): Pair<Float, Float>? {
        if (type == ExerciseType.SHOULDER_PRESS && pose.allVisible(Joint.LEFT_WRIST, Joint.RIGHT_WRIST)) {
            val m = Geometry.midpoint(pose[Joint.LEFT_WRIST], pose[Joint.RIGHT_WRIST])
            return m.x to m.y
        }
        val hand = type == ExerciseType.SHOULDER_PRESS
        val s = side.choose(pose) { listOf(if (hand) it.wrist else it.shoulder) } ?: return null
        val p = pose[if (hand) s.wrist else s.shoulder]
        return p.x to p.y
    }

    /** From joints whose distance is a known share of a person's height. */
    private fun measureBody(pose: Pose) {
        val s = StickySide().choose(pose) { listOf(it.shoulder, it.hip) } ?: return
        val thigh = pose[s.knee].y - pose[s.hip].y
        // Seated, or with the feet out of the picture, the trunk has to do.
        val standing = pose.allVisible(s.knee, s.ankle) && thigh > 0.85f * Geometry.distance(pose[s.knee], pose[s.hip]) && pose[s.ankle].y - pose[s.knee].y > 0.6f * thigh
        val px = if (standing) (pose[s.ankle].y - pose[s.shoulder].y) / ANKLE_TO_SHOULDER else Geometry.distance(pose[s.shoulder], pose[s.hip]) / HIP_TO_SHOULDER
        if (px < 40f) return
        lengths += px
        if (lengths.size > 45) lengths.removeFirst()
        bodyPx = lengths.sorted()[lengths.size / 2]
    }

    /** The way of the weight since [fromMs]: x, y, x, y … in pixels of the picture. */
    fun trail(fromMs: Long): FloatArray {
        var first = size
        while (first > 0 && time(first - 1) >= fromMs) first--
        val out = FloatArray((size - first) * 2)
        for (i in first until size) {
            out[2 * (i - first)] = xs[index(i)]
            out[2 * (i - first) + 1] = ys[index(i)]
        }
        return out
    }

    /** Height above the picture's lower edge, in pixels, without the trembling; NaN when there is too little. */
    fun heightNow(): Float = if (size == 0) Float.NaN else even(size - 1)

    /** The mean over a short time around sample [i], following its slope. */
    private fun even(i: Int): Float {
        val t0 = time(i)
        var n = 0; var st = 0.0; var sh = 0.0; var stt = 0.0; var sth = 0.0
        fun take(k: Int) {
            val t = (time(k) - t0) / 1000.0
            val h = raise(k).toDouble()
            n++; st += t; sh += h; stt += t * t; sth += t * h
        }
        take(i)
        var k = i - 1
        while (k >= 0 && t0 - time(k) <= EVEN_MS) take(k--)
        k = i + 1
        while (k < size && time(k) - t0 <= EVEN_MS) take(k++)
        val d = n * stt - st * st
        if (n < 3 || d < 1e-9) return (sh / n).toFloat()
        val slope = (n * sth - st * sh) / d
        return ((sh - slope * st) / n).toFloat()
    }

    /** One lift: how fast, in body heights per second, over what way, and how long it took. */
    data class Lift(val speed: Float, val way: Float, val ms: Long)

    /** The way up of the repetition that ended now and began at [fromMs]; null if it cannot be read. */
    fun lift(fromMs: Long): Lift? {
        if (bodyPx <= 0f || size < 8) return null
        var first = size - 1
        while (first > 0 && time(first - 1) >= fromMs) first--
        val n = size - first
        if (n < 8) return null
        val h = FloatArray(n) { even(first + it) }
        fun at(i: Int) = time(first + i)
        val low: Int
        val top: Float
        val last: Int
        if (type == ExerciseType.SHOULDER_PRESS) {
            val high = h.indices.maxBy { h[it] }
            if (high < 3) return null
            low = (0..high).minBy { h[it] }
            top = h[high]
            last = high
        } else {
            low = h.indices.minBy { h[it] }
            // At the end of the repetition the last bit of the way is still to come; before it the person stood.
            top = max(if (low > 0) h.copyOfRange(0, low).max() else h[low], h.copyOfRange(low, n).max())
            last = n - 1
        }
        val way = top - h[low]
        if (way < LEAST_WAY * bodyPx) return null
        val from = h[low] + LOWER * way
        val to = h[low] + UPPER * way
        var end = -1f
        var endAt = -1
        for (i in low until last) if (h[i] < to && h[i + 1] >= to) { end = between(at(i), at(i + 1), (to - h[i]) / (h[i + 1] - h[i]), at(0)); endAt = i; break }
        if (endAt < 0) return null
        var start = -1f
        for (i in endAt downTo low) if (h[i] < from && h[i + 1] >= from) { start = between(at(i), at(i + 1), (from - h[i]) / (h[i + 1] - h[i]), at(0)); break }
        val ms = end - start
        if (start < 0f || ms < 60f) return null
        val speed = (UPPER - LOWER) * way / bodyPx / (ms / 1000f) / MIDDLE_IS_FASTER
        return Lift(speed, way / bodyPx, ms.toLong())
    }

    private fun between(a: Long, b: Long, part: Float, zero: Long): Float = (a - zero) + (b - a) * part

    private companion object {
        const val ROOM = 1200
        const val LOST_MS = 1500L
        const val EVEN_MS = 95L
        const val LOWER = 0.10f
        const val UPPER = 0.75f
        const val LEAST_WAY = 0.07f
        /** The middle of a lift against the mean of all of it: 1.1 in a grinding one, 1.5 in a smooth fast one. */
        const val MIDDLE_IS_FASTER = 1.2f
        /** Shares of a person's height (Drillis and Contini's body segments). */
        const val ANKLE_TO_SHOULDER = 0.779f
        const val HIP_TO_SHOULDER = 0.288f
    }
}
