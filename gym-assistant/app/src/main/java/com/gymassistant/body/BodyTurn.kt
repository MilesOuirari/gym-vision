package com.gymassistant.body

import kotlin.math.abs
import kotlin.math.cos
import kotlin.math.max
import kotlin.math.sin
import kotlin.math.sqrt

/**
 * Follows a person turning once around by how wide their shoulders look: 1 facing the camera or
 * away from it, near 0 from the side.
 */
class TurnWatch {
    enum class Phase { FACING, SIDE, BACK, OTHER_SIDE, FACING_AGAIN }

    /** When 45, 135, 225 and 315 degrees were passed. */
    private val passed = ArrayList<Long>()
    private val recent = ArrayDeque<Float>()
    private var extreme = 1f

    val phase: Phase get() = Phase.entries[passed.size]
    val done: Boolean get() = passed.size == 4

    /** @param shoulders how wide they look, compared with facing the camera */
    fun see(ms: Long, shoulders: Float): Phase {
        recent += shoulders
        if (recent.size > 3) recent.removeFirst()
        val now = recent.sorted()[recent.size / 2]
        if (done) return phase
        val narrowing = passed.size % 2 == 0
        extreme = if (narrowing) max(extreme, now) else minOf(extreme, now)
        val long = passed.isEmpty() || ms - passed.last() >= MIN_QUARTER_MS
        if (long && narrowing && now < HALFWAY && extreme > WIDE) { passed += ms; extreme = now }
        else if (long && !narrowing && now > HALFWAY && extreme < NARROW) { passed += ms; extreme = now }
        return phase
    }

    /** The angle at a time during the turn, or null before 45 and after 315 degrees. */
    fun angle(ms: Long): Float? {
        for (i in 0 until passed.size - 1) {
            if (ms in passed[i]..passed[i + 1]) return 45f + 90f * (i + (ms - passed[i]).toFloat() / (passed[i + 1] - passed[i]))
        }
        return null
    }

    private companion object {
        const val HALFWAY = 0.7f
        const val WIDE = 0.8f
        const val NARROW = 0.5f
        const val MIN_QUARTER_MS = 500L
    }
}

/**
 * The mean width of the body over all directions. For a round-ish body, pi times it is what a
 * tape around it would measure (Cauchy), whatever its shape and wherever the turn started.
 *
 * Seen from opposite sides the outline is the same, so at each height the width is fitted with
 * waves that repeat every half turn; the constant is the mean, however unevenly the person
 * turned. Frames that do not fit (an arm in the way) are left out. How badly the rest fits says
 * whether the outline was clean: a cluttered background makes it restless.
 */
object BodyTurn {
    class Seen(val degrees: Float, val widths: FloatArray)
    class Measured(val mean: FloatArray, /** cm */ val restless: Float, val frames: Int)

    /** Where the arms are not in the way: from the hips to the ribs. */
    private val JUDGED = 53 until 69
    private const val MIN_FRAMES = 12
    private const val TERMS = 5

    fun measure(seen: List<Seen>): Measured? {
        if (seen.size < MIN_FRAMES) return null
        val basis = seen.map { waves(it.degrees) }
        val keep = BooleanArray(seen.size) { true }
        var mean = FloatArray(0)
        val miss = FloatArray(seen.size)
        repeat(3) {
            val used = seen.indices.filter { keep[it] }
            val fits = Array(Widths.LEVELS) { level -> fit(used.map { basis[it] }, used.map { seen[it].widths[level] }) ?: return null }
            for (i in seen.indices) {
                miss[i] = sqrt(JUDGED.sumOf { level ->
                    var guess = 0.0
                    for (k in 0 until TERMS) guess += fits[level][k] * basis[i][k]
                    (seen[i].widths[level] - guess).let { d -> d * d }
                } / JUDGED.count()).toFloat()
            }
            mean = FloatArray(Widths.LEVELS) { fits[it][0].toFloat() }
            val limit = max(1f, 2.5f * miss.sorted()[miss.size / 2])
            for (i in seen.indices) keep[i] = miss[i] <= limit
            if (keep.count { it } < MIN_FRAMES) return null
        }
        val kept = seen.indices.filter { keep[it] }
        return Measured(mean, sqrt(kept.sumOf { (miss[it] * miss[it]).toDouble() } / kept.size).toFloat(), kept.size)
    }

    private fun waves(degrees: Float): DoubleArray {
        val a = Math.toRadians(degrees.toDouble())
        return doubleArrayOf(1.0, cos(2 * a), sin(2 * a), cos(4 * a), sin(4 * a))
    }

    /** Least squares through the normal equations; null when the frames do not cover the turn. */
    private fun fit(rows: List<DoubleArray>, values: List<Float>): DoubleArray? {
        val m = Array(TERMS) { DoubleArray(TERMS + 1) }
        for ((row, value) in rows.zip(values)) for (i in 0 until TERMS) {
            for (j in 0 until TERMS) m[i][j] += row[i] * row[j]
            m[i][TERMS] += row[i] * value
        }
        for (i in 0 until TERMS) {
            val pivot = (i until TERMS).maxByOrNull { abs(m[it][i]) }!!
            if (abs(m[pivot][i]) < 1e-6 * rows.size) return null
            val swap = m[i]; m[i] = m[pivot]; m[pivot] = swap
            for (r in 0 until TERMS) if (r != i) {
                val f = m[r][i] / m[i][i]
                for (c in i..TERMS) m[r][c] -= f * m[i][c]
            }
        }
        return DoubleArray(TERMS) { m[it][TERMS] / m[it][it] }
    }
}
