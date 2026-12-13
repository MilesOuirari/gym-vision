package com.gymassistant.exercise

import com.gymassistant.Figures
import com.gymassistant.Simulation
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class PlankAnalyzerTest {
    @Test
    fun `times a hold with a straight body line`() {
        val sim = Simulation(PlankAnalyzer())
        sim.hold(10_000) { Figures.pushUpSide(165f, it) }
        assertEquals(Stage.HOLDING, sim.last.stage)
        assertEquals(true, sim.last.formOk)
        assertEquals(10_000f, sim.last.holdMs.toFloat(), 100f)
    }

    @Test
    fun `stops the clock while the hips sag and resumes after`() {
        val sim = Simulation(PlankAnalyzer())
        sim.hold(4000) { Figures.pushUpSide(165f, it) }
        sim.hold(3000) { Figures.pushUpSide(165f, it, hipOffset = 42f) }
        assertEquals(false, sim.last.formOk)
        assertEquals("hips_sag", sim.last.activeFaults.single().id)
        val heldDuringSag = sim.last.holdMs
        assertTrue("clock kept running: $heldDuringSag", heldDuringSag < 4500)

        sim.hold(2000) { Figures.pushUpSide(165f, it) }
        assertEquals(true, sim.last.formOk)
        assertEquals(heldDuringSag + 2000f, sim.last.holdMs.toFloat(), 100f)
    }

    @Test
    fun `flags hips held too high`() {
        val sim = Simulation(PlankAnalyzer())
        sim.hold(2000) { Figures.pushUpSide(165f, it, hipOffset = -50f) }
        assertEquals("hips_high", sim.last.activeFaults.single().id)
    }

    @Test
    fun `starts a new hold after getting up, and keeps the best`() {
        val sim = Simulation(PlankAnalyzer())
        sim.hold(6000) { Figures.pushUpSide(165f, it) }
        sim.hold(3000) { Figures.squatSide(3f, it) } // standing up
        assertEquals(Stage.POSITIONING, sim.last.stage)
        sim.hold(2000) { Figures.pushUpSide(165f, it) }
        assertEquals(2000f, sim.last.holdMs.toFloat(), 600f)
        assertEquals(6000f, sim.last.bestHoldMs.toFloat(), 100f)
    }
}
