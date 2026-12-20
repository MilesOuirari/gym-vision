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
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class LungeAnalyzerTest {
    private fun standing(sim: Simulation) = sim.hold(600) { Figures.lungeSide(3f, it) }

    @Test
    fun `a clean set of lunges scores 90 or more with nothing to fix`() {
        val sim = Simulation(LungeAnalyzer())
        standing(sim).cycles(5, from = 3f, to = 88f, periodMs = 3600) { angle, t -> Figures.lungeSide(angle, t) }
        assertCleanSet(sim, 5)
        for (rep in sim.reps) assertEquals(88f, rep.checkOf("lunge_depth").value!!, 2f)
    }

    @Test
    fun `counts split squats that never bring the feet together`() {
        val sim = Simulation(LungeAnalyzer())
        // At the top of a split squat the front thigh is already some way off vertical.
        sim.hold(600) { Figures.lungeSide(22f, it) }
            .cycles(4, from = 22f, to = 86f, periodMs = 3000) { angle, t -> Figures.lungeSide(angle, t) }
        assertCleanSet(sim, 4)
    }

    @Test
    fun `flags a lunge that stops well above parallel`() {
        val sim = Simulation(LungeAnalyzer())
        standing(sim).cycles(3, from = 3f, to = 55f, periodMs = 3600) { angle, t -> Figures.lungeSide(angle, t) }
        assertFlagged(sim, 3, "lunge_shallow", "lunge_depth")
        assertEquals(setOf("lunge_shallow"), sim.faultIds())
    }

    @Test
    fun `the deeper the lunge the higher the score`() {
        val scores = listOf(50f, 58f, 66f, 86f).map { depth ->
            val sim = Simulation(LungeAnalyzer())
            standing(sim).cycles(1, from = 3f, to = depth, periodMs = 3600) { angle, t -> Figures.lungeSide(angle, t) }
            sim.reps.single().score
        }
        assertEquals(scores.sorted(), scores)
        assertTrue("$scores", scores.first() < scores.last())
    }

    @Test
    fun `ignores a slight dip of the knees`() {
        val sim = Simulation(LungeAnalyzer())
        standing(sim).cycles(3, from = 3f, to = 40f) { angle, t -> Figures.lungeSide(angle, t) }
        assertTrue(sim.reps.isEmpty())
    }

    @Test
    fun `flags the front knee travelling far past the foot`() {
        val sim = Simulation(LungeAnalyzer())
        standing(sim).cycles(2, from = 3f, to = 88f, periodMs = 3600) { angle, t ->
            Figures.lungeSide(angle, t, shinLean = angle * 0.6f)
        }
        assertFlagged(sim, 2, "lunge_knee_forward", "lunge_knee")
        assertEquals(setOf("lunge_knee_forward"), sim.faultIds())
        assertTrue(sim.reps.all { it.checkOf("lunge_depth").grade == Grade.ON_TARGET })
    }

    @Test
    fun `flags folding forward over the front leg`() {
        val sim = Simulation(LungeAnalyzer())
        standing(sim).cycles(2, from = 3f, to = 88f, periodMs = 3600) { angle, t ->
            Figures.lungeSide(angle, t, torsoTilt = 4f + angle * 0.6f)
        }
        assertFlagged(sim, 2, "lunge_chest_down", "lunge_torso")
        assertEquals(setOf("lunge_chest_down"), sim.faultIds())
    }

    @Test
    fun `flags bouncing at the bottom without standing up`() {
        val sim = Simulation(LungeAnalyzer())
        standing(sim)
        sim.cycles(1, from = 3f, to = 88f, restMs = 0) { angle, t -> Figures.lungeSide(angle, t) }
        sim.cycles(2, from = 52f, to = 88f, periodMs = 1800, restMs = 0) { angle, t -> Figures.lungeSide(angle, t) }
        sim.hold(800) { Figures.lungeSide(3f, it) }
        assertTrue("got ${sim.faultIds()}", "lunge_no_lockout" in sim.faultIds())
        assertTrue(sim.reps.any { it.checkOf("lunge_stand").grade == Grade.FIX })
    }

    @Test
    fun `stays accurate with jittery keypoints`() {
        val noise = Random(7)
        val sim = Simulation(LungeAnalyzer())
        sim.hold(600) { Figures.lungeSide(3f, it, noise = noise) }
            .cycles(6, from = 3f, to = 88f, periodMs = 3000) { angle, t -> Figures.lungeSide(angle, t, noise = noise) }
        assertEquals(sim.describe(), 6, sim.good)
        assertEquals(0, sim.bad)
    }

    @Test
    fun `standing still is not a lunge, even with jittery keypoints`() {
        val noise = Random(21)
        val sim = Simulation(LungeAnalyzer())
        sim.hold(4000) { Figures.lungeSide(3f, it, noise = noise) }
        assertTrue(sim.reps.isEmpty())
        assertEquals(Stage.READY, sim.last.stage)
        // Nor is standing still in a split stance.
        sim.hold(4000) { Figures.lungeSide(22f, it, noise = noise) }
        assertTrue(sim.reps.isEmpty())
        assertEquals(Stage.READY, sim.last.stage)
    }

    @Test
    fun `asks for the legs, and for a side view`() {
        val analyzer = LungeAnalyzer()
        val hidden = setOf(Joint.LEFT_ANKLE, Joint.RIGHT_ANKLE, Joint.LEFT_KNEE, Joint.RIGHT_KNEE)
        val noLegs = analyzer.analyze(Figures.lungeSide(3f, 0, hidden = hidden))
        assertEquals(Stage.POSITIONING, noLegs.stage)
        assertNull(noLegs.formOk)

        val frontal = analyzer.analyze(Figures.squatFront(3f, 33))
        assertEquals(Stage.POSITIONING, frontal.stage)
        assertEquals("Turn side-on to the camera", frontal.message)
    }

    @Test
    fun `phases are named for a lunge`() {
        assertEquals(listOf("stand", "down", "bottom", "up"), LungeAnalyzer().phaseNames)
    }
}
