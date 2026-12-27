package com.gymassistant.spot

import com.gymassistant.exercise.ExerciseType
import kotlin.math.abs
import kotlin.math.exp
import kotlin.math.ln
import kotlin.math.max
import kotlin.math.min
import kotlin.math.pow

/** How many repetitions are left: probably [likely], and seldom outside [low]..[high]. */
data class Left(val low: Int, val likely: Int, val high: Int) {
    /** So many that the number itself means nothing yet. */
    val plenty: Boolean get() = likely >= PLENTY

    companion object { const val PLENTY = 7 }
}

/**
 * Repetitions left, from the speed of those done.
 *
 * Within a set every repetition is a little slower than the one before, until the last possible one
 * moves at about the same speed whatever the weight. A fixed rule for that ("so much speed lost, so
 * many left") is known to be poor, so none is used. Instead every way the set could go is held
 * against the speeds seen: how many repetitions there are in all, where this person's limit lies, how
 * the speed falls, and whether it is a person who does not push as fast as possible. What fits counts
 * more, and the answer is a range that narrows as the set goes on.
 *
 * It starts better informed when the best lift is known, and when earlier sets have shown the
 * person's own limit; studies found that personal curves come within two repetitions.
 */
object Reserve {
    /** Speed (m/s) of the last possible repetition, how much people differ in it, and how much faster a lift is without weight. */
    class Habit(val limit: Float, val spread: Float, val slope: Float)

    fun habit(type: ExerciseType): Habit = when (type) {
        ExerciseType.DEADLIFT -> Habit(0.17f, 0.045f, 0.85f)
        ExerciseType.SHOULDER_PRESS -> Habit(0.20f, 0.04f, 1.25f)
        else -> Habit(0.30f, 0.05f, 1.05f)
    }

    /**
     * @param speeds of the repetitions done, in m/s; where one could not be read, null
     * @param expected repetitions the weight should allow in all, if known
     */
    fun estimate(speeds: List<Float?>, type: ExerciseType, limit: Float = 0f, limitSpread: Float = 0f, expected: Float? = null): Left? {
        val done = speeds.size
        val at = ArrayList<Int>()
        val seen = ArrayList<Double>()
        speeds.forEachIndexed { i, v -> if (v != null && v > 0.02f) { at += i; seen += v.toDouble() } }
        if (seen.isEmpty()) return null
        val habit = habit(type)
        val middle = (if (limit > 0f) limit else habit.limit).toDouble()
        val spread = (if (limit > 0f && limitSpread > 0f) limitSpread else habit.spread).toDouble()
        val fastest = seen.sortedDescending().take(2).average()

        val most = max(MOST, done + 1)
        val weight = DoubleArray(most + 1)
        val fall = DoubleArray(at.size)
        for (total in done..most) {
            var sum = 0.0
            for (curve in CURVES) {
                for (i in at.indices) fall[i] = if (total > 1) (at[i] / (total - 1.0)).pow(curve) else 0.0
                for ((shift, shiftWeight) in SHIFTS) {
                    val end = max(0.06, middle + shift * spread)
                    for ((hold, holdWeight) in HOLDS) for (start in STARTS) {
                        var first = fastest * start / hold
                        if (first <= end * 1.02) {
                            // Already as slow as can be: one of the last few, or not this limit.
                            if (total > 3) continue
                            first = end * 1.02
                        }
                        // A light weight starts fast, and a fast start means many repetitions.
                        val share = (1 - (first - end) / habit.slope).coerceIn(0.3, 0.97)
                        val byStart = 1 + 30 * (1 / share - 1)
                        var log = -0.5 * (ln(total / byStart) / START_SAYS).pow(2)
                        for (i in at.indices) {
                            val v = min(first - (first - end) * fall[i], hold * first)
                            log -= 0.5 * (ln(seen[i] / v) / NOISE).pow(2)
                        }
                        sum += shiftWeight * holdWeight * exp(log)
                    }
                }
            }
            var prior = 1.0 / total
            if (expected != null) prior *= exp(-0.5 * (ln(total / max(expected, 1.5f).toDouble()) / EXPECTED_SAYS).pow(2))
            weight[total] = sum * prior
        }
        val all = weight.sum()
        if (!(all > 1e-200)) return Left(0, 0, 1) // Slower than any set should get.
        fun quantile(q: Double): Int {
            var c = 0.0
            for (total in done..most) {
                c += weight[total] / all
                if (c >= q) return total - done
            }
            return most - done
        }
        return Left(quantile(0.15), quantile(LIKELY), quantile(0.82))
    }

    /**
     * What a finished set says about the person's own limit, once it is known how many repetitions
     * were left. Null when the set was too easy to say anything.
     */
    fun limitFrom(speeds: List<Float?>, left: Int): Float? {
        val last = speeds.lastOrNull() ?: return null
        val fastest = speeds.filterNotNull().sortedDescending().take(2).average()
        if (speeds.size < 4 || left > 4 || last > fastest * 0.9) return null
        val part = ((speeds.size - 1.0) / (speeds.size - 1.0 + left)).pow(1.4)
        val limit = (fastest - (fastest - last) / part).toFloat()
        return limit.takeIf { it > 0.05f && abs(it) < 0.8f }
    }

    private const val MOST = 40
    /** On the careful side of the middle: one too few is better than one too many. */
    private const val LIKELY = 0.36
    private const val NOISE = 0.075
    private const val START_SAYS = 0.45
    private const val EXPECTED_SAYS = 0.35
    private val CURVES = doubleArrayOf(1.0, 1.4, 2.0)
    private val STARTS = doubleArrayOf(0.96, 1.0, 1.05)
    /** Lifting at full effort, or holding back, which hides the first tiredness. */
    private val HOLDS = listOf(1.0 to 1.0, 0.85 to 0.4, 0.7 to 0.4)
    private val SHIFTS = listOf(-1.5, -0.75, 0.0, 0.75, 1.5).map { it to exp(-0.5 * it * it) }
}
