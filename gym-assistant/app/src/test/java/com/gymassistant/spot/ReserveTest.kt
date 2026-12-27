package com.gymassistant.spot

import com.gymassistant.exercise.ExerciseType
import kotlin.math.abs
import kotlin.math.exp
import kotlin.math.max
import kotlin.math.min
import kotlin.math.pow
import kotlin.math.roundToInt
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

/**
 * Made-up lifters whose sets are known to the end. They differ in everything the estimate has to
 * guess: strength, endurance, their own slowest speed, how the speed falls, and effort (a third do not
 * push as fast as they could). `-Dshow=1` is not needed: the numbers are printed.
 */
class ReserveTest {
    private val random = java.util.Random(7)
    private fun normal(mean: Double, sd: Double) = mean + sd * random.nextGaussian()
    private fun between(a: Double, b: Double) = a + (b - a) * random.nextDouble()

    private inner class Person(val type: ExerciseType) {
        val habit = Reserve.habit(type)
        val limit = max(0.08, normal(habit.limit.toDouble(), habit.spread.toDouble()))
        val endurance = exp(normal(0.0, 0.18))
        val slope = habit.slope * exp(normal(0.0, 0.15))
        val effort = if (random.nextDouble() < 0.35) between(0.65, 0.95) else 1.0
        val curve = between(1.0, 2.2)

        /** The speeds of a set to the end, as read from the camera, with a weight of [share] of the best lift. */
        fun set(share: Double): List<Float> {
            val total = max(1, (1 + 30 * (1 / share - 1) * endurance * exp(normal(0.0, 0.08))).roundToInt())
            val first = limit + slope * (1 - share) * exp(normal(0.0, 0.05))
            return List(total) { i ->
                val could = first - (first - limit) * (if (total > 1) i / (total - 1.0) else 0.0).pow(curve)
                (min(could, effort * first) * exp(normal(0.0, 0.03)) * exp(normal(0.0, 0.06))).toFloat()
            }
        }
    }

    private class Tally { var n = 0; var off = 0; var sum = 0; var near = 0; var inside = 0 }

    @Test
    fun `it comes close when it matters, and better with what it knows`() {
        val types = SpotSetup.WATCHED.toList()
        val near = HashMap<String, Double>()
        for (mode in listOf("nothing known", "best lift known", "own limit too")) {
            val tallies = HashMap<Int, Tally>()
            repeat(500) {
                val person = Person(types[it % 3])
                val share = between(0.6, 0.88)
                val set = person.set(share)
                val expected = if (mode == "nothing known") null else (30 * (1 / (share * exp(normal(0.0, 0.07))).coerceAtMost(0.97) - 1)).toFloat()
                val limit = if (mode == "own limit too") (person.limit * exp(normal(0.0, 0.08))).toFloat() else 0f
                for (left in 0..5) {
                    val done = set.size - left
                    if (done < 3) continue
                    val said = Reserve.estimate(set.take(done), person.type, limit, 0.02f, expected)!!
                    val t = tallies.getOrPut(left) { Tally() }
                    t.n++
                    t.sum += said.likely - left
                    t.off += abs(said.likely - left)
                    if (abs(said.likely - left) <= 2) t.near++
                    if (left in said.low..said.high) t.inside++
                }
            }
            println("$mode: " + tallies.toSortedMap().entries.joinToString { (l, t) -> "$l left: off %.1f (%+.1f), within 2 %.0f%%, in range %.0f%%".format(t.off / t.n.toDouble(), t.sum / t.n.toDouble(), 100.0 * t.near / t.n, 100.0 * t.inside / t.n) })
            val end = (0..3).map { tallies.getValue(it) }
            near[mode] = end.sumOf { it.near } / end.sumOf { it.n }.toDouble()
        }
        assertTrue("$near", near.getValue("nothing known") > 0.8)
        assertTrue("$near", near.getValue("best lift known") > 0.88)
        assertTrue("$near", near.getValue("own limit too") > 0.92)
    }

    @Test
    fun `a steady set has plenty left, whatever its speed`() {
        val left = Reserve.estimate(List(4) { 0.62f }, ExerciseType.SQUAT)!!
        assertTrue("$left", left.plenty)
    }

    @Test
    fun `at the limit nothing is left`() {
        val left = Reserve.estimate(listOf(0.55f, 0.53f, 0.49f, 0.44f, 0.37f, 0.30f), ExerciseType.SQUAT)!!
        assertTrue("$left", left.likely <= 1 && left.high <= 3)
    }

    @Test
    fun `gaps are left out, and nothing read is nothing said`() {
        assertNull(Reserve.estimate(listOf(null, null), ExerciseType.SQUAT))
        assertNotNull(Reserve.estimate(listOf(0.5f, null, 0.4f), ExerciseType.SQUAT))
        assertEquals(0, Reserve.estimate(listOf(0.03f, 0.021f), ExerciseType.SQUAT)!!.likely)
    }

    @Test
    fun `the own limit comes out of a finished set`() {
        val errors = ArrayList<Double>()
        repeat(300) {
            val person = Person(ExerciseType.SQUAT)
            val set = person.set(between(0.65, 0.85))
            val left = it % 4
            if (set.size - left < 4) return@repeat
            Reserve.limitFrom(set.dropLast(left), left)?.let { errors += it - person.limit }
        }
        val spread = Math.sqrt(errors.sumOf { it * it } / errors.size)
        println("own limit from one set: ${errors.size} of 300 sets say something, off by %.3f m/s, mean %+.3f".format(spread, errors.average()))
        assertTrue(errors.size > 150)
        // One set knows the limit about as well as knowing nothing does; several together know it better.
        assertTrue("$spread", spread < 0.08)
        assertNull("far from the end", Reserve.limitFrom(listOf(0.6f, 0.6f, 0.55f, 0.5f), 8))
        assertNull("no loss", Reserve.limitFrom(listOf(0.6f, 0.6f, 0.6f, 0.59f), 2))
    }
}
