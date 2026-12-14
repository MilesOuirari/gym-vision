package com.gymassistant.exercise

import com.gymassistant.Figures
import com.gymassistant.Simulation
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertTrue
import org.junit.Test

class CheckSpecTest {
    private val depth = CheckSpec(
        id = "depth", label = "Depth", unit = "°", pick = Pick.HIGHEST,
        target = 72f, limit = 72f, worst = 46f, weight = 40,
        praise = "deep enough", advice = "Sit deeper", faultIds = setOf("shallow"),
    )
    private val lean = CheckSpec(
        id = "lean", label = "Lean", unit = "°", pick = Pick.HIGHEST_HELD,
        target = 6f, limit = 12f, worst = 25f, weight = 20,
        praise = "upright", advice = "Stay upright", faultIds = setOf("lean"),
    )

    @Test
    fun `a value at or past the target costs nothing`() {
        for (value in listOf(72f, 90f, 120f)) {
            val result = depth.judge(value, faultHeld = false)
            assertEquals(Grade.ON_TARGET, result.grade)
            assertEquals(0f, result.pointsLost, 0f)
        }
        assertEquals(Grade.ON_TARGET, lean.judge(3f, faultHeld = false).grade)
    }

    @Test
    fun `between target and limit is borderline and costs up to half the weight`() {
        val result = lean.judge(9f, faultHeld = false)
        assertEquals(Grade.BORDERLINE, result.grade)
        assertEquals(5f, result.pointsLost, 0.01f)
        assertEquals(10f, lean.judge(12f, faultHeld = false).pointsLost, 0.01f)
    }

    @Test
    fun `a held fault costs from half the weight up to all of it`() {
        val justPast = lean.judge(12.5f, faultHeld = true)
        assertEquals(Grade.FIX, justPast.grade)
        assertTrue(justPast.pointsLost in 10f..11f)
        assertEquals(20f, lean.judge(25f, faultHeld = true).pointsLost, 0.01f)
        assertEquals(20f, lean.judge(60f, faultHeld = true).pointsLost, 0.01f)
        assertEquals(40f, depth.judge(30f, faultHeld = true).pointsLost, 0.01f)
    }

    @Test
    fun `past the limit without a held fault is only borderline`() {
        // A single frame past the limit is not a fault; the rep stays correct, so the check
        // must not read "fix".
        val result = lean.judge(20f, faultHeld = false)
        assertEquals(Grade.BORDERLINE, result.grade)
        assertEquals(10f, result.pointsLost, 0.01f)
    }

    @Test
    fun `points lost grow steadily as the value gets worse`() {
        var previous = -1f
        var value = 80f
        while (value >= 40f) {
            val lost = depth.judge(value, faultHeld = value < 72f).pointsLost
            assertTrue("at $value", lost >= previous)
            previous = lost
            value -= 2f
        }
        assertEquals(40f, previous, 0.01f)
    }

    @Test
    fun `values are written with their unit`() {
        assertEquals("57°", depth.format(57.4f))
        assertEquals("57°", depth.judge(57.4f, faultHeld = true).valueText)
    }
}

class RepScoringTest {
    private fun slowSquats(count: Int, to: Float = 92f, pose: (Float, Long) -> com.gymassistant.pose.Pose) =
        Simulation(SquatAnalyzer()).hold(600) { pose(3f, it) }.cycles(count, from = 3f, to = to, periodMs = 3600, pose = pose)

    private fun RepResult.check(id: String): CheckResult =
        checks.firstOrNull { it.check.id == id } ?: throw AssertionError("no $id in ${checks.map { it.check.id }}")

    @Test
    fun `a clean slow squat scores 100 with every check on target`() {
        val sim = slowSquats(3) { angle, t -> Figures.squatSide(angle, t) }
        assertEquals(3, sim.good)
        for (rep in sim.reps) {
            assertEquals(100, rep.score)
            assertTrue(rep.checks.isNotEmpty())
            assertTrue(rep.checks.all { it.grade == Grade.ON_TARGET })
            assertEquals(92f, rep.check("squat_depth").value!!, 2f)
            assertTrue("lowering ${rep.loweringMs}", rep.loweringMs in 900..1600)
            assertTrue("lifting ${rep.liftingMs}", rep.liftingMs in 500..1600)
        }
    }

