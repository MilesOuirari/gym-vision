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

class GluteBridgeAnalyzerTest {
    private fun lying(sim: Simulation) = sim.hold(600) { Figures.bridgeSide(0f, it) }

    @Test
    fun `a clean set of bridges scores 90 or more with nothing to fix`() {
        val sim = Simulation(GluteBridgeAnalyzer())
        lying(sim).cycles(5, from = 0f, to = 1f, periodMs = 3600) { lift, t -> Figures.bridgeSide(lift, t) }
        assertCleanSet(sim, 5)
        for (rep in sim.reps) {
            assertEquals(180f, rep.checkOf("bridge_extension").value!!, 3f)
            assertTrue(rep.checkOf("bridge_hold").value!! >= 0.5f)
            assertEquals(sim.describe(), 100, rep.score)
        }
    }

    @Test
    fun `flags hips that stop short of a straight line`() {
        val sim = Simulation(GluteBridgeAnalyzer())
        lying(sim).cycles(3, from = 0f, to = 0.6f, periodMs = 3600) { lift, t -> Figures.bridgeSide(lift, t) }
        assertFlagged(sim, 3, "bridge_low", "bridge_extension")
        assertEquals(setOf("bridge_low"), sim.faultIds())
    }

    @Test
    fun `the higher the hips the higher the score`() {
        val scores = listOf(0.58f, 0.63f, 0.68f, 1f).map { height ->
            val sim = Simulation(GluteBridgeAnalyzer())
            lying(sim).cycles(1, from = 0f, to = height, periodMs = 3600) { lift, t -> Figures.bridgeSide(lift, t) }
            sim.reps.single().score
        }
        assertEquals(scores.sorted(), scores)
        assertTrue("$scores", scores.first() < scores.last())
    }

    @Test
    fun `ignores hips that barely leave the floor`() {
        val sim = Simulation(GluteBridgeAnalyzer())
        lying(sim).cycles(3, from = 0f, to = 0.3f) { lift, t -> Figures.bridgeSide(lift, t) }
        assertTrue(sim.reps.isEmpty())
    }

    @Test
    fun `flags feet placed too far from the hips`() {
        val sim = Simulation(GluteBridgeAnalyzer())
        sim.hold(600) { Figures.bridgeSide(0f, it, feetOut = 60f) }
            .cycles(2, from = 0f, to = 1f, periodMs = 3600) { lift, t -> Figures.bridgeSide(lift, t, feetOut = 60f) }
        assertFlagged(sim, 2, "bridge_feet", "bridge_shins")
        assertEquals(setOf("bridge_feet"), sim.faultIds())
        assertTrue(sim.reps.all { it.checkOf("bridge_extension").grade == Grade.ON_TARGET })
    }

    @Test
    fun `touching the top without a pause is borderline but the rep still counts`() {
        val sim = Simulation(GluteBridgeAnalyzer())
        // Up and straight down again, a little short of where a held bridge would end.
        lying(sim).cycles(3, from = 0f, to = 0.76f, periodMs = 1500) { lift, t -> Figures.bridgeSide(lift, t) }
        assertEquals(sim.describe(), 3, sim.good)
        for (rep in sim.reps) {
            assertEquals(Grade.BORDERLINE, rep.checkOf("bridge_hold").grade)
            assertTrue(sim.describe(), rep.score in 80..97)
        }
    }

    @Test
    fun `flags not lowering the hips between reps`() {
        val sim = Simulation(GluteBridgeAnalyzer())
        lying(sim)
        sim.cycles(1, from = 0f, to = 1f, restMs = 0) { lift, t -> Figures.bridgeSide(lift, t) }
        sim.cycles(2, from = 0.45f, to = 1f, periodMs = 1800, restMs = 0) { lift, t -> Figures.bridgeSide(lift, t) }
        sim.hold(600) { Figures.bridgeSide(0f, it) }
        assertTrue("got ${sim.faultIds()}", "bridge_no_return" in sim.faultIds())
    }

    @Test
    fun `leaves the feet out of the score when they are out of view`() {
        val hidden = setOf(Joint.LEFT_ANKLE, Joint.RIGHT_ANKLE)
        val sim = Simulation(GluteBridgeAnalyzer())
        sim.hold(600) { Figures.bridgeSide(0f, it, feetOut = 60f, hidden = hidden) }
            .cycles(3, from = 0f, to = 1f, periodMs = 3600) { lift, t -> Figures.bridgeSide(lift, t, feetOut = 60f, hidden = hidden) }
        assertEquals(3, sim.good)
        assertTrue(sim.reps.all { rep -> rep.checks.none { it.check.id == "bridge_shins" } })
    }

    @Test
    fun `stays accurate with jittery keypoints`() {
        val noise = Random(23)
        val sim = Simulation(GluteBridgeAnalyzer())
        sim.hold(600) { Figures.bridgeSide(0f, it, noise = noise) }
            .cycles(6, from = 0f, to = 1f, periodMs = 3000) { lift, t -> Figures.bridgeSide(lift, t, noise = noise) }
        assertEquals(sim.describe(), 6, sim.good)
        assertEquals(0, sim.bad)
    }

    @Test
    fun `lying still is not a bridge, even with jittery keypoints`() {
        val noise = Random(8)
        val sim = Simulation(GluteBridgeAnalyzer())
        sim.hold(4000) { Figures.bridgeSide(0f, it, noise = noise) }
        assertTrue(sim.reps.isEmpty())
        assertEquals(Stage.READY, sim.last.stage)
    }

    @Test
    fun `a person standing, or in a plank, is asked to lie down with the knees bent`() {
        val sim = Simulation(GluteBridgeAnalyzer())
        sim.hold(1000) { Figures.squatSide(3f, it) }
        assertEquals(Stage.POSITIONING, sim.last.stage)
        assertEquals("Lie on your back, knees bent, side-on to the camera", sim.last.message)

        // A plank is as straight as the top of a bridge, but the legs are not bent under it.
        sim.hold(1000) { Figures.pushUpSide(168f, it) }
        assertEquals(Stage.POSITIONING, sim.last.stage)
        assertTrue(sim.reps.isEmpty())
    }

    @Test
    fun `phases are named for a bridge`() {
        assertEquals(listOf("down", "lift", "top", "lower"), GluteBridgeAnalyzer().phaseNames)
    }
}
