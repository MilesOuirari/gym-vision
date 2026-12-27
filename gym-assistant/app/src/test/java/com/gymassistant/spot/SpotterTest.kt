package com.gymassistant.spot

import com.gymassistant.Figures
import com.gymassistant.exercise.CoachWords
import com.gymassistant.exercise.ExerciseAnalyzer
import com.gymassistant.exercise.ExerciseType
import com.gymassistant.exercise.Feedback
import com.gymassistant.exercise.Phrase
import com.gymassistant.pose.Joint
import com.gymassistant.pose.Keypoint
import com.gymassistant.pose.Pose
import com.gymassistant.pose.PoseSmoother
import kotlin.math.PI
import kotlin.math.abs
import kotlin.math.cos
import kotlin.math.sqrt
import kotlin.random.Random
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

/** Drawn lifters move at speeds that are known, through the smoother, the analyzer and the spotter as on the phone. */
class SpotterTest {

    private class Lab(val type: ExerciseType, setup: SpotSetup = SpotSetup(heightCm = 180f), seed: Int = 1, val trembling: Float = 0f) {
        val analyzer = ExerciseAnalyzer.create(type)
        val spotter = Spotter(type, setup)
        val voice = SpotVoice()
        val said = ArrayList<Phrase>()
        val calls = ArrayList<Call>()
        lateinit var last: Feedback
        val spot get() = last.spot!!
        var t = 1000L
        private val smoother = PoseSmoother()
        private val random = Random(seed)
        private val gauss = java.util.Random(seed.toLong())

        /** 0 is the start position, 1 the far end. */
        private fun figure(x: Float, t: Long): Pose = when (type) {
            ExerciseType.DEADLIFT -> Figures.hingeSide(5f + 70f * x, t)
            ExerciseType.SHOULDER_PRESS -> Figures.pressFront(x, x, t)
            else -> Figures.squatSide(3f + 87f * x, t)
        }

        fun height(x: Float): Float = figure(x, 0).let { if (type == ExerciseType.SHOULDER_PRESS) -it[Joint.LEFT_WRIST].y else -it[Joint.LEFT_SHOULDER].y }

        fun frame(x: Float) {
            val clean = figure(x, t)
            val raw = if (trembling == 0f) clean else Pose(
                clean.keypoints.map { Keypoint(it.x + gauss.nextGaussian().toFloat() * trembling, it.y + gauss.nextGaussian().toFloat() * trembling, it.score) },
                clean.imageWidth, clean.imageHeight, t,
            )
            last = spotter.watch(raw, analyzer.analyze(smoother.smooth(raw)))
            last.completedRep?.let { calls += last.spot!!.call }
            voice.phraseFor(last, t)?.let { said += it }
            t += 33 + random.nextLong(-5, 6)
        }

        fun hold(x: Float, ms: Long) { val end = t + ms; while (t < end) frame(x) }

        fun move(from: Float, to: Float, ms: Float) {
            val begin = t
            while (t - begin < ms) frame(from + (to - from) * (0.5f - 0.5f * cos(PI.toFloat() * (t - begin) / ms)))
        }

        /** One repetition whose lift takes [liftMs]. */
        fun rep(liftMs: Float, depth: Float = 1f) {
            if (type == ExerciseType.SHOULDER_PRESS) { move(0f, depth, liftMs); hold(depth, 200); move(depth, 0f, 1300f) } else { move(0f, depth, 1300f); hold(depth, 200); move(depth, 0f, liftMs) }
            hold(0f, 400)
        }

        fun speedOf(rep: Int = last.spot!!.speeds.lastIndex) = last.spot!!.speeds[rep]!!
    }

    @Test
    fun `the speed is read in all three lifts, also from trembling joints`() {
        for (type in SpotSetup.WATCHED) {
            val ratios = ArrayList<Float>()
            for ((seed, trembling) in listOf(1 to 0f, 2 to 2.5f, 3 to 4f)) {
                val lab = Lab(type, trembling = trembling, seed = seed)
                lab.hold(0f, 1200)
                val times = listOf(500f, 700f, 900f, 1200f, 1600f, 2100f)
                times.forEach { lab.rep(it) }
                assertEquals("$type ${lab.spot.speeds} ${lab.said}", times.size, lab.spot.speeds.filterNotNull().size)
                // The drawn figure is as many pixels tall as its own trunk and legs say, and 1.80 m in the setup.
                val way = abs(lab.height(1f) - lab.height(0f))
                times.forEachIndexed { i, ms -> ratios += lab.speedOf(i) / (way / 1000f / (ms / 1000f)) }
            }
            val mean = ratios.average()
            val spread = sqrt(ratios.sumOf { (it / mean - 1) * (it / mean - 1) } / ratios.size)
            println("$type: metres for 1000 px %.2f, one reading differs from another by %.1f%%".format(mean, spread * 100))
            assertTrue("$type $spread", spread < 0.10)
        }
    }