    @Test
    fun `a shallow squat loses points on depth only`() {
        val sim = slowSquats(2, to = 60f) { angle, t -> Figures.squatSide(angle, t) }
        assertEquals(2, sim.bad)
        for (rep in sim.reps) {
            val depth = rep.check("squat_depth")
            assertEquals(Grade.FIX, depth.grade)
            assertTrue(depth.value!! < 66f)
            assertEquals(Grade.ON_TARGET, rep.check("squat_torso").grade)
            assertTrue("score ${rep.score}", rep.score in 60..80)
        }
    }

    @Test
    fun `the deeper the squat the higher the score`() {
        val scores = listOf(56f, 64f, 70f, 90f).map { depth ->
            slowSquats(1, to = depth) { angle, t -> Figures.squatSide(angle, t) }.reps.single().score
        }
        assertEquals(scores.sorted(), scores)
        assertTrue(scores.first() < scores.last())
    }

    @Test
    fun `folding forward shows up in the torso check`() {
        val sim = slowSquats(2) { angle, t -> Figures.squatSide(angle, t, torsoTilt = angle * 0.8f) }
        for (rep in sim.reps) {
            assertEquals(Grade.FIX, rep.check("squat_torso").grade)
            assertEquals(Grade.ON_TARGET, rep.check("squat_depth").grade)
            assertTrue(rep.score < 85)
        }
    }

    @Test
    fun `knees caving in shows up in the knee check from the front`() {
        val good = Simulation(SquatAnalyzer()).hold(600) { Figures.squatFront(3f, it) }
            .cycles(2, from = 3f, to = 90f, periodMs = 3600) { angle, t -> Figures.squatFront(angle, t) }
        assertTrue(good.reps.all { it.check("squat_knees").grade == Grade.ON_TARGET && it.score == 100 })

        val caving = Simulation(SquatAnalyzer()).hold(600) { Figures.squatFront(3f, it) }
            .cycles(2, from = 3f, to = 90f, periodMs = 3600) { angle, t -> Figures.squatFront(angle, t, kneeSpread = 0.5f) }
        for (rep in caving.reps) {
            assertEquals(Grade.FIX, rep.check("squat_knees").grade)
            assertTrue(rep.score <= 80)
        }
    }

    @Test
    fun `dropping fast is borderline but the rep still counts as correct`() {
        val sim = Simulation(SquatAnalyzer()).hold(600) { Figures.squatSide(3f, it) }
            .cycles(3, from = 3f, to = 92f, periodMs = 900) { angle, t -> Figures.squatSide(angle, t) }
        assertEquals(3, sim.good)
        for (rep in sim.reps) {
            val tempo = rep.check("squat_lowering")
            assertEquals(Grade.BORDERLINE, tempo.grade)
            assertTrue(rep.score in 90..99)
        }
    }

    @Test
    fun `a correct rep never scores below a faulty one's ceiling`() {
        // Whatever the mix of borderline checks, "correct" reps stay in the upper range.
        val sim = Simulation(SquatAnalyzer()).hold(600) { Figures.squatSide(3f, it) }
            .cycles(3, from = 3f, to = 74f, periodMs = 900) { angle, t -> Figures.squatSide(angle, t, torsoTilt = angle * 0.6f) }
        for (rep in sim.reps.filter { it.correct }) assertTrue("score ${rep.score}", rep.score >= 70)
    }

    @Test
    fun `push-ups are scored on depth and body line`() {
        val clean = Simulation(PushUpAnalyzer()).hold(500) { Figures.pushUpSide(168f, it) }
            .cycles(3, from = 168f, to = 80f, periodMs = 3600) { angle, t -> Figures.pushUpSide(angle, t) }
        assertEquals(3, clean.good)
        assertTrue(clean.reps.all { it.score == 100 })

        val shallow = Simulation(PushUpAnalyzer()).hold(500) { Figures.pushUpSide(168f, it) }
            .cycles(2, from = 168f, to = 115f, periodMs = 3600) { angle, t -> Figures.pushUpSide(angle, t) }
        for (rep in shallow.reps) {
            assertEquals(Grade.FIX, rep.check("pushup_depth").grade)
            assertEquals(Grade.ON_TARGET, rep.check("pushup_line").grade)
        }

        val sagging = Simulation(PushUpAnalyzer()).hold(500) { Figures.pushUpSide(168f, it) }
            .cycles(2, from = 168f, to = 80f, periodMs = 3600) { angle, t -> Figures.pushUpSide(angle, t, hipOffset = 40f) }
        for (rep in sagging.reps) {
            assertEquals(Grade.FIX, rep.check("pushup_line").grade)
            assertEquals(Grade.ON_TARGET, rep.check("pushup_depth").grade)
            assertTrue(rep.score < 85)
        }
    }

