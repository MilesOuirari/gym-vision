package com.gymassistant.exercise

import com.gymassistant.Figures
import com.gymassistant.Simulation
import com.gymassistant.exercise.SetAssertions.assertCleanSet
import com.gymassistant.exercise.SetAssertions.assertFlagged
import com.gymassistant.exercise.SetAssertions.checkOf
import com.gymassistant.exercise.SetAssertions.describe
import com.gymassistant.pose.Joint
import com.gymassistant.pose.PoseSmoother
import kotlin.random.Random
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class JumpingJackAnalyzerTest {
    private fun together(sim: Simulation) = sim.hold(500) { Figures.jackFront(0f, it) }

    @Test
    fun `a clean set of jumping jacks scores 90 or more with nothing to fix`() {
        val sim = Simulation(JumpingJackAnalyzer())
        // One jack in 0.8 s, with a short landing in between.
        together(sim).cycles(8, from = 0f, to = 1f, periodMs = 800, restMs = 100) { open, t -> Figures.jackFront(open, t) }
        assertCleanSet(sim, 8)
        for (rep in sim.reps) {
            assertEquals(sim.describe(), 100, rep.score)
            assertTrue(rep.checkOf("jack_arms").value!! >= 170f)
            assertTrue(rep.checkOf("jack_feet").value!! >= 160f)
            assertTrue("jump ${rep.loweringMs}", rep.loweringMs in 150..500)
        }
    }

    @Test
    fun `counts slow practice jacks too`() {
        val sim = Simulation(JumpingJackAnalyzer())
        together(sim).cycles(3, from = 0f, to = 1f, periodMs = 2400) { open, t -> Figures.jackFront(open, t) }
        assertEquals(3, sim.good)
        // Slow is not a fault: it only costs a few points.
        for (rep in sim.reps) {
            assertEquals(Grade.BORDERLINE, rep.checkOf("jack_jump_time").grade)
            assertTrue(rep.score in 90..99)
        }
    }

    @Test
    fun `flags arms that only come up half-way`() {
        val sim = Simulation(JumpingJackAnalyzer())
        together(sim).cycles(4, from = 0f, to = 0.68f, periodMs = 800, restMs = 100) { open, t -> Figures.jackFront(open, t, feet = open / 0.68f) }
        assertFlagged(sim, 4, "jack_arms_low", "jack_arms")
        assertEquals(setOf("jack_arms_low"), sim.faultIds())
    }

    @Test
    fun `flags feet that hardly leave each other`() {
        val sim = Simulation(JumpingJackAnalyzer())
        together(sim).cycles(4, from = 0f, to = 1f, periodMs = 800, restMs = 100) { open, t -> Figures.jackFront(open, t, feet = open * 0.3f) }
        assertFlagged(sim, 4, "jack_feet_narrow", "jack_feet")
        assertEquals(setOf("jack_feet_narrow"), sim.faultIds())
        assertTrue(sim.reps.all { it.checkOf("jack_arms").grade == Grade.ON_TARGET })
    }

    @Test
    fun `narrow feet are caught at a fast pace too`() {
        val sim = Simulation(JumpingJackAnalyzer())
        // Two jacks a second.
        together(sim).cycles(6, from = 0f, to = 1f, periodMs = 500, restMs = 60) { open, t -> Figures.jackFront(open, t, feet = open * 0.3f) }
        assertFlagged(sim, 6, "jack_feet_narrow", "jack_feet")
    }

    @Test
    fun `feet that only just get wide enough are not held against the jump`() {
        val sim = Simulation(JumpingJackAnalyzer())
        // 127% of the shoulders' width at the widest: past the mark, if not by much.
        together(sim).cycles(4, from = 0f, to = 1f, periodMs = 800, restMs = 100) { open, t -> Figures.jackFront(open, t, feet = open * 0.67f) }
        assertCleanSet(sim, 4)
    }

    @Test
    fun `ignores arms swinging a little at the sides`() {
        val sim = Simulation(JumpingJackAnalyzer())
        together(sim).cycles(4, from = 0f, to = 0.3f, periodMs = 800) { open, t -> Figures.jackFront(open, t) }
        assertTrue(sim.reps.isEmpty())
    }

    @Test
    fun `flags arms that do not come down between jumps`() {
        val sim = Simulation(JumpingJackAnalyzer())
        together(sim)
        sim.cycles(1, from = 0f, to = 1f, periodMs = 800, restMs = 0) { open, t -> Figures.jackFront(open, t) }
        sim.cycles(3, from = 0.45f, to = 1f, periodMs = 700, restMs = 0) { open, t -> Figures.jackFront(open, t) }
        sim.hold(400) { Figures.jackFront(0f, it) }
        assertTrue("got ${sim.faultIds()}", "jack_no_return" in sim.faultIds())
        assertTrue(sim.reps.any { it.checkOf("jack_return").grade == Grade.FIX })
    }

    @Test
    fun `asks for the feet before the first jump, and does without them in mid-air`() {
        val feet = setOf(Joint.LEFT_ANKLE, Joint.RIGHT_ANKLE)
        val sim = Simulation(JumpingJackAnalyzer())
        sim.hold(500) { Figures.jackFront(0f, it, hidden = feet) }
        assertEquals(Stage.POSITIONING, sim.last.stage)
        assertEquals("Step back — feet in view", sim.last.message)

        // The feet are seen standing, and lost while the body is off the ground.
        sim.hold(500) { Figures.jackFront(0f, it) }
        sim.cycles(3, from = 0f, to = 1f, periodMs = 800, restMs = 150) { open, t ->
            Figures.jackFront(open, t, hidden = if (open > 0.25f) feet else emptySet())
        }
        assertEquals(sim.describe(), 3, sim.good)
        // What cannot be seen is left out of the score rather than guessed.
        assertTrue(sim.describe(), sim.reps.all { rep -> rep.checks.none { it.check.id == "jack_feet" } })
    }

    @Test
    fun `fast jacks survive the smoothing and jitter of real tracking`() {
        val noise = Random(31)
        val analyzer = JumpingJackAnalyzer()
        val smoother = PoseSmoother()
        val reps = ArrayList<RepResult>()
        var t = 0L
        fun feed(open: Float) {
            analyzer.analyze(smoother.smooth(Figures.jackFront(open, t, noise = noise))).completedRep?.let { reps += it }
            t += 33
        }
        repeat(15) { feed(0f) }
        repeat(10) {
            // Out in 7 frames, a moment at the top, back in 7, then the landing.
            for (open in listOf(0.1f, 0.3f, 0.5f, 0.7f, 0.85f, 0.95f, 1f, 1f, 0.95f, 0.85f, 0.7f, 0.5f, 0.3f, 0.1f)) feed(open)
            repeat(4) { feed(0f) }
        }
        assertEquals(10, reps.size)
        assertTrue("faults ${reps.map { it.faults.map { f -> f.id } }}", reps.all { it.correct })
        assertTrue("scores ${reps.map { it.score }}", reps.all { it.score >= 90 })
    }

    @Test
    fun `standing still is not a jumping jack, even with jittery keypoints`() {
        val noise = Random(9)
        val sim = Simulation(JumpingJackAnalyzer())
        sim.hold(4000) { Figures.jackFront(0f, it, noise = noise) }
        assertTrue(sim.reps.isEmpty())
        assertEquals(Stage.READY, sim.last.stage)
    }

    @Test
    fun `asks a person standing side-on to face the camera`() {
        val feedback = JumpingJackAnalyzer().analyze(Figures.curlSide(172f, 0))
        assertEquals(Stage.POSITIONING, feedback.stage)
        assertEquals("Turn to face the camera", feedback.message)
    }

    @Test
    fun `phases are named for a jumping jack`() {
        assertEquals(listOf("together", "out", "wide", "in"), JumpingJackAnalyzer().phaseNames)
    }
}