    @Test
    fun `metres come from the person's height`() {
        val lab = Lab(ExerciseType.SQUAT)
        lab.hold(0f, 1000)
        lab.rep(1000f)
        // Ankle to shoulder is 400 px of the drawing and 77.9 % of 1.80 m; an evenly swung lift reads a third over its mean.
        val mean = abs(lab.height(1f) - lab.height(0f)) * 0.779f * 1.8f / 400f
        assertEquals(mean * 1.3f, lab.speedOf(), mean * 0.15f)
        assertTrue(lab.spot.scaled)
        assertFalse(Lab(ExerciseType.SQUAT, SpotSetup()).also { it.hold(0f, 200) }.spot.scaled)
    }

    /** The poses the model found in a video of two barbell squats: all four models should read the same speeds. */
    @Test
    fun `on a real video the models agree on the speed`() {
        val read = listOf("thunder_fp16", "thunder_int8", "lightning_fp16", "lightning_int8").map { model ->
            val lines = javaClass.getResource("/squat_clip_$model.csv")!!.readText().trim().lines()
            val (width, height) = lines.first().removePrefix("# ").split(" ").map { it.toInt() }
            val analyzer = ExerciseAnalyzer.create(ExerciseType.SQUAT)
            val smoother = PoseSmoother()
            val spotter = Spotter(ExerciseType.SQUAT, SpotSetup(heightCm = 178f))
            var last: Feedback? = null
            for (line in lines.drop(1)) {
                val v = line.split(",")
                val pose = Pose(List(17) { Keypoint(v[1 + it * 3].toFloat(), v[2 + it * 3].toFloat(), v[3 + it * 3].toFloat()) }, width, height, v[0].toLong())
                last = spotter.watch(pose, analyzer.analyze(smoother.smooth(pose)))
            }
            println("$model: ${last!!.spot!!.speeds}")
            last!!.spot!!.speeds.map { it!! }
        }
        for (rep in 0..1) {
            val speeds = read.map { it[rep] }
            assertTrue("$speeds", speeds.all { it in 0.2f..1.2f })
            assertTrue("rep ${rep + 1}: $speeds", speeds.max() / speeds.min() < 1.12f)
        }
    }

    private val sixty = Lift("back_squat", "Barbell squat", 60f, 2.5f, 20f, reps = 12, best = 84f)

    @Test
    fun `a slowing set is counted down and ended in time`() {
        val lab = Lab(ExerciseType.SQUAT, SpotSetup(listOf(sixty), heightCm = 180f, reserve = 2))
        lab.hold(0f, 1500)
        assertEquals(Phrase("Down slowly, up fast"), lab.said.single())
        var ms = 900f
        while (Call.RACK !in lab.calls && lab.calls.size < 12) { lab.rep(ms); ms *= 1.12f }
        println("calls: ${lab.calls}; speeds ${lab.spot.speeds}; ${lab.spot.left}")
        assertEquals(Call.RACK, lab.calls.last())
        assertTrue("${lab.calls}", Call.ONE_MORE in lab.calls || Call.TWO_MORE in lab.calls)
        assertTrue(lab.calls.size in 5..9)
        assertTrue("${lab.spot.left}", lab.spot.left!!.likely <= 2)
        assertEquals("${lab.calls.size}. Rack it", lab.said.last().inLanguage("en"))
        assertTrue(CoachWords.say("Rack it", "de") in lab.said.last().inLanguage("de"))
    }

