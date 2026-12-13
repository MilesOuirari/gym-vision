package com.gymassistant.exercise

import com.gymassistant.Figures
import com.gymassistant.Simulation
import com.gymassistant.pose.Joint
import kotlin.random.Random
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class PushUpAnalyzerTest {
    private fun top(sim: Simulation) = sim.hold(500) { Figures.pushUpSide(168f, it) }

    @Test
    fun `counts full push-ups as correct`() {
        val sim = Simulation(PushUpAnalyzer())
        top(sim).cycles(5, from = 168f, to = 80f, periodMs = 2000) { angle, t -> Figures.pushUpSide(angle, t) }
        assertEquals(5, sim.good)
        assertEquals(0, sim.bad)
    }

    @Test
    fun `flags half push-ups`() {
        val sim = Simulation(PushUpAnalyzer())
        top(sim).cycles(3, from = 168f, to = 115f) { angle, t -> Figures.pushUpSide(angle, t) }
        assertEquals(3, sim.bad)
        assertEquals(setOf("pushup_shallow"), sim.faultIds())
    }

    @Test
    fun `flags sagging hips`() {
        val sim = Simulation(PushUpAnalyzer())
        top(sim).cycles(2, from = 168f, to = 80f) { angle, t -> Figures.pushUpSide(angle, t, hipOffset = 40f) }
        assertEquals(2, sim.bad)
        assertEquals(setOf("hips_sag"), sim.faultIds())
    }

    @Test
    fun `flags piked hips`() {
        val sim = Simulation(PushUpAnalyzer())
        top(sim).cycles(2, from = 168f, to = 80f) { angle, t -> Figures.pushUpSide(angle, t, hipOffset = -48f) }
        assertEquals(2, sim.bad)
        assertEquals(setOf("hips_high"), sim.faultIds())
    }

    @Test
    fun `works from the knees when the ankles are hidden`() {
        val hidden = setOf(Joint.LEFT_ANKLE, Joint.RIGHT_ANKLE)
        val sim = Simulation(PushUpAnalyzer())
        sim.hold(500) { Figures.pushUpSide(168f, it, hidden = hidden) }
            .cycles(3, from = 168f, to = 80f) { angle, t -> Figures.pushUpSide(angle, t, hidden = hidden) }
        assertEquals(3, sim.good)
    }

    @Test
    fun `does not count someone standing and bending their arms`() {
        val sim = Simulation(PushUpAnalyzer())
        sim.cycles(3, from = 170f, to = 50f) { angle, t -> Figures.curlSide(angle, t) }
        assertTrue(sim.reps.isEmpty())
        assertEquals(Stage.POSITIONING, sim.last.stage)
    }

    @Test
    fun `stays accurate with jittery keypoints`() {
        val noise = Random(11)
        val sim = Simulation(PushUpAnalyzer())
        sim.hold(500) { Figures.pushUpSide(168f, it, noise = noise) }
            .cycles(6, from = 168f, to = 78f) { angle, t -> Figures.pushUpSide(angle, t, noise = noise) }
        assertEquals(6, sim.good)
        assertEquals(0, sim.bad)
    }
}