    @Test
    fun `curls are scored on height, elbow drift and swing`() {
        val clean = Simulation(BicepCurlAnalyzer()).hold(500) { Figures.curlSide(172f, it) }
            .cycles(3, from = 172f, to = 42f, periodMs = 4400) { angle, t -> Figures.curlSide(angle, t) }
        assertEquals(3, clean.good)
        assertTrue(clean.reps.joinToString { "${it.score} ${it.checks.map { c -> c.check.id + c.grade }}" }, clean.reps.all { it.score == 100 })

        val half = Simulation(BicepCurlAnalyzer()).hold(500) { Figures.curlSide(172f, it) }
            .cycles(2, from = 172f, to = 90f, periodMs = 3600) { angle, t -> Figures.curlSide(angle, t) }
        for (rep in half.reps) assertEquals(Grade.FIX, rep.check("curl_height").grade)
    }

    @Test
    fun `presses are scored on lockout, evenness and lean`() {
        val clean = Simulation(ShoulderPressAnalyzer()).hold(500) { Figures.pressFront(0f, 0f, it) }
            .cycles(3, from = 0f, to = 1f, periodMs = 4400) { press, t -> Figures.pressFront(press, press, t) }
        assertEquals(3, clean.good)
        assertTrue(clean.reps.joinToString { "${it.score} ${it.checks.map { c -> c.check.id + c.grade }}" }, clean.reps.all { it.score == 100 })

        val uneven = Simulation(ShoulderPressAnalyzer()).hold(500) { Figures.pressFront(0f, 0f, it) }
            .cycles(2, from = 0f, to = 1f, periodMs = 3600) { press, t -> Figures.pressFront(press, press * 0.35f, t) }
        for (rep in uneven.reps) assertEquals(Grade.FIX, rep.check("press_even").grade)

        val leaning = Simulation(ShoulderPressAnalyzer()).hold(500) { Figures.pressFront(0f, 0f, it) }
            .cycles(2, from = 0f, to = 1f, periodMs = 3600) { press, t -> Figures.pressFront(press, press, t, lean = 18f * press) }
        for (rep in leaning.reps) assertEquals(Grade.FIX, rep.check("press_lean").grade)
    }

    @Test
    fun `every frame carries live readings and a phase while the person is in view`() {
        val analyzer = SquatAnalyzer()
        val sim = Simulation(analyzer)
        val phases = LinkedHashSet<Phase>()
        var readings = 0
        sim.hold(600) { Figures.squatSide(3f, it) }
        repeat(2) {
            var t = 0f
            while (t <= 1f) {
                val angle = 3f + 89f * kotlin.math.sin(Math.PI * t).toFloat()
                val feedback = sim.frame { Figures.squatSide(angle, it) }
                feedback.phase?.let(phases::add)
                if (feedback.readings.isNotEmpty()) readings++
                assertTrue(feedback.readings.all { it.value.isFinite() })
                t += 0.01f
            }
        }
        assertEquals(setOf(Phase.START, Phase.OUTWARD, Phase.TURN, Phase.RETURN), phases)
        assertTrue(readings > 150)
        assertEquals(Phase.entries.size, analyzer.phaseNames.size)
    }

    @Test
    fun `plank has no rep scores`() {
        assertTrue(PlankAnalyzer().phaseNames.isEmpty())
    }
}

class SetReportTest {
    private fun rep(number: Int, score: Int, liftingMs: Long = 800, vararg checks: CheckResult) =
        RepResult(
            number, correct = checks.none { it.grade == Grade.FIX }, faults = emptyList(), peakProgress = 1f,
            durationMs = 1000 + liftingMs, score = score, checks = checks.toList(), loweringMs = 1000, liftingMs = liftingMs,
        )