    @Test
    fun `a set at a steady speed goes on to the goal`() {
        for (ms in listOf(800f, 1900f)) {
            val lab = Lab(ExerciseType.SQUAT, SpotSetup(listOf(sixty.copy(reps = 8, best = 0f)), heightCm = 180f), trembling = 2f)
            lab.hold(0f, 1200)
            repeat(8) { lab.rep(ms) }
            assertEquals("$ms: ${lab.calls}", listOf(Call.TWO_MORE, Call.ONE_MORE, Call.RACK), lab.calls.takeLast(3))
            assertTrue("$ms: ${lab.calls}", lab.calls.take(5).none { it == Call.RACK || it == Call.ONE_MORE || it == Call.TWO_MORE })
        }
    }

    @Test
    fun `without a weight there is nothing to rack, and the goal is said once`() {
        val lab = Lab(ExerciseType.SQUAT, SpotSetup(listOf(Lift("body", "Body weight", 0f, 2.5f, 2.5f, reps = 5)), heightCm = 180f))
        lab.hold(0f, 1200)
        repeat(8) { lab.rep(800f) }
        assertEquals(1, lab.calls.count { it == Call.RACK })
        assertEquals(Call.RACK, lab.calls[4])
        assertTrue("${lab.said}", lab.said.any { it.parts == listOf("5", "Set done") } && lab.said.none { "Rack it" in it.parts })
    }

    @Test
    fun `form that goes with the speed ends the set, and a fault alone does not`() {
        val lab = Lab(ExerciseType.SQUAT, SpotSetup(listOf(sixty.copy(best = 0f)), heightCm = 180f))
        lab.hold(0f, 1200)
        lab.rep(800f)
        lab.rep(800f, depth = 0.7f)
        lab.rep(800f, depth = 0.7f)
        assertNotEquals(Call.RACK_FORM, lab.calls.last())
        assertEquals("Go deeper", lab.said.last().parts.first())
        lab.rep(850f)
        lab.rep(1000f, depth = 0.7f)
        lab.rep(1500f, depth = 0.7f)
        assertEquals("${lab.spot.speeds}", Call.RACK_FORM, lab.calls.last())
        assertEquals("Your form is going. Rack it", lab.said.last().inLanguage("en"))
    }

    @Test
    fun `a lift that hangs is pushed, one that sinks is let down`() {
        val lab = Lab(ExerciseType.SQUAT, SpotSetup(listOf(sixty), heightCm = 180f))
        lab.hold(0f, 1200)
        repeat(3) { lab.rep(1000f) }
        lab.move(0f, 1f, 1300f)
        lab.move(1f, 0.62f, 1200f)
        lab.hold(0.62f, 2000)
        assertEquals("Push!", lab.said.last().parts.single())
        assertTrue("${lab.said.last()} ${lab.spot.hanging} ${lab.spot.failed}", lab.said.last().urgent && lab.spot.hanging)
        val before = lab.said.size
        lab.hold(0.62f, 500)
        assertEquals("said once", before, lab.said.size)
        lab.move(0.62f, 1f, 900f)
        assertEquals("Let it down safely", lab.said.last().parts.single())
        assertTrue(lab.spot.failed)
        assertEquals(0, lab.spot.left!!.high)
        assertEquals(3, lab.spot.speeds.size)
        // On the safety arms, and up without the bar: that was no repetition.
        lab.hold(1f, 800)
        lab.move(1f, 0f, 900f)
        lab.hold(0f, 600)
        assertEquals(3, lab.spot.speeds.size)
        assertTrue(lab.spot.failed)
        lab.rep(900f)
        assertEquals(4, lab.spot.speeds.size)
        assertFalse(lab.spot.failed)
    }

    @Test
    fun `standing about, pausing and stopping half-way up do not alarm it`() {
        for (type in SpotSetup.WATCHED) {
            val lab = Lab(type, trembling = 2.5f)
            lab.hold(0f, 1200)
            repeat(2) { lab.rep(900f) }
            lab.hold(0f, 6000)
            if (type != ExerciseType.SHOULDER_PRESS) { lab.move(0f, 1f, 1300f); lab.hold(1f, 3000); lab.move(1f, 0f, 1000f); lab.hold(0f, 1000) }
            assertTrue("$type ${lab.said}", lab.said.none { it.urgent })
        }
    }

    @Test
    fun `a spotter speaks every language of the app`() {
        for (text in SpotVoice.ALL) {
            assertTrue(text, CoachWords.knows(text))
            for (language in listOf("de", "fr", "ar")) assertNotEquals("$language: $text", text, CoachWords.say(text, language))
            assertTrue(CoachWords.say(text, "ar").none { it in 'a'..'z' })
        }
    }
}
