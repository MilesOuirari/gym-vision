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

class BentOverRowAnalyzerTest {
    private fun hanging(sim: Simulation) = sim.hold(600) { Figures.rowSide(0f, it) }

    @Test
    fun `a clean set of rows scores 90 or more with nothing to fix`() {
        val sim = Simulation(BentOverRowAnalyzer())
        hanging(sim).cycles(5, from = 0f, to = 1f, periodMs = 3600) { pull, t -> Figures.rowSide(pull, t) }
        assertCleanSet(sim, 5)
        for (rep in sim.reps) {
            assertEquals(0f, rep.checkOf("row_pull").value!!, 2f)
            assertEquals(55f, rep.checkOf("row_torso").value!!, 2f)
            assertEquals(sim.describe(), 100, rep.score)
        }
    }

    @Test
    fun `works with the torso parallel to the floor`() {
        val sim = Simulation(BentOverRowAnalyzer())
        sim.hold(600) { Figures.rowSide(0f, it, torsoTilt = 85f) }
            .cycles(4, from = 0f, to = 0.95f, periodMs = 3600) { pull, t -> Figures.rowSide(pull, t, torsoTilt = 85f) }
        assertCleanSet(sim, 4)
    }

    @Test
    fun `flags a pull that stops well short of the back`() {
        val sim = Simulation(BentOverRowAnalyzer())
        hanging(sim).cycles(3, from = 0f, to = 0.42f, periodMs = 3600) { pull, t -> Figures.rowSide(pull, t) }
        assertFlagged(sim, 3, "row_short", "row_pull")
        assertEquals(setOf("row_short"), sim.faultIds())
    }

    @Test
    fun `ignores a twitch of the arms`() {
        val sim = Simulation(BentOverRowAnalyzer())
        hanging(sim).cycles(3, from = 0f, to = 0.2f) { pull, t -> Figures.rowSide(pull, t) }
        assertTrue(sim.reps.isEmpty())
    }

    @Test
    fun `flags rowing while standing too upright`() {
        val sim = Simulation(BentOverRowAnalyzer())
        sim.hold(600) { Figures.rowSide(0f, it, torsoTilt = 25f) }
            .cycles(2, from = 0f, to = 1f, periodMs = 3600) { pull, t -> Figures.rowSide(pull, t, torsoTilt = 25f) }
        assertFlagged(sim, 2, "row_upright", "row_torso")
        assertEquals(setOf("row_upright"), sim.faultIds())
    }

    @Test
    fun `flags heaving the weight up with the back`() {
        val sim = Simulation(BentOverRowAnalyzer())
        // The torso rises to meet the weight and drops again.
        hanging(sim).cycles(2, from = 0f, to = 1f, periodMs = 3600) { pull, t -> Figures.rowSide(pull, t, torsoTilt = 55f - 22f * pull) }
        assertFlagged(sim, 2, "row_swing", "row_swing")
        assertEquals(setOf("row_swing"), sim.faultIds())
    }

    @Test
    fun `flags not letting the arms hang between reps`() {
        val sim = Simulation(BentOverRowAnalyzer())
        hanging(sim)
        sim.cycles(1, from = 0f, to = 1f, restMs = 0) { pull, t -> Figures.rowSide(pull, t) }
        sim.cycles(2, from = 0.3f, to = 1f, periodMs = 1800, restMs = 0) { pull, t -> Figures.rowSide(pull, t) }
        sim.hold(600) { Figures.rowSide(0f, it) }
        assertTrue("got ${sim.faultIds()}", "row_no_return" in sim.faultIds())
    }

    @Test
    fun `works when the forearm is out of view`() {
        val hidden = setOf(Joint.LEFT_WRIST, Joint.RIGHT_WRIST)
        val sim = Simulation(BentOverRowAnalyzer())
        sim.hold(600) { Figures.rowSide(0f, it, hidden = hidden) }
            .cycles(3, from = 0f, to = 1f, periodMs = 3600) { pull, t -> Figures.rowSide(pull, t, hidden = hidden) }
        assertEquals(3, sim.good)
        assertNull(sim.last.angle)
    }

    @Test
    fun `stays accurate with jittery keypoints`() {
        val noise = Random(19)
        val sim = Simulation(BentOverRowAnalyzer())
        sim.hold(600) { Figures.rowSide(0f, it, noise = noise) }
            .cycles(6, from = 0f, to = 1f, periodMs = 3000) { pull, t -> Figures.rowSide(pull, t, noise = noise) }
        assertEquals(sim.describe(), 6, sim.good)
        assertEquals(0, sim.bad)
    }

    @Test
    fun `holding the hinge without pulling is not a row, even with jittery keypoints`() {
        val noise = Random(4)
        val sim = Simulation(BentOverRowAnalyzer())
        sim.hold(4000) { Figures.rowSide(0f, it, noise = noise) }
        assertTrue(sim.reps.isEmpty())
        assertEquals(Stage.READY, sim.last.stage)
    }

    @Test
    fun `a person standing upright is asked to hinge forward`() {
        val sim = Simulation(BentOverRowAnalyzer())
        // Standing and curling: the arms move, but this is no row.
        sim.cycles(3, from = 172f, to = 42f) { angle, t -> Figures.curlSide(angle, t) }
        assertTrue(sim.reps.isEmpty())
        assertEquals(Stage.POSITIONING, sim.last.stage)
        assertEquals("Hinge forward — chest toward the floor", sim.last.message)
    }

    @Test
    fun `phases are named for a row`() {
        assertEquals(listOf("hang", "pull", "top", "lower"), BentOverRowAnalyzer().phaseNames)
    }
}
