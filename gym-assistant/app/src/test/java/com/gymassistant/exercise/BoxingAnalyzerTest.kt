package com.gymassistant.exercise

import com.gymassistant.Figures
import com.gymassistant.Simulation
import com.gymassistant.pose.Joint
import com.gymassistant.pose.PoseSmoother
import kotlin.random.Random
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class BoxingAnalyzerTest {
    private fun guard(sim: Simulation) = sim.hold(500) { Figures.punchSide(45f, it) }

    private fun RepResult.check(id: String): CheckResult =
        checks.firstOrNull { it.check.id == id } ?: throw AssertionError("no $id in ${checks.map { it.check.id }}")

    @Test
    fun `counts fast straight punches as good`() {
        val sim = Simulation(BoxingAnalyzer())
        // A punch out and back in 0.4 s, which is about twelve camera frames.
        guard(sim).cycles(6, from = 45f, to = 170f, periodMs = 400, restMs = 250) { angle, t -> Figures.punchSide(angle, t) }
        assertEquals(6, sim.good)
        assertEquals(0, sim.bad)
        for (rep in sim.reps) {
            assertEquals(100, rep.score)
            assertTrue("strike ${rep.loweringMs}", rep.loweringMs in 60..300)
            assertTrue(rep.check("punch_extension").value!! >= 160f)
            assertEquals(Grade.ON_TARGET, rep.check("punch_guard").grade)
        }
    }

    @Test
    fun `counts slow practice punches too`() {
        val sim = Simulation(BoxingAnalyzer())
        guard(sim).cycles(3, from = 45f, to = 170f, periodMs = 2400) { angle, t -> Figures.punchSide(angle, t) }
        assertEquals(3, sim.good)
        // Slow is not a fault: it only costs a few points.
        for (rep in sim.reps) {
            assertEquals(Grade.BORDERLINE, rep.check("punch_strike_time").grade)
            assertTrue(rep.score in 90..99)
        }
    }

    @Test
    fun `a punch that stops short is flagged`() {
        val sim = Simulation(BoxingAnalyzer())
        guard(sim).cycles(3, from = 45f, to = 135f, periodMs = 500) { angle, t -> Figures.punchSide(angle, t) }
        assertEquals(3, sim.bad)
        assertEquals(setOf("punch_short"), sim.faultIds())
        assertTrue(sim.reps.all { it.check("punch_extension").grade == Grade.FIX && it.score < 85 })
    }

    @Test
    fun `dropping the other hand while punching is flagged`() {
        val sim = Simulation(BoxingAnalyzer())
        // The guard hand sinks to chest height as the punch goes out.
        guard(sim).cycles(3, from = 45f, to = 170f, periodMs = 600) { angle, t ->
            val out = (angle - 45f) / 125f
            Figures.punchSide(angle, t, guardElbowAngle = 45f + 75f * out, guardSwing = 20f - 15f * out)
        }
        assertEquals(3, sim.bad)
        assertEquals(setOf("punch_guard_down"), sim.faultIds())
        assertTrue(sim.reps.all { it.check("punch_guard").grade == Grade.FIX })
    }

    @Test
    fun `leaning far into the punch is flagged`() {
        val sim = Simulation(BoxingAnalyzer())
        guard(sim).cycles(3, from = 45f, to = 170f, periodMs = 700) { angle, t ->
            Figures.punchSide(angle, t, torsoTilt = 4f + 34f * (angle - 45f) / 125f)
        }
        assertEquals(3, sim.bad)
        assertTrue("punch_overreach" in sim.faultIds())
    }

    @Test
    fun `not coming back to the guard between punches is flagged`() {
        val sim = Simulation(BoxingAnalyzer())
        guard(sim)
        sim.cycles(1, from = 45f, to = 170f, periodMs = 500, restMs = 0) { angle, t -> Figures.punchSide(angle, t) }
        sim.cycles(2, from = 118f, to = 170f, periodMs = 500, restMs = 0) { angle, t -> Figures.punchSide(angle, t) }
        sim.hold(400) { Figures.punchSide(45f, it) }
        assertTrue("punch_no_return" in sim.faultIds())
    }

    @Test
    fun `arms hanging by the sides, and raising them to the guard, are not a punch`() {
        val sim = Simulation(BoxingAnalyzer())
        fun hanging(t: Long) = Figures.punchSide(172f, t, guardElbowAngle = 172f, guardSwing = 5f, punchSwing = 5f)
        // Both arms straight down: as straight as a punch, but nowhere near a guard.
        sim.hold(1500, ::hanging)
        assertEquals("Hands up in your guard", sim.last.message)
        // The hands come up by bending the elbows.
        for (step in 0..12) {
            val k = step / 12f
            val angle = 172f - 127f * k
            sim.frame { Figures.punchSide(angle, it, guardElbowAngle = angle, guardSwing = 5f + 15f * k, punchSwing = 5f + 15f * k) }
        }
        sim.hold(600) { Figures.punchSide(45f, it) }
        assertEquals(0, sim.reps.size)
        // And from there a punch counts.
        sim.cycles(1, from = 45f, to = 170f, periodMs = 400) { angle, t -> Figures.punchSide(angle, t) }
        assertEquals(1, sim.good)
    }

    @Test
    fun `works when the far arm is hidden behind the body`() {
        val hidden = setOf(Joint.RIGHT_ELBOW, Joint.RIGHT_WRIST)
        val sim = Simulation(BoxingAnalyzer())
        sim.hold(500) { Figures.punchSide(45f, it, hidden = hidden) }
            .cycles(4, from = 45f, to = 170f, periodMs = 500) { angle, t -> Figures.punchSide(angle, t, hidden = hidden) }
        assertEquals(4, sim.good)
        // What cannot be seen is left out of the score rather than guessed.
        assertTrue(sim.reps.all { rep -> rep.checks.none { it.check.id == "punch_guard" } })
    }

    @Test
    fun `fast punches survive the smoothing and jitter of real tracking`() {
        val noise = Random(11)
        val analyzer = BoxingAnalyzer()
        val smoother = PoseSmoother()
        val reps = ArrayList<RepResult>()
        var t = 0L
        fun feed(angle: Float) {
            analyzer.analyze(smoother.smooth(Figures.punchSide(angle, t, noise = noise))).completedRep?.let { reps += it }
            t += 33
        }
        repeat(15) { feed(45f) }
        repeat(8) {
            // Out in 5 frames, a moment at full reach, back in 6, then the guard.
            for (angle in listOf(70f, 105f, 140f, 163f, 170f, 170f, 160f, 135f, 105f, 75f, 55f, 45f)) feed(angle)
            repeat(8) { feed(45f) }
        }
        assertEquals(8, reps.size)
        assertTrue("faults ${reps.map { it.faults.map { f -> f.id } }}", reps.all { it.correct })
        assertTrue(reps.all { it.score >= 95 })
    }

    @Test
    fun `phases are named for a punch`() {
        assertEquals(listOf("guard", "punch", "reach", "back"), BoxingAnalyzer().phaseNames)
    }
}