    private val depth = CheckSpec(
        "depth", "Depth", "°", Pick.HIGHEST, 72f, 72f, 46f, 40, setOf("shallow"),
        praise = "thighs reach parallel", advice = "Sit deeper",
    )
    private val torso = CheckSpec(
        "torso", "Torso lean", "°", Pick.HIGHEST_HELD, 45f, 58f, 75f, 25, setOf("fold"),
        praise = "chest stays up", advice = "Keep your chest up",
    )

    @Test
    fun `an empty set has no rows`() {
        val report = SetReport(ExerciseType.SQUAT, emptyList())
        assertEquals(0, report.score)
        assertTrue(report.rows.isEmpty() && report.nextSteps.isEmpty() && report.works.isEmpty())
        assertEquals("No repetitions yet.", report.verdict)
    }

    @Test
    fun `rows list the value of every rep and say where it went wrong`() {
        val report = SetReport(
            ExerciseType.SQUAT,
            listOf(
                rep(1, 100, 800, depth.judge(90f, false), torso.judge(40f, false)),
                rep(2, 72, 800, depth.judge(58f, true), torso.judge(41f, false)),
                rep(3, 96, 800, depth.judge(88f, false), torso.judge(50f, false)),
            ),
        )
        assertEquals(89, report.score)
        val depthRow = report.rows[0]
        assertEquals(listOf("90°", "58°", "88°"), depthRow.values)
        assertEquals(Grade.FIX, depthRow.grade)
        assertEquals("fix in rep 2", depthRow.conclusion)
        val torsoRow = report.rows[1]
        assertEquals(Grade.BORDERLINE, torsoRow.grade)
        assertEquals("borderline in rep 3", torsoRow.conclusion)
        assertTrue(report.works.isEmpty())
        assertEquals(2, report.nextSteps.size)
        assertTrue(report.nextSteps[0].startsWith("Sit deeper."))
        assertTrue(report.notes.any { it.contains("Best rep: 1 (100). Weakest: 2 (72).") })
    }

    @Test
    fun `a clean set says so and lists what works`() {
        val report = SetReport(
            ExerciseType.SQUAT,
            (1..3).map { rep(it, 100, 800, depth.judge(90f, false), torso.judge(40f, false)) },
        )
        assertEquals(100, report.score)
        assertEquals(2, report.works.size)
        assertEquals("on target, thighs reach parallel", report.rows[0].conclusion)
        assertTrue(report.nextSteps.isEmpty())
        assertTrue(report.verdict.startsWith("Clean set"))
    }

    @Test
    fun `a check that a rep could not measure shows a dash`() {
        val report = SetReport(
            ExerciseType.SQUAT,
            listOf(rep(1, 100, 800, depth.judge(90f, false), torso.judge(40f, false)), rep(2, 100, 800, depth.judge(91f, false))),
        )
        assertEquals(listOf("40°", SetReport.NOT_MEASURED), report.rows[1].values)
    }

    @Test
    fun `slowing down on the way up is noted as fatigue`() {
        val report = SetReport(
            ExerciseType.SQUAT,
            listOf(800L, 850L, 1100L).mapIndexed { i, lift -> rep(i + 1, 100, lift, depth.judge(90f, false)) },
        )
        assertTrue(report.notes.single().contains("38% longer"))
        val steady = SetReport(
            ExerciseType.SQUAT,
            listOf(800L, 820L, 840L).mapIndexed { i, lift -> rep(i + 1, 100, lift, depth.judge(90f, false)) },
        )
        assertTrue(steady.notes.isEmpty())
    }

    @Test
    fun `at most three next steps, the costliest first`() {
        val specs = (1..5).map { i ->
            CheckSpec("c$i", "Check $i", "°", Pick.HIGHEST_HELD, 10f, 20f, 40f, 10 * i, setOf("f$i"), praise = "fine", advice = "Fix $i")
        }
        val report = SetReport(ExerciseType.SQUAT, listOf(rep(1, 40, 800, *specs.map { it.judge(40f, true) }.toTypedArray())))
        assertEquals(3, report.nextSteps.size)
        assertTrue(report.nextSteps[0].startsWith("Fix 5."))
        assertTrue(report.nextSteps[2].startsWith("Fix 3."))
        assertFalse(report.nextSteps.any { it.startsWith("Fix 1.") })
        assertNotNull(report.verdict)
    }
}
