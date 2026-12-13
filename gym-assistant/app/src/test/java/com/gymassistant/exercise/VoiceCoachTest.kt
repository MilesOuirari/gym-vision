package com.gymassistant.exercise

import com.gymassistant.Figures
import com.gymassistant.pose.Pose
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class VoiceCoachTest {
    private fun spoken(analyzer: ExerciseAnalyzer, durationMs: Long, startMs: Long = 0, pose: (Long) -> Pose): List<String> {
        val coach = VoiceCoach()
        val phrases = ArrayList<String>()
        var t = startMs
        while (t < startMs + durationMs) {
            coach.phraseFor(analyzer.analyze(pose(t)), t)?.let { phrases += it }
            t += 33
        }
        return phrases
    }

    @Test
    fun `counts good reps aloud and names the fault on bad ones`() {
        val analyzer = SquatAnalyzer()
        val coach = VoiceCoach()
        val phrases = ArrayList<String>()
        var t = 0L
        fun play(depth: Float) {
            for (angle in listOf(3f, 3f, 3f) + List(20) { 3f + (depth - 3f) * it / 19 } + List(20) { depth - (depth - 3f) * it / 19 } + listOf(3f, 3f)) {
                coach.phraseFor(analyzer.analyze(Figures.squatSide(angle, t)), t)?.let { phrases += it }
                t += 50
            }
        }
        play(92f)
        play(92f)
        play(55f)
        play(92f)
        assertEquals(listOf("1", "2", "Go deeper", "3"), phrases)
    }

    @Test
    fun `announces every ten seconds of a plank`() {
        val phrases = spoken(PlankAnalyzer(), 31_000) { Figures.pushUpSide(165f, it) }
        assertEquals(listOf("10 seconds", "20 seconds", "30 seconds"), phrases)
    }

    @Test
    fun `calls out a broken plank without nagging every frame`() {
        val phrases = spoken(PlankAnalyzer(), 6000) { Figures.pushUpSide(165f, it, hipOffset = 42f) }
        assertEquals(listOf("Lift your hips", "Lift your hips"), phrases)
    }

    @Test
    fun `gives a positioning hint only after a pause, and rarely`() {
        val phrases = spoken(PushUpAnalyzer(), 10_000) { Figures.squatSide(3f, it) }
        assertEquals(1, phrases.size)
        assertTrue(phrases[0].contains("push-up position"))
    }
}
