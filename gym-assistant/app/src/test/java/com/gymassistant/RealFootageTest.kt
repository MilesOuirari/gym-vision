package com.gymassistant

import com.gymassistant.exercise.Grade
import com.gymassistant.exercise.RepResult
import com.gymassistant.exercise.SquatAnalyzer
import com.gymassistant.pose.Keypoint
import com.gymassistant.pose.Pose
import com.gymassistant.pose.PoseSmoother
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

/**
 * Replays what the pose model really saw in a video of a person squatting, rather than a drawn
 * stick figure. The clip shows two barbell squats to full depth, filmed from behind; the poses
 * were recorded by running each model over it with the app's body-crop tracking.
 */
class RealFootageTest {

    private class Replay(val reps: List<RepResult>, val faultsSeen: Set<String>, val framesNotReady: Int)

    private fun replay(resource: String): Replay {
        val lines = javaClass.getResource(resource)!!.readText().trim().lines()
        val (width, height) = lines.first().removePrefix("# ").split(" ").map { it.toInt() }
        val analyzer = SquatAnalyzer()
        val smoother = PoseSmoother()
        val reps = ArrayList<RepResult>()
        val faults = HashSet<String>()
        var notReady = 0
        for (line in lines.drop(1)) {
            val values = line.split(",")
            val keypoints = List(17) {
                Keypoint(values[1 + it * 3].toFloat(), values[2 + it * 3].toFloat(), values[3 + it * 3].toFloat())
            }
            val feedback = analyzer.analyze(smoother.smooth(Pose(keypoints, width, height, values[0].toLong())))
            feedback.completedRep?.let { reps += it }
            feedback.activeFaults.mapTo(faults) { it.id }
            if (feedback.formOk == null && feedback.progress == 0f && feedback.message.startsWith("Step back")) notReady++
        }
        return Replay(reps, faults, notReady)
    }

    private fun assertTwoCleanSquats(resource: String) {
        val replay = replay(resource)
        assertEquals("reps counted in $resource", 2, replay.reps.size)
        assertTrue("both reps judged correct in $resource: ${replay.reps}", replay.reps.all { it.correct })
        assertTrue("no fault flagged in $resource: ${replay.faultsSeen}", replay.faultsSeen.isEmpty())
        assertEquals("frames in which the legs were lost in $resource", 0, replay.framesNotReady)
        assertTrue("both reps score 90 or more in $resource: ${replay.reps.map { it.score }}", replay.reps.all { it.score >= 90 })
        assertTrue("no check reads \"fix\" in $resource", replay.reps.all { rep -> rep.checks.none { it.grade == Grade.FIX } })
    }

    @Test fun `two real squats are counted as two good reps with the accurate float model`() =
        assertTwoCleanSquats("/squat_clip_thunder_fp16.csv")

    @Test fun `two real squats are counted as two good reps with the accurate integer model`() =
        assertTwoCleanSquats("/squat_clip_thunder_int8.csv")

    @Test fun `two real squats are counted as two good reps with the fast float model`() =
        assertTwoCleanSquats("/squat_clip_lightning_fp16.csv")

    @Test fun `two real squats are counted as two good reps with the fast integer model`() =
        assertTwoCleanSquats("/squat_clip_lightning_int8.csv")
}
