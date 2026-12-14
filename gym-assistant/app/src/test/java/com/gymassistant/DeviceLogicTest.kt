package com.gymassistant

import com.gymassistant.inference.LatencyStats
import com.gymassistant.inference.MoveNetGraph
import com.gymassistant.inference.NpuScope
import com.gymassistant.inference.Precision
import com.gymassistant.inference.PoseCheck
import com.gymassistant.pose.Joint
import com.gymassistant.pose.MoveNetDecoder
import com.gymassistant.soc.CpuCore
import com.gymassistant.soc.CpuTopology
import com.gymassistant.soc.Snapdragon
import com.gymassistant.soc.ThreadUsage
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
        val verdict = PoseCheck.verify(output(shiftX = 0.2f), truth)
        assertFalse(verdict.pass)
        assertEquals(truth.size, verdict.misplacedJoints)
    }

    @Test
    fun `counts the joints that are out of place`() {
        val values = output()
        values[Joint.LEFT_ANKLE.ordinal * 3] = 0.2f
        values[Joint.RIGHT_ANKLE.ordinal * 3] = 0.2f
        assertEquals(2, PoseCheck.verify(values, truth).misplacedJoints)
        assertEquals(0, PoseCheck.verify(output(shiftX = 0.02f), truth).misplacedJoints)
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

class MoveNetGraphTest {
    @Test
    fun `the whole model is offered to the NPU only when asked`() {
        for (precision in Precision.entries) {
            assertEquals(0, MoveNetGraph.nodesKeptOnCpu(precision, NpuScope.WHOLE).size)
            assertTrue(MoveNetGraph.nodesKeptOnCpu(precision, NpuScope.NETWORK).isNotEmpty())
        }
    }

    @Test
    fun `the nodes kept on the CPU are the read-out of each model file`() {
        // Counted in the pinned model files: 157 nodes in the integer model, 297 in the float one.
        val int8 = MoveNetGraph.nodesKeptOnCpu(Precision.INT8, NpuScope.NETWORK)
        assertEquals(2 + 13 + 2 + 45, int8.size)
        assertEquals(int8.size, int8.toSet().size)
        assertTrue(int8.all { it in 0..156 })
        // The network itself stays on the NPU: the backbone and the four heads.
        assertTrue((2..86).none { it in int8 } && (100..103).none { it in int8 } && (106..111).none { it in int8 })

        val float = MoveNetGraph.nodesKeptOnCpu(Precision.FP16, NpuScope.NETWORK)
        assertEquals(1 + 12 + 42, float.size)
        assertTrue(float.all { it in 0..296 })
        assertTrue((1..217).none { it in float } && (230..254).none { it in float })
    }
}

class ThreadUsageTest {
    @Test
    fun `reads user plus system time from a stat line`() {
        val line = "4242 (pool-2-thread-1) R 1 1 0 0 -1 4194368 10 0 0 0 37 5 0 0 20 0 9 0 100 1000 200 " +
            "18446744073709551615 1 1 0 0 0 0 0 0 0 0 0 0 17 6 0 0 0 0 0"
        assertEquals(42L, ThreadUsage.parseTicks(line))
    }

    @Test
    fun `a thread name with spaces and brackets does not shift the fields`() {
        val line = "7 (a (weird) name) S 1 1 0 0 -1 0 0 0 0 0 8 3 0 0 20 0 9 0 1 1 1"
        assertEquals(11L, ThreadUsage.parseTicks(line))
        assertEquals(null, ThreadUsage.parseTicks("garbage"))
    }

    @Test
    fun `counts the threads that shared the work`() {
        val before = ThreadUsage.Snapshot(mapOf(1 to 100L, 2 to 50L, 3 to 50L, 4 to 7L))
        val four = ThreadUsage.Snapshot(mapOf(1 to 160L, 2 to 105L, 3 to 104L, 4 to 60L, 5 to 1L))
        assertEquals(4, ThreadUsage.busyThreads(before, four))
        val one = ThreadUsage.Snapshot(mapOf(1 to 160L, 2 to 51L, 3 to 50L, 4 to 9L))
        assertEquals(1, ThreadUsage.busyThreads(before, one))
        assertEquals(0, ThreadUsage.busyThreads(before, before))
    }
}
