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

class LateralRaiseAnalyzerTest {
    private fun hanging(sim: Simulation) = sim.hold(600) { Figures.raiseFront(8f, 8f, it) }

    /** 0 with the arms hanging, 1 at shoulder height. */
    private fun raised(angle: Float) = (angle - 8f) / 82f

    @Test
    fun `a clean set of raises scores 90 or more with nothing to fix`() {
        val sim = Simulation(LateralRaiseAnalyzer())
        hanging(sim).cycles(5, from = 8f, to = 90f, periodMs = 4400) { angle, t -> Figures.raiseFront(angle, angle, t) }
        assertCleanSet(sim, 5)
        for (rep in sim.reps) {
            assertEquals(90f, rep.checkOf("raise_height").value!!, 2f)
            assertEquals(sim.describe(), 100, rep.score)
        }
    }

    @Test
    fun `flags raises that stop short of shoulder height`() {
        val sim = Simulation(LateralRaiseAnalyzer())
        hanging(sim).cycles(3, from = 8f, to = 58f, periodMs = 3600) { angle, t -> Figures.raiseFront(angle, angle, t) }
        assertFlagged(sim, 3, "raise_low", "raise_height")
        assertEquals(setOf("raise_low"), sim.faultIds())
    }

    @Test
    fun `ignores arms that only drift away from the sides`() {
        val sim = Simulation(LateralRaiseAnalyzer())
        hanging(sim).cycles(3, from = 8f, to = 36f) { angle, t -> Figures.raiseFront(angle, angle, t) }
        assertTrue(sim.reps.isEmpty())
    }

    @Test
    fun `flags one arm lagging behind`() {
        val sim = Simulation(LateralRaiseAnalyzer())
        hanging(sim).cycles(2, from = 8f, to = 100f, periodMs = 3600) { angle, t ->
            Figures.raiseFront(angle, 8f + (angle - 8f) * 0.68f, t)
        }
        assertFlagged(sim, 2, "raise_uneven", "raise_even")
        assertEquals(setOf("raise_uneven"), sim.faultIds())
    }

    @Test
    fun `flags shrugging the shoulders up to the ears`() {
        val sim = Simulation(LateralRaiseAnalyzer())
        hanging(sim).cycles(2, from = 8f, to = 90f, periodMs = 3600) { angle, t ->
            Figures.raiseFront(angle, angle, t, shrug = 0.45f * raised(angle))
        }
        assertFlagged(sim, 2, "raise_shrug", "raise_shrug")
        assertEquals(setOf("raise_shrug"), sim.faultIds())
    }

    @Test
    fun `a little rise of the shoulders is part of the movement`() {
        val sim = Simulation(LateralRaiseAnalyzer())
        hanging(sim).cycles(3, from = 8f, to = 90f, periodMs = 3600) { angle, t ->
            Figures.raiseFront(angle, angle, t, shrug = 0.1f * raised(angle))
        }
        assertCleanSet(sim, 3)
    }

    @Test
    fun `flags leaning the body to get the weights up`() {
        val sim = Simulation(LateralRaiseAnalyzer())
        hanging(sim).cycles(2, from = 8f, to = 90f, periodMs = 3600) { angle, t ->
            Figures.raiseFront(angle, angle, t, lean = 16f * raised(angle))
        }
        assertFlagged(sim, 2, "raise_lean", "raise_lean")
        assertEquals(setOf("raise_lean"), sim.faultIds())
    }

    @Test
    fun `flags not lowering the arms between reps`() {
        val sim = Simulation(LateralRaiseAnalyzer())
        hanging(sim)
        sim.cycles(1, from = 8f, to = 90f, restMs = 0) { angle, t -> Figures.raiseFront(angle, angle, t) }
        sim.cycles(2, from = 50f, to = 90f, periodMs = 1800, restMs = 0) { angle, t -> Figures.raiseFront(angle, angle, t) }
        sim.hold(600) { Figures.raiseFront(8f, 8f, it) }
        assertTrue("got ${sim.faultIds()}", "raise_no_return" in sim.faultIds())
    }

    @Test
    fun `leaves the shrug out of the score when the ears are not in view`() {
        val hidden = setOf(Joint.LEFT_EAR, Joint.RIGHT_EAR)
        val sim = Simulation(LateralRaiseAnalyzer())
        sim.hold(600) { Figures.raiseFront(8f, 8f, it, hidden = hidden) }
            .cycles(3, from = 8f, to = 90f, periodMs = 3600) { angle, t ->
                Figures.raiseFront(angle, angle, t, shrug = 0.45f * raised(angle), hidden = hidden)
            }
        assertEquals(3, sim.good)
        assertTrue(sim.reps.all { rep -> rep.checks.none { it.check.id == "raise_shrug" } })
    }

    @Test
    fun `stays accurate with jittery keypoints`() {
        val noise = Random(17)
        val sim = Simulation(LateralRaiseAnalyzer())
        sim.hold(600) { Figures.raiseFront(8f, 8f, it, noise = noise) }
            .cycles(6, from = 8f, to = 90f, periodMs = 3000) { angle, t -> Figures.raiseFront(angle, angle, t, noise = noise) }
        assertEquals(sim.describe(), 6, sim.good)
        assertEquals(0, sim.bad)
    }

    @Test
    fun `standing still is not a raise, even with jittery keypoints`() {
        val noise = Random(2)
        val sim = Simulation(LateralRaiseAnalyzer())
        sim.hold(4000) { Figures.raiseFront(8f, 8f, it, noise = noise) }
        assertTrue(sim.reps.isEmpty())
        assertEquals(Stage.READY, sim.last.stage)
    }

    @Test
    fun `asks a person standing side-on to face the camera`() {
        val sim = Simulation(LateralRaiseAnalyzer())
        sim.cycles(2, from = 172f, to = 42f) { angle, t -> Figures.curlSide(angle, t) }
        assertEquals(Stage.POSITIONING, sim.last.stage)
        assertEquals("Turn to face the camera", sim.last.message)
        assertTrue(sim.reps.isEmpty())
    }

    @Test
    fun `phases are named for a raise`() {
        assertEquals(listOf("down", "raise", "top", "lower"), LateralRaiseAnalyzer().phaseNames)
    }
}
