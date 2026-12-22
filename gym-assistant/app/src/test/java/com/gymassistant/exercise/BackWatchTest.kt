package com.gymassistant.exercise

import com.gymassistant.Figures
import com.gymassistant.Simulation
import com.gymassistant.exercise.SetAssertions.assertFlagged
import com.gymassistant.exercise.SetAssertions.checkOf
import com.gymassistant.exercise.SetAssertions.describe
import com.gymassistant.pose.BackLine
import com.gymassistant.pose.Pose
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class BackWatchTest {
    private fun Pose.bent(degrees: Float) = withBack(BackLine(emptyList(), degrees))
    private fun depth(angle: Float) = (angle - 4f) / 66f

    /** Three hinges; [bend] gives the reading of the back from how deep the hinge is and when. */
    private fun hinges(bend: (Float, Long) -> Float?): Simulation {
        fun pose(angle: Float, t: Long) = Figures.hingeSide(angle, t).let { p -> bend(depth(angle), t)?.let { p.bent(it) } ?: p }
        val sim = Simulation(DeadliftAnalyzer())
        return sim.hold(800) { pose(4f, it) }.cycles(3, from = 4f, to = 70f, periodMs = 3600) { angle, t -> pose(angle, t) }
    }

    @Test
    fun `a flat back is on target`() {
        val sim = hinges { _, _ -> 3f }
        assertEquals(sim.describe(), 3, sim.good)
        assertTrue(sim.reps.all { it.checkOf("hinge_back").grade == Grade.ON_TARGET && it.score >= 90 })
    }

    @Test
    fun `a back that rounds on the way down is flagged and costs points`() {
        assertFlagged(hinges { depth, _ -> 45f * depth }, 3, "hinge_back_round", "hinge_back")
    }

    @Test
    fun `a naturally curved stance is not held against the lifter, but a slump does not become the norm`() {
        val curved = hinges { depth, _ -> 12f + 12f * depth }
        assertEquals(curved.describe(), 3, curved.good)
        val slumped = hinges { _, _ -> 48f }
        assertEquals(slumped.describe(), 3, slumped.bad)
    }

    @Test
    fun `single bad outlines do not count`() {
        val sim = hinges { _, t -> if (t / 33 % 7 == 0L) 80f else 2f }
        assertEquals(sim.describe(), 3, sim.good)
        assertTrue(sim.reps.all { it.checkOf("hinge_back").grade == Grade.ON_TARGET })
    }

    @Test
    fun `without a view of the back nothing is said about it`() {
        val sim = hinges { _, _ -> null }
        assertEquals(sim.describe(), 3, sim.good)
        assertTrue(sim.reps.all { rep -> rep.checks.none { it.check.id == "hinge_back" } })
    }

    @Test
    fun `squats and rows are watched too`() {
        val squat = Simulation(SquatAnalyzer())
        squat.hold(800) { Figures.squatSide(3f, it).bent(0f) }
            .cycles(2, from = 3f, to = 80f, periodMs = 3600) { angle, t -> Figures.squatSide(angle, t).bent(50f * angle / 80f) }
        assertTrue(squat.describe(), squat.reps.size == 2 && "squat_back_round" in squat.faultIds())
        assertEquals(
            setOf(ExerciseType.SQUAT, ExerciseType.DEADLIFT, ExerciseType.BENT_OVER_ROW),
            ExerciseType.entries.filter { ExerciseAnalyzer.create(it).readsBack }.toSet(),
        )
    }
}
