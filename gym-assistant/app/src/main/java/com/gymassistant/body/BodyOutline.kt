package com.gymassistant.body

import com.gymassistant.pose.BackLineReader
import kotlin.math.abs
import kotlin.math.floor
import kotlin.math.min

/** How wide the body is at [LEVELS] heights, in cm; level 0 is at the feet. 0 where there is nothing. */
class Widths(
    /** The stretch of the outline that holds the middle of the body. */
    val middle: FloatArray,
    /** Everything near the middle: the trunk without the arms, below it both legs together. */
    val body: FloatArray,
    /** Where the head ends and the feet end, as shares of the square that was looked at. */
    val top: Float,
    val bottom: Float,
) {
    companion object { const val LEVELS = 100 }
}

/** Reads the widths of a standing person off the outline map of the pose model, to a fraction of a cell. */
object BodyOutline {
    private const val N = BackLineReader.MAP_SIZE
    private const val MIN_CELLS_TALL = 120

    /** Trunk and legs lie within this share of the height from the middle; hanging arms do not. */
    private const val NEAR = 0.17f

    /** The head is within this share of the height from the middle. */
    private const val HEAD = 0.07f

    private class Run(val from: Float, val to: Float) { val width get() = to - from }

    /**
     * @param outline as the model gives it: above 0 where it sees the body
     * @param heightCm how tall the person is, which says how big a cell is
     */
    fun read(outline: FloatArray, heightCm: Float): Widths? {
        val map = largest(outline) ?: return null
        val whole = span(map, 0 until N) ?: return null
        val centre = middleOf(map, whole)
        // Raised hands can reach above the head: how tall the person is counts near the middle.
        val reach = ((whole.to - whole.from) * HEAD).toInt()
        val (top, bottom) = span(map, (centre.toInt() - reach).coerceAtLeast(0)..(centre.toInt() + reach).coerceAtMost(N - 1))
            ?.let { it.from to whole.to } ?: return null
        val tall = bottom - top
        if (tall < MIN_CELLS_TALL) return null
        val cm = heightCm / tall

        val middle = FloatArray(Widths.LEVELS)
        val body = FloatArray(Widths.LEVELS)
        for (level in 0 until Widths.LEVELS) {
            val here = runs(row(map, bottom - (level + 0.5f) / Widths.LEVELS * tall))
            middle[level] = (here.firstOrNull { it.from <= centre && centre <= it.to }?.width ?: 0f) * cm
            body[level] = here.filter { abs((it.from + it.to) / 2 - centre) * cm < heightCm * NEAR }.sumOf { it.width.toDouble() }.toFloat() * cm
        }
        return Widths(middle, body, top / N, bottom / N)
    }

    /** From where to where there is body in these columns, top to bottom. */
    private fun span(map: FloatArray, columns: IntRange): Run? {
        val filled = (0 until N).filter { y -> columns.count { map[y * N + it] > 0 } >= 3 }
        if (filled.isEmpty()) return null
        val first = filled.first()
        val last = filled.last()
        fun peak(y: Int) = columns.maxOf { map[y * N + it] }
        val from = if (first > 0 && peak(first) > peak(first - 1)) peak(first).let { first - it / (it - peak(first - 1)) } else first.toFloat()
        val to = if (last < N - 1 && peak(last) > peak(last + 1)) peak(last).let { last + it / (it - peak(last + 1)) } else last.toFloat()
        return Run(from.coerceIn(0f, N.toFloat()), to.coerceIn(0f, N.toFloat()))
    }

    /** The middle of the trunk, between hips and ribs. */
    private fun middleOf(map: FloatArray, tall: Run): Float {
        val middles = (50..62 step 2).mapNotNull { level ->
            runs(row(map, tall.to - level / 100f * tall.width)).maxByOrNull { it.width }?.let { (it.from + it.to) / 2 }
        }.sorted()
        return middles.getOrElse(middles.size / 2) { N / 2f }
    }

    /** The map at a height between two rows. */
    private fun row(map: FloatArray, y: Float): FloatArray {
        val above = floor(y).toInt().coerceIn(0, N - 1)
        val below = min(N - 1, above + 1)
        val share = (y - above).coerceIn(0f, 1f)
        return FloatArray(N) { map[above * N + it] * (1 - share) + map[below * N + it] * share }
    }

    private fun runs(row: FloatArray): List<Run> {
        val found = ArrayList<Run>()
        var x = 0
        while (x < N) {
            if (row[x] <= 0) { x++; continue }
            val a = x
            while (x < N && row[x] > 0) x++
            val from = a - if (a > 0) row[a] / (row[a] - row[a - 1]) else 0f
            val to = x - 1 + if (x < N) row[x - 1] / (row[x - 1] - row[x]) else 0f
            found += Run(from, to)
        }
        return found
    }

    /** Only the biggest connected piece: other people and things that look like one are left out. */
    private fun largest(outline: FloatArray): FloatArray? {
        val piece = IntArray(N * N)
        val queue = IntArray(N * N)
        var pieces = 0
        var best = 0
        var bestSize = 0
        for (start in outline.indices) {
            if (outline[start] <= 0 || piece[start] != 0) continue
            pieces++
            var head = 0
            var tail = 0
            queue[tail++] = start
            piece[start] = pieces
            while (head < tail) {
                val at = queue[head++]
                val x = at % N
                if (x > 0 && outline[at - 1] > 0 && piece[at - 1] == 0) { piece[at - 1] = pieces; queue[tail++] = at - 1 }
                if (x < N - 1 && outline[at + 1] > 0 && piece[at + 1] == 0) { piece[at + 1] = pieces; queue[tail++] = at + 1 }
                if (at >= N && outline[at - N] > 0 && piece[at - N] == 0) { piece[at - N] = pieces; queue[tail++] = at - N }
                if (at < N * N - N && outline[at + N] > 0 && piece[at + N] == 0) { piece[at + N] = pieces; queue[tail++] = at + N }
            }
            if (tail > bestSize) { bestSize = tail; best = pieces }
        }
        if (best == 0) return null
        return FloatArray(outline.size) {
            val value = outline[it].coerceIn(-LIMIT, LIMIT)
            if (piece[it] == best) value else min(value, -1e-3f)
        }
    }

    private const val LIMIT = 8f

}
