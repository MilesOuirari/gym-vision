package com.gymassistant.exercise

import com.gymassistant.Figures
import com.gymassistant.Simulation
import kotlin.random.Random
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class BicepCurlAnalyzerTest {
    private fun hanging(sim: Simulation) = sim.hold(500) { Figures.curlSide(172f, it) }

    @Test
    fun `counts full curls as correct`() {
        val sim = Simulation(BicepCurlAnalyzer())
        hanging(sim).cycles(5, from = 172f, to = 42f) { angle, t -> Figures.curlSide(angle, t) }
        assertEquals(5, sim.good)
        assertEquals(0, sim.bad)
    }

    @Test
    fun `flags curls that stop half-way up`() {
        val sim = Simulation(BicepCurlAnalyzer())
        hanging(sim).cycles(3, from = 172f, to = 90f) { angle, t -> Figures.curlSide(angle, t) }
        assertEquals(3, sim.bad)
        assertEquals(setOf("curl_partial"), sim.faultIds())
    }

    @Test
    fun `flags elbows drifting forward`() {
        val sim = Simulation(BicepCurlAnalyzer())
        hanging(sim).cycles(2, from = 172f, to = 42f) { angle, t ->
            // The upper arm swings forward as the weight comes up.
            Figures.curlSide(angle, t, upperArmSwing = 6f + 50f * (172f - angle) / 130f)
        }
        assertEquals(2, sim.bad)
        assertEquals(setOf("curl_elbow_drift"), sim.faultIds())
    }

    @Test
    fun `flags swinging the body`() {
        val sim = Simulation(BicepCurlAnalyzer())
        hanging(sim).cycles(2, from = 172f, to = 42f) { angle, t ->
            // Leaning back to heave the weight up.
            Figures.curlSide(angle, t, torsoTilt = 2f - 22f * (172f - angle) / 130f)
        }
        assertEquals(2, sim.bad)
        assertTrue("curl_body_swing" in sim.faultIds())
    }

    @Test
    fun `flags not straightening the arms between curls`() {
        val sim = Simulation(BicepCurlAnalyzer())
        hanging(sim)
        sim.cycles(1, from = 172f, to = 42f, restMs = 0) { angle, t -> Figures.curlSide(angle, t) }
        sim.cycles(2, from = 105f, to = 42f, periodMs = 1800, restMs = 0) { angle, t -> Figures.curlSide(angle, t) }
        sim.hold(600) { Figures.curlSide(172f, it) }
        assertTrue("curl_no_extension" in sim.faultIds())
    }

    @Test
    fun `stays accurate with jittery keypoints`() {
        val noise = Random(3)
        val sim = Simulation(BicepCurlAnalyzer())
        sim.hold(500) { Figures.curlSide(172f, it, noise = noise) }
            .cycles(6, from = 172f, to = 40f) { angle, t -> Figures.curlSide(angle, t, noise = noise) }
        assertEquals(6, sim.good)
        assertEquals(0, sim.bad)
    }
}

class ShoulderPressAnalyzerTest {
    private fun racked(sim: Simulation) = sim.hold(500) { Figures.pressFront(0f, 0f, it) }

    @Test
    fun `counts full presses as correct`() {
        val sim = Simulation(ShoulderPressAnalyzer())
        racked(sim).cycles(5, from = 0f, to = 1f) { press, t -> Figures.pressFront(press, press, t) }
        assertEquals(5, sim.good)
        assertEquals(0, sim.bad)
    }

    @Test
    fun `flags presses that stop short of lockout`() {
        val sim = Simulation(ShoulderPressAnalyzer())
        racked(sim).cycles(3, from = 0f, to = 0.6f) { press, t -> Figures.pressFront(press, press, t) }
        assertEquals(3, sim.bad)
        assertEquals(setOf("press_no_lockout"), sim.faultIds())
    }

    @Test
    fun `flags one arm lagging behind`() {
        val sim = Simulation(ShoulderPressAnalyzer())
        racked(sim).cycles(2, from = 0f, to = 1f) { press, t -> Figures.pressFront(press, press * 0.35f, t) }
        assertEquals(2, sim.bad)
        assertTrue("press_uneven" in sim.faultIds())
    }

    @Test
    fun `flags leaning during the press`() {
        val sim = Simulation(ShoulderPressAnalyzer())
        racked(sim).cycles(2, from = 0f, to = 1f) { press, t -> Figures.pressFront(press, press, t, lean = 18f * press) }
        assertEquals(2, sim.bad)
        assertEquals(setOf("press_lean"), sim.faultIds())
    }

    @Test
    fun `asks for the hands to come up when the arms hang down`() {
        val sim = Simulation(ShoulderPressAnalyzer())
        sim.hold(500) { Figures.pressFront(null, null, it) }
        assertEquals(Stage.POSITIONING, sim.last.stage)
        assertTrue(sim.reps.isEmpty())
    }

    @Test
    fun `stays accurate with jittery keypoints`() {
        val noise = Random(5)
        val sim = Simulation(ShoulderPressAnalyzer())
        sim.hold(500) { Figures.pressFront(0f, 0f, it, noise = noise) }
            .cycles(6, from = 0f, to = 1f) { press, t -> Figures.pressFront(press, press, t, noise = noise) }
        assertEquals(6, sim.good)
        assertEquals(0, sim.bad)
    }
}
