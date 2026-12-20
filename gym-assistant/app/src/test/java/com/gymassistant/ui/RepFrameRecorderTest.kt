package com.gymassistant.ui

import com.gymassistant.Figures
import com.gymassistant.Simulation
import com.gymassistant.exercise.ExerciseType
import com.gymassistant.exercise.Feedback
import com.gymassistant.exercise.RepResult
import com.gymassistant.exercise.SquatAnalyzer
import com.gymassistant.exercise.Stage
import com.gymassistant.pose.Joint
import com.gymassistant.pose.Keypoint
import com.gymassistant.pose.Pose
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class RepFrameRecorderTest {

    private fun pose(timeMs: Long, x: Float = 320f, y: Float = 240f) =
        Pose(List(Joint.COUNT) { Keypoint(x, y, 0.8f) }, 640, 480, timeMs)

    private fun feedback(stage: Stage, rep: RepResult? = null, exercise: ExerciseType = ExerciseType.SQUAT) =
        Feedback(exercise, stage, "", formOk = null, completedRep = rep)

    private val rep = RepResult(number = 1, correct = true, faults = emptyList(), peakProgress = 1f, durationMs = 1000)

    @Test
    fun `a squat set records every rep's movement, capped and in image fractions`() {
        val recorder = RepFrameRecorder()
        val motions = ArrayList<RepMotion>()
        val analyzer = SquatAnalyzer()
        // Watch every frame the analyzer judges, as MainActivity does on the pipeline thread.
        val watched = object : com.gymassistant.exercise.ExerciseAnalyzer by analyzer {
            override fun analyze(pose: Pose): Feedback =
                analyzer.analyze(pose).also { feedback -> recorder.record(pose, feedback)?.let(motions::add) }
        }
        val run = Simulation(watched).hold(600) { Figures.squatSide(3f, it) }
        run.cycles(3, from = 3f, to = 92f, periodMs = 3000) { angle, t -> Figures.squatSide(angle, t) }
        assertEquals(3, run.reps.size)
        assertEquals(3, motions.size)
        for ((index, motion) in motions.withIndex()) {
            val frames = motion.frames
            assertTrue("rep $index has ${frames.size} frames", frames.size in 30..RepFrameRecorder.MAX_FRAMES)
            assertEquals(0L, frames.first().tMs)
            assertTrue(frames.zipWithNext().all { (a, b) -> b.tMs > a.tMs })
            // The rep takes most of the 3 s cycle; the recording covers it.
            assertTrue("lasts ${frames.last().tMs} ms vs ${run.reps[index].durationMs}", frames.last().tMs >= run.reps[index].durationMs - 100)
            for (frame in frames) {
                assertEquals(Joint.COUNT * 3, frame.points.size)
                for (j in 0 until Joint.COUNT) {
                    val x = frame.points[j * 3]
                    val y = frame.points[j * 3 + 1]
                    val c = frame.points[j * 3 + 2]
                    assertTrue("x $x", x in 0f..1f)
                    assertTrue("y $y", y in 0f..1f)
                    assertTrue("c $c", c in 0f..1f)
                }
            }
            // The squat is judged on the knee angle: the depth check has its joint.
            assertTrue(motion.checkJoints.values.flatten().isNotEmpty())
        }
    }

    @Test
    fun `points are fractions of the upright image, not mirrored`() {
        val recorder = RepFrameRecorder()
        recorder.record(pose(0, x = 160f, y = 360f), feedback(Stage.MOVING))
        val motion = recorder.record(pose(33, x = 480f, y = 120f), feedback(Stage.READY, rep))!!
        val first = motion.frames.first()
        assertEquals(0.25f, first.points[0], 1e-6f)
        assertEquals(0.75f, first.points[1], 1e-6f)
        assertEquals(0.8f, first.points[2], 1e-6f)
        val last = motion.frames.last()
        assertEquals(0.75f, last.points[0], 1e-6f)
        assertEquals(0.25f, last.points[1], 1e-6f)
    }

    @Test
    fun `a long rep is thinned to at most 60 evenly spaced frames, first and last kept`() {
        val recorder = RepFrameRecorder()
        // 40 s at 30 fps: well past the buffer, so it is thinned twice while recording.
        val count = 1200
        for (i in 0 until count) {
            assertNull(recorder.record(pose(i * 33L), feedback(Stage.MOVING)))
            assertTrue(recorder.buffered <= RepFrameRecorder.MAX_BUFFERED)
        }
        val endMs = count * 33L
        val motion = recorder.record(pose(endMs), feedback(Stage.READY, rep))!!
        val frames = motion.frames
        assertEquals(RepFrameRecorder.MAX_FRAMES, frames.size)
        assertEquals(0L, frames.first().tMs)
        assertEquals(endMs, frames.last().tMs)
        val gaps = frames.zipWithNext { a, b -> b.tMs - a.tMs }
        val ideal = endMs.toDouble() / (frames.size - 1)
        for (gap in gaps.dropLast(1)) assertTrue("gap $gap vs $ideal", gap in (ideal * 0.6).toLong()..(ideal * 1.4).toLong())
        assertEquals(0, recorder.buffered)
    }

    @Test
    fun `a short rep keeps all its frames, with the frames just before it`() {
        val recorder = RepFrameRecorder()
        for (i in 0 until 10) recorder.record(pose(i * 33L), feedback(Stage.READY))
        for (i in 10 until 30) recorder.record(pose(i * 33L), feedback(Stage.MOVING))
        val motion = recorder.record(pose(30 * 33L), feedback(Stage.READY, rep))!!
        assertEquals(RepFrameRecorder.PRE_ROLL + 20 + 1, motion.frames.size)
        assertEquals(0L, motion.frames.first().tMs)
        assertEquals((30 - (10 - RepFrameRecorder.PRE_ROLL)) * 33L, motion.frames.last().tMs)
    }

    @Test
    fun `an abandoned rep or a change of exercise drops what was recorded`() {
        val recorder = RepFrameRecorder()
        for (i in 0 until 20) recorder.record(pose(i * 33L), feedback(Stage.MOVING))
        // Out of view for a moment: still the same rep.
        recorder.record(pose(700), feedback(Stage.NO_PERSON))
        assertEquals(21, recorder.buffered)
        // Back at rest without a completed rep: it was dropped.
        recorder.record(pose(800), feedback(Stage.READY))
        assertEquals(0, recorder.buffered)

        for (i in 0 until 20) recorder.record(pose(1000 + i * 33L), feedback(Stage.MOVING))
        assertTrue(recorder.buffered > 0)
        recorder.record(pose(2000), feedback(Stage.MOVING, exercise = ExerciseType.PUSH_UP))
        val motion = recorder.record(pose(2033), feedback(Stage.READY, rep, ExerciseType.PUSH_UP))
        assertNotNull(motion)
        assertEquals(2, motion!!.frames.size)
    }

    @Test
    fun `evenly spaced picks keep the ends and never repeat`() {
        val items = (0 until 1000).toList()
        val picked = RepFrameRecorder.evenlySpaced(items, 60)
        assertEquals(60, picked.size)
        assertEquals(0, picked.first())
        assertEquals(999, picked.last())
        assertEquals(60, picked.toSet().size)
        val gaps = picked.zipWithNext { a, b -> b - a }
        assertTrue(gaps.max() - gaps.min() <= 1)
        assertEquals((0 until 10).toList(), RepFrameRecorder.evenlySpaced((0 until 10).toList(), 60))
    }
}
