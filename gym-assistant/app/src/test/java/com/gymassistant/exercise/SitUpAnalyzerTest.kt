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

class SitUpAnalyzerTest {
    private fun lying(sim: Simulation) = sim.hold(600) { Figures.sitUpSide(2f, it) }

    @Test
    fun `a clean set of sit-ups scores 90 or more with nothing to fix`() {
        val sim = Simulation(SitUpAnalyzer())
        lying(sim).cycles(5, from = 2f, to = 80f, periodMs = 3600) { angle, t -> Figures.sitUpSide(angle, t) }
        assertCleanSet(sim, 5)
        for (rep in sim.reps) assertTrue(sim.describe(), rep.checkOf("situp_range").value!! > 70f)
    }

    @Test
    fun `a crunch that lifts the shoulder blades counts as a full rep`() {
        val sim = Simulation(SitUpAnalyzer())
        lying(sim).cycles(5, from = 2f, to = 30f, periodMs = 3000) { angle, t -> Figures.sitUpSide(angle, t) }
        assertCleanSet(sim, 5)
    }

    @Test
    fun `a controlled crunch is not told to slow down`() {
        val sim = Simulation(SitUpAnalyzer())
        lying(sim).cycles(3, from = 2f, to = 30f, periodMs = 3000) { angle, t -> Figures.sitUpSide(angle, t) }
        for (rep in sim.reps) {
            assertEquals(sim.describe(), Grade.ON_TARGET, rep.checkOf("situp_lowering").grade)
            assertEquals(sim.describe(), 100, rep.score)
        }
    }

    @Test
    fun `flags a crunch that only lifts the head and shoulders a little`() {
        val sim = Simulation(SitUpAnalyzer())
        lying(sim).cycles(3, from = 2f, to = 19f, periodMs = 3000) { angle, t -> Figures.sitUpSide(angle, t) }
        assertFlagged(sim, 3, "situp_low", "situp_range")
        assertEquals(setOf("situp_low"), sim.faultIds())
    }

    @Test
    fun `ignores the shoulders barely leaving the floor`() {
        val sim = Simulation(SitUpAnalyzer())
        lying(sim).cycles(3, from = 2f, to = 12f) { angle, t -> Figures.sitUpSide(angle, t) }
        assertTrue(sim.reps.isEmpty())
    }

    @Test
    fun `flags pulling the head forward on the neck`() {
        val sim = Simulation(SitUpAnalyzer())
        lying(sim).cycles(2, from = 2f, to = 80f, periodMs = 3600) { angle, t ->
            Figures.sitUpSide(angle, t, neckBend = 50f * (angle - 2f) / 78f)
        }
        assertFlagged(sim, 2, "situp_neck", "situp_neck")
        assertEquals(setOf("situp_neck"), sim.faultIds())
    }

    @Test
    fun `flags the feet coming off the floor`() {
        val sim = Simulation(SitUpAnalyzer())
        lying(sim).cycles(2, from = 2f, to = 80f, periodMs = 3600) { angle, t ->
            Figures.sitUpSide(angle, t, footLift = 55f * (angle - 2f) / 78f)
        }
        assertFlagged(sim, 2, "situp_feet", "situp_feet")
        assertEquals(setOf("situp_feet"), sim.faultIds())
    }

    @Test
    fun `dropping back down is borderline but the rep still counts`() {
        val sim = Simulation(SitUpAnalyzer())
        lying(sim).cycles(3, from = 2f, to = 80f, periodMs = 1000) { angle, t -> Figures.sitUpSide(angle, t) }
        assertEquals(sim.describe(), 3, sim.good)
        for (rep in sim.reps) {
            assertEquals(Grade.BORDERLINE, rep.checkOf("situp_lowering").grade)
            assertTrue(rep.score in 90..99)
        }
    }

    @Test
    fun `flags not lowering the shoulders between reps`() {
        val sim = Simulation(SitUpAnalyzer())
        lying(sim)
        sim.cycles(1, from = 2f, to = 80f, restMs = 0) { angle, t -> Figures.sitUpSide(angle, t) }
        sim.cycles(2, from = 15f, to = 80f, periodMs = 1800, restMs = 0) { angle, t -> Figures.sitUpSide(angle, t) }
        sim.hold(600) { Figures.sitUpSide(2f, it) }
        assertTrue("got ${sim.faultIds()}", "situp_no_return" in sim.faultIds())
    }

    @Test
    fun `works on a floor or a camera that is not level`() {
        val sim = Simulation(SitUpAnalyzer())
        // Lying "flat" reads as nine degrees; the lift is counted from there.
        sim.hold(600) { Figures.sitUpSide(9f, it) }
            .cycles(4, from = 9f, to = 85f, periodMs = 3600) { angle, t -> Figures.sitUpSide(angle, t) }
        assertCleanSet(sim, 4)
    }

    @Test
    fun `leaves the neck and the feet out of the score when they are out of view`() {
        val hidden = setOf(Joint.LEFT_EAR, Joint.LEFT_ANKLE, Joint.RIGHT_ANKLE)
        val sim = Simulation(SitUpAnalyzer())
        sim.hold(600) { Figures.sitUpSide(2f, it, hidden = hidden) }
            .cycles(3, from = 2f, to = 80f, periodMs = 3600) { angle, t ->
                Figures.sitUpSide(angle, t, neckBend = 50f, footLift = 55f, hidden = hidden)
            }
        assertEquals(3, sim.good)
        assertTrue(sim.reps.all { rep -> rep.checks.none { it.check.id == "situp_neck" || it.check.id == "situp_feet" } })
    }

    @Test
    fun `stays accurate with jittery keypoints`() {
        val noise = Random(29)
        val sim = Simulation(SitUpAnalyzer())
        sim.hold(600) { Figures.sitUpSide(2f, it, noise = noise) }
            .cycles(6, from = 2f, to = 30f, periodMs = 3000) { angle, t -> Figures.sitUpSide(angle, t, noise = noise) }
        assertEquals(sim.describe(), 6, sim.good)
        assertEquals(0, sim.bad)
    }

    @Test
    fun `lying still is not a sit-up, even with jittery keypoints`() {
        val noise = Random(6)
        val sim = Simulation(SitUpAnalyzer())
        sim.hold(4000) { Figures.sitUpSide(2f, it, noise = noise) }
        assertTrue(sim.reps.isEmpty())
        assertEquals(Stage.READY, sim.last.stage)
    }

    @Test
    fun `a person standing is asked to lie down`() {
        val sim = Simulation(SitUpAnalyzer())
        // Standing and bowing: the torso tips, but nobody is on the floor.
        sim.cycles(2, from = 4f, to = 70f) { angle, t -> Figures.hingeSide(angle, t) }
        assertTrue(sim.reps.isEmpty())
        assertEquals(Stage.POSITIONING, sim.last.stage)
        assertEquals("Lie on your back, knees bent, side-on to the camera", sim.last.message)
    }

    @Test
    fun `phases are named for a sit-up`() {
        assertEquals(listOf("down", "curl", "top", "lower"), SitUpAnalyzer().phaseNames)
    }
}
