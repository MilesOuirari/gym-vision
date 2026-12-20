package com.gymassistant.exercise

import com.gymassistant.Figures
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

/** What holds for every exercise on the list, however many there are. */
class ExerciseCatalogTest {

    @Test
    fun `every exercise has an analyzer of its own type`() {
        for (type in ExerciseType.entries) assertEquals(type, ExerciseAnalyzer.create(type).type)
    }

    @Test
    fun `every exercise that counts reps names its four phases`() {
        for (type in ExerciseType.entries) {
            val names = ExerciseAnalyzer.create(type).phaseNames
            if (type.isHold) assertTrue(names.isEmpty()) else assertEquals(type.title, Phase.entries.size, names.size)
            assertTrue(type.title, names.all { it.isNotBlank() && it.length <= 10 })
        }
    }

    @Test
    fun `titles are unique and every exercise says where to put the camera`() {
        assertEquals(ExerciseType.entries.size, ExerciseType.entries.map { it.title }.toSet().size)
        for (type in ExerciseType.entries) {
            assertTrue(type.title, type.cameraHint.contains("side-on") || type.cameraHint.contains("facing the camera"))
        }
    }

    @Test
    fun `an empty picture is nobody, whatever the exercise`() {
        val nobody = Figures.squatSide(3f, 0, hidden = com.gymassistant.pose.Joint.entries.toSet())
        for (type in ExerciseType.entries) {
            val feedback = ExerciseAnalyzer.create(type).analyze(nobody)
            assertEquals(type.title, Stage.NO_PERSON, feedback.stage)
            assertEquals(0, feedback.totalReps)
        }
    }

    @Test
    fun `no exercise counts a rep for a person in the wrong position for it`() {
        // Someone lying still, someone standing still side-on, and someone standing still facing the camera.
        val figures: List<(Long) -> com.gymassistant.pose.Pose> = listOf(
            { t -> Figures.sitUpSide(2f, t) },
            { t -> Figures.squatSide(3f, t) },
            { t -> Figures.pressFront(null, null, t) },
        )
        for (type in ExerciseType.entries.filterNot { it.isHold }) {
            for (figure in figures) {
                val analyzer = ExerciseAnalyzer.create(type)
                var reps = 0
                var t = 0L
                while (t < 3000) {
                    reps = analyzer.analyze(figure(t)).totalReps
                    t += 33
                }
                assertEquals(type.title, 0, reps)
            }
        }
    }

    @Test
    fun `a set of jumping jacks that slows down is noted in the words of the exercise`() {
        fun jack(number: Int, jumpMs: Long) = RepResult(
            number, correct = true, faults = emptyList(), peakProgress = 1f, durationMs = jumpMs * 2,
            loweringMs = jumpMs, liftingMs = jumpMs,
        )
        val tiring = SetReport(ExerciseType.JUMPING_JACK, (1..8).map { jack(it, if (it <= 4) 300 else 400) })
        assertEquals(
            listOf("The jump took 33% longer in the second half of the set: a sign of fatigue."),
            tiring.notes,
        )
        // One slow frame in a single jump is not fatigue.
        val steady = SetReport(ExerciseType.JUMPING_JACK, (1..8).map { jack(it, if (it == 8) 366 else 300) })
        assertTrue(steady.notes.isEmpty())
    }

    @Test
    fun `only the quick exercises are timed in hundredths`() {
        assertTrue(ExerciseType.BOXING.isQuick && ExerciseType.JUMPING_JACK.isQuick)
        assertFalse(ExerciseType.entries.any { it.isQuick && it !in setOf(ExerciseType.BOXING, ExerciseType.JUMPING_JACK) })
        assertEquals("3 reps", ExerciseType.JUMPING_JACK.count(3))
    }
}
