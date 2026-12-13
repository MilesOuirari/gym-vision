package com.gymassistant.exercise

import com.gymassistant.pose.Joint
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class RepTrackerTest {
    private val fault = Fault("f", "message", "spoken", setOf(Joint.LEFT_KNEE))

    /** Feeds one progress value per 50 ms and returns every finished repetition. */
    private fun run(tracker: RepTracker, values: List<Float>, faultAt: Set<Int> = emptySet()): List<RepTracker.Outcome> =
        values.mapIndexedNotNull { index, value ->
            tracker.update(value, index * 50L, if (index in faultAt) listOf(fault) else emptyList())
        }

    private fun ramp(from: Float, to: Float, steps: Int) = List(steps) { from + (to - from) * it / (steps - 1) }

    @Test
    fun `a full out-and-back is one repetition that reached its target`() {
        val outcomes = run(RepTracker(), ramp(0f, 1.1f, 12) + ramp(1.1f, 0f, 12))
        assertEquals(1, outcomes.size)
        assertTrue(outcomes[0].reachedTarget)
        assertTrue(outcomes[0].returnedToStart)
        assertTrue(outcomes[0].faults.isEmpty())
    }

    @Test
    fun `a partial movement is a repetition that missed its target`() {
        val outcomes = run(RepTracker(), ramp(0f, 0.7f, 10) + ramp(0.7f, 0f, 10))
        assertEquals(1, outcomes.size)
        assertFalse(outcomes[0].reachedTarget)
    }

    @Test
    fun `a twitch is not a repetition`() {
        assertTrue(run(RepTracker(), ramp(0f, 0.4f, 8) + ramp(0.4f, 0f, 8)).isEmpty())
    }

    @Test
    fun `a single-frame spike is not a repetition`() {
        assertTrue(run(RepTracker(), listOf(0f, 0f, 1.2f, 0f, 0f)).isEmpty())
    }

    @Test
    fun `a fault counts only if it persists`() {
        val values = ramp(0f, 1.1f, 12) + ramp(1.1f, 0f, 12)
        assertTrue(run(RepTracker(), values, faultAt = setOf(8)).single().faults.isEmpty())
        // Interrupted runs do not add up.
        assertTrue(run(RepTracker(), values, faultAt = setOf(6, 7, 9, 10, 12, 13)).single().faults.isEmpty())
        assertEquals(listOf(fault), run(RepTracker(), values, faultAt = (6..12).toSet()).single().faults)
    }

    @Test
    fun `going out again before reaching the start splits into two repetitions`() {
        val values = ramp(0f, 1.1f, 12) + ramp(1.1f, 0.5f, 8) + ramp(0.5f, 1.1f, 8) + ramp(1.1f, 0f, 12)
        val outcomes = run(RepTracker(), values)
        assertEquals(2, outcomes.size)
        assertFalse(outcomes[0].returnedToStart)
        assertTrue(outcomes[1].returnedToStart)
        assertTrue(outcomes.all { it.reachedTarget })
    }

    @Test
    fun `a wobble at the bottom does not split the repetition`() {
        val values = ramp(0f, 1.1f, 12) + listOf(0.95f, 1.05f, 0.9f, 1.1f) + ramp(1.1f, 0f, 12)
        assertEquals(1, run(RepTracker(), values).size)
    }

    @Test
    fun `reset drops a repetition in progress`() {
        val tracker = RepTracker()
        run(tracker, ramp(0f, 1.1f, 12))
        assertTrue(tracker.inRep)
        tracker.reset()
        assertFalse(tracker.inRep)
        assertNull(tracker.update(0f, 10_000, emptyList()))
        assertNotNull(run(tracker, ramp(0f, 1.1f, 12) + ramp(1.1f, 0f, 12)).singleOrNull())
    }
}
