package com.gymassistant.exercise

import com.gymassistant.Figures
import com.gymassistant.Simulation
import com.gymassistant.pose.Joint
import kotlin.random.Random
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class SquatAnalyzerTest {
    private fun standing(sim: Simulation) = sim.hold(600) { Figures.squatSide(3f, it) }

    @Test
    fun `counts full-depth squats from the side as correct`() {
        val sim = Simulation(SquatAnalyzer())
        standing(sim).cycles(5, from = 3f, to = 92f) { angle, t -> Figures.squatSide(angle, t) }
        assertEquals(5, sim.good)
        assertEquals(0, sim.bad)
    }

    @Test
    fun `counts full-depth squats from the front as correct`() {
        val sim = Simulation(SquatAnalyzer())
        sim.hold(600) { Figures.squatFront(3f, it) }
            .cycles(4, from = 3f, to = 90f) { angle, t -> Figures.squatFront(angle, t) }
        assertEquals(4, sim.good)
        assertEquals(0, sim.bad)
    }

    @Test
    fun `flags a squat that stops above parallel`() {
        val sim = Simulation(SquatAnalyzer())
        standing(sim).cycles(3, from = 3f, to = 55f) { angle, t -> Figures.squatSide(angle, t) }
        assertEquals(0, sim.good)
        assertEquals(3, sim.bad)
        assertEquals(setOf("squat_shallow"), sim.faultIds())
    }

    @Test
    fun `ignores a slight knee bend`() {
        val sim = Simulation(SquatAnalyzer())
        standing(sim).cycles(3, from = 3f, to = 30f) { angle, t -> Figures.squatSide(angle, t) }
        assertTrue(sim.reps.isEmpty())
    }

    @Test
    fun `flags folding forward at the hips`() {
        val sim = Simulation(SquatAnalyzer())
        standing(sim).cycles(2, from = 3f, to = 92f) { angle, t ->
            Figures.squatSide(angle, t, torsoTilt = angle * 0.8f)
        }
        assertEquals(2, sim.bad)
        assertEquals(setOf("squat_chest_down"), sim.faultIds())
    }

    @Test
    fun `flags knees caving in, seen from the front`() {
        val sim = Simulation(SquatAnalyzer())
        sim.hold(600) { Figures.squatFront(3f, it) }.cycles(2, from = 3f, to = 90f) { angle, t ->
            // The knees drift together as the squat gets deeper.
            Figures.squatFront(angle, t, kneeSpread = 1.1f - 0.7f * angle / 90f)
        }
        assertEquals(2, sim.bad)
        assertEquals(setOf("squat_knees_in"), sim.faultIds())
    }

    @Test
    fun `flags bouncing without standing up`() {
        val sim = Simulation(SquatAnalyzer())
        standing(sim)
        // Three squats that only come half-way up in between, then a proper finish.
        sim.cycles(1, from = 3f, to = 92f, restMs = 0) { angle, t -> Figures.squatSide(angle, t) }
        // From the bottom, rise only to 50 degrees and go down again, twice.
        sim.cycles(2, from = 50f, to = 92f, periodMs = 1800, restMs = 0) { angle, t -> Figures.squatSide(angle, t) }
        sim.hold(800) { Figures.squatSide(3f, it) }
        assertTrue("expected a no-lockout fault, got ${sim.faultIds()}", "squat_no_lockout" in sim.faultIds())
    }

    @Test
    fun `stays accurate with jittery keypoints`() {
        val noise = Random(7)
        val sim = Simulation(SquatAnalyzer())
        sim.hold(600) { Figures.squatSide(3f, it, noise = noise) }
            .cycles(6, from = 3f, to = 92f) { angle, t -> Figures.squatSide(angle, t, noise = noise) }
        assertEquals(6, sim.good)
        assertEquals(0, sim.bad)
    }

    @Test
    fun `asks for the legs when they are out of frame`() {
        val analyzer = SquatAnalyzer()
        val hidden = setOf(Joint.LEFT_ANKLE, Joint.RIGHT_ANKLE, Joint.LEFT_KNEE, Joint.RIGHT_KNEE)
        val feedback = analyzer.analyze(Figures.squatSide(3f, 0, hidden = hidden))
        assertEquals(Stage.POSITIONING, feedback.stage)
        assertNull(feedback.formOk)
    }

    @Test
    fun `reports progress, live guidance and the completed rep`() {
        val analyzer = SquatAnalyzer()
        val sim = Simulation(analyzer)
        standing(sim)
        assertEquals(Stage.READY, sim.last.stage)
        assertEquals(0f, sim.last.progress, 0.05f)

        sim.hold(400) { Figures.squatSide(60f, it) }
        assertEquals(Stage.MOVING, sim.last.stage)
        assertTrue(sim.last.progress in 0.5f..0.95f)
        assertNotNull(sim.last.angle)

        sim.hold(400) { Figures.squatSide(92f, it) }
        assertEquals(1f, sim.last.progress, 0.001f)
        assertEquals("Good depth — drive up", sim.last.message)

        sim.hold(400) { Figures.squatSide(3f, it) }
        assertEquals(1, sim.reps.size)
        assertEquals(1, sim.last.goodReps)

        analyzer.reset()
        assertEquals(0, analyzer.analyze(Figures.squatSide(3f, sim.timeMs)).totalReps)
    }
}
