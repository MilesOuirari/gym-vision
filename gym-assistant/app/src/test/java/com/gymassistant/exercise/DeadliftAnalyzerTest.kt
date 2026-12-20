package com.gymassistant.exercise

import com.gymassistant.Figures
import com.gymassistant.Simulation
import com.gymassistant.exercise.SetAssertions.assertCleanSet
import com.gymassistant.exercise.SetAssertions.assertFlagged
import com.gymassistant.exercise.SetAssertions.checkOf
import com.gymassistant.exercise.SetAssertions.describe
import com.gymassistant.pose.Joint
import kotlin.random.Random
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class DeadliftAnalyzerTest {
    private fun standing(sim: Simulation) = sim.hold(600) { Figures.hingeSide(4f, it) }

    /** 0 standing, 1 at the bottom of a hinge to 70 degrees. */
    private fun depth(torsoAngle: Float) = (torsoAngle - 4f) / 66f

    @Test
    fun `a clean set of hinges scores 90 or more with nothing to fix`() {
        val sim = Simulation(DeadliftAnalyzer())
        standing(sim).cycles(5, from = 4f, to = 70f, periodMs = 3600) { angle, t -> Figures.hingeSide(angle, t) }
        assertCleanSet(sim, 5)
        for (rep in sim.reps) assertEquals(70f, rep.checkOf("hinge_depth").value!!, 2f)
    }

    @Test
    fun `a lift that starts from the floor is counted once it is locked out`() {
        val sim = Simulation(DeadliftAnalyzer())
        fun bottom(t: Long) = Figures.hingeSide(65f, t, kneeAngle = 125f)
        fun lift() {
            for (step in 0..30) sim.frame { Figures.hingeSide(65f - 61f * step / 30f, it, kneeAngle = 125f + 50f * step / 30f) }
            sim.hold(500) { Figures.hingeSide(4f, it) }
        }
        fun lower() {
            for (step in 0..40) sim.frame { Figures.hingeSide(4f + 61f * step / 40f, it, kneeAngle = 175f - 50f * step / 40f) }
            sim.hold(300, ::bottom)
        }
        // Setting up over the bar, then three lifts with the bar put down in between.
        sim.hold(1200, ::bottom)
        lift()
        assertEquals(1, sim.reps.size)
        lower()
        lift()
        lower()
        lift()
        assertEquals(sim.describe(), 3, sim.reps.size)
        assertEquals(sim.describe(), 3, sim.good)
        assertTrue(sim.describe(), sim.reps.all { it.score >= 90 })
    }

    @Test
    fun `flags a hinge that barely tips forward`() {
        val sim = Simulation(DeadliftAnalyzer())
        standing(sim).cycles(3, from = 4f, to = 34f, periodMs = 3600) { angle, t -> Figures.hingeSide(angle, t) }
        assertFlagged(sim, 3, "hinge_shallow", "hinge_depth")
        assertEquals(setOf("hinge_shallow"), sim.faultIds())
    }

    @Test
    fun `ignores a nod of the upper body`() {
        val sim = Simulation(DeadliftAnalyzer())
        standing(sim).cycles(3, from = 4f, to = 26f) { angle, t -> Figures.hingeSide(angle, t) }
        assertTrue(sim.reps.isEmpty())
    }

    @Test
    fun `flags squatting the weight down instead of hinging`() {
        val sim = Simulation(DeadliftAnalyzer())
        standing(sim).cycles(2, from = 4f, to = 60f, periodMs = 3600) { angle, t ->
            Figures.hingeSide(angle, t, kneeAngle = 175f - 95f * depth(angle) * 66f / 56f)
        }
        assertFlagged(sim, 2, "hinge_squatting", "hinge_knees")
        assertEquals(setOf("hinge_squatting"), sim.faultIds())
    }

    @Test
    fun `flags craning the neck to look up`() {
        val sim = Simulation(DeadliftAnalyzer())
        standing(sim).cycles(2, from = 4f, to = 70f, periodMs = 3600) { angle, t ->
            Figures.hingeSide(angle, t, headTurn = 55f * depth(angle))
        }
        assertFlagged(sim, 2, "hinge_head", "hinge_head")
        assertEquals(setOf("hinge_head"), sim.faultIds())
    }

    @Test
    fun `flags the head dropping toward the chest`() {
        val sim = Simulation(DeadliftAnalyzer())
        standing(sim).cycles(2, from = 4f, to = 70f, periodMs = 3600) { angle, t ->
            Figures.hingeSide(angle, t, headTurn = -50f * depth(angle))
        }
        assertFlagged(sim, 2, "hinge_head", "hinge_head")
    }

    @Test
    fun `leaves the head out of the score when no ear is in view`() {
        val sim = Simulation(DeadliftAnalyzer())
        val hidden = setOf(Joint.LEFT_EAR)
        sim.hold(600) { Figures.hingeSide(4f, it, hidden = hidden) }
            .cycles(3, from = 4f, to = 70f, periodMs = 3600) { angle, t -> Figures.hingeSide(angle, t, headTurn = 50f, hidden = hidden) }
        assertEquals(3, sim.good)
        assertTrue(sim.reps.all { rep -> rep.checks.none { it.check.id == "hinge_head" } })
    }

    @Test
    fun `flags not standing tall between reps`() {
        val sim = Simulation(DeadliftAnalyzer())
        standing(sim)
        sim.cycles(1, from = 4f, to = 70f, restMs = 0) { angle, t -> Figures.hingeSide(angle, t) }
        sim.cycles(2, from = 32f, to = 70f, periodMs = 1800, restMs = 0) { angle, t -> Figures.hingeSide(angle, t) }
        sim.hold(800) { Figures.hingeSide(4f, it) }
        assertTrue("got ${sim.faultIds()}", "hinge_no_lockout" in sim.faultIds())
        assertTrue(sim.reps.any { it.checkOf("hinge_lockout").grade == Grade.FIX })
    }

    @Test
    fun `stays accurate with jittery keypoints`() {
        val noise = Random(13)
        val sim = Simulation(DeadliftAnalyzer())
        sim.hold(600) { Figures.hingeSide(4f, it, noise = noise) }
            .cycles(6, from = 4f, to = 70f, periodMs = 3000) { angle, t -> Figures.hingeSide(angle, t, noise = noise) }
        assertEquals(sim.describe(), 6, sim.good)
        assertEquals(0, sim.bad)
    }

    @Test
    fun `standing still is not a deadlift, even with jittery keypoints`() {
        val noise = Random(5)
        val sim = Simulation(DeadliftAnalyzer())
        sim.hold(4000) { Figures.hingeSide(4f, it, noise = noise) }
        assertTrue(sim.reps.isEmpty())
        assertEquals(Stage.READY, sim.last.stage)
    }

    @Test
    fun `asks for a side view, and for the person to be standing`() {
        val frontal = DeadliftAnalyzer().analyze(Figures.squatFront(3f, 0))
        assertEquals(Stage.POSITIONING, frontal.stage)
        assertEquals("Turn side-on to the camera", frontal.message)

        val lying = DeadliftAnalyzer().analyze(Figures.sitUpSide(0f, 0))
        assertEquals(Stage.POSITIONING, lying.stage)
        assertEquals("Stand up to start", lying.message)
    }

    @Test
    fun `phases are named for a hinge`() {
        assertEquals(listOf("stand", "hinge", "bottom", "lift"), DeadliftAnalyzer().phaseNames)
    }
}
