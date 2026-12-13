package com.gymassistant

import com.gymassistant.inference.LatencyStats
import com.gymassistant.inference.PoseCheck
import com.gymassistant.pose.Joint
import com.gymassistant.pose.MoveNetDecoder
import com.gymassistant.soc.CpuCore
import com.gymassistant.soc.CpuTopology
import com.gymassistant.soc.Snapdragon
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class CpuTopologyTest {
    @Test
    fun `describes the tiers of a three-tier chip, fastest first`() {
        val cores = listOf(2016000L, 2016000L, 2803200L, 2803200L, 2803200L, 3187200L, 3187200L, 3302400L)
            .mapIndexed { index, khz -> CpuCore(index, khz) }
        assertEquals("1 × 3.30 GHz + 2 × 3.19 GHz + 3 × 2.80 GHz + 2 × 2.02 GHz", CpuTopology.describe(cores))
        assertEquals(listOf(7), CpuTopology.clusters(cores).first().cores)
    }

    @Test
    fun `copes with frequencies the system will not reveal`() {
        assertEquals("8 cores", CpuTopology.describe(List(8) { CpuCore(it, 0) }))
        assertEquals("unknown", CpuTopology.describe(emptyList()))
    }

    @Test
    fun `parses kernel cpu lists`() {
        assertEquals((0..7).toList(), CpuTopology.parseCpuList("0-7\n"))
        assertEquals(listOf(0, 1, 2, 3, 6, 7), CpuTopology.parseCpuList("0-3,6-7"))
        assertEquals(listOf(5), CpuTopology.parseCpuList("5"))
        assertTrue(CpuTopology.parseCpuList("").isEmpty())
    }

    @Test
    fun `names known Snapdragon parts`() {
        assertEquals("Snapdragon 8 Gen 3", Snapdragon.nameFor("SM8650"))
        assertEquals("Snapdragon 8 Elite", Snapdragon.nameFor("sm8750-ab"))
        assertNull(Snapdragon.nameFor("Tensor G4"))
    }
}

class LatencyStatsTest {
    @Test
    fun `summarises timings in milliseconds`() {
        val stats = LatencyStats.of(longArrayOf(12_000_000, 10_000_000, 11_000_000, 30_000_000, 10_500_000))
        assertEquals(5, stats.runs)
        assertEquals(11f, stats.medianMs, 0.001f)
        assertEquals(10f, stats.minMs, 0.001f)
        assertEquals(30f, stats.p90Ms, 0.001f)
        assertEquals(90.9f, stats.perSecond, 0.1f)
    }

    @Test
    fun `takes the middle of an even number of samples`() {
        assertEquals(15f, LatencyStats.of(longArrayOf(10_000_000, 20_000_000)).medianMs, 0.001f)
    }
}

class PoseCheckTest {
    private val truth = mapOf(
        Joint.LEFT_SHOULDER to (0.6f to 0.3f),
        Joint.RIGHT_SHOULDER to (0.4f to 0.3f),
        Joint.LEFT_HIP to (0.56f to 0.54f),
        Joint.RIGHT_HIP to (0.44f to 0.54f),
        Joint.LEFT_KNEE to (0.57f to 0.72f),
        Joint.RIGHT_KNEE to (0.43f to 0.72f),
        Joint.LEFT_ANKLE to (0.57f to 0.9f),
        Joint.RIGHT_ANKLE to (0.43f to 0.9f),
        Joint.LEFT_ELBOW to (0.7f to 0.36f),
        Joint.RIGHT_ELBOW to (0.3f to 0.36f),
    )

    private fun output(shiftX: Float = 0f, score: Float = 0.7f): FloatArray {
        val values = FloatArray(MoveNetDecoder.OUTPUT_SIZE)
        for ((joint, position) in truth) {
            values[joint.ordinal * 3] = position.second
            values[joint.ordinal * 3 + 1] = position.first + shiftX
            values[joint.ordinal * 3 + 2] = score
        }
        return values
    }

    @Test
    fun `passes an output that puts the joints where they are`() {
        val verdict = PoseCheck.verify(output(shiftX = 0.02f), truth)
        assertTrue(verdict.pass)
        assertEquals(0.02f, verdict.meanError, 0.001f)
    }

    @Test
    fun `fails an output with the joints in the wrong place`() {
        assertFalse(PoseCheck.verify(output(shiftX = 0.2f), truth).pass)
    }

    @Test
    fun `fails an output the model has no confidence in`() {
        assertFalse(PoseCheck.verify(output(score = 0.05f), truth).pass)
    }

    @Test
    fun `fails garbage`() {
        assertFalse(PoseCheck.verify(FloatArray(MoveNetDecoder.OUTPUT_SIZE), truth).pass)
        assertFalse(PoseCheck.verify(FloatArray(MoveNetDecoder.OUTPUT_SIZE) { Float.NaN }, truth).pass)
    }
}
