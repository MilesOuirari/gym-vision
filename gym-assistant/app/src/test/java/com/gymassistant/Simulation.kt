package com.gymassistant

import com.gymassistant.exercise.ExerciseAnalyzer
import com.gymassistant.exercise.Feedback
import com.gymassistant.exercise.RepResult
import com.gymassistant.pose.Pose
import kotlin.math.PI
import kotlin.math.cos

/** Plays simulated movement into an analyzer at camera frame rate. */
class Simulation(private val analyzer: ExerciseAnalyzer, private val frameMs: Long = 33) {
    var timeMs = 0L
        private set
    val reps = ArrayList<RepResult>()
    lateinit var last: Feedback
        private set

    fun frame(pose: (Long) -> Pose): Feedback {
        last = analyzer.analyze(pose(timeMs))
        last.completedRep?.let { reps += it }
        timeMs += frameMs
        return last
    }

    /** Holds one pose for [durationMs]. */
    fun hold(durationMs: Long, pose: (Long) -> Pose): Simulation {
        val end = timeMs + durationMs
        while (timeMs < end) frame(pose)
        return this
    }

    /**
     * Sweeps a value smoothly from [from] to [to] and back, [count] times.
     * [from] is the start position of the exercise, [to] the far end of the movement.
     */
    fun cycles(
        count: Int,
        from: Float,
        to: Float,
        periodMs: Long = 2400,
        restMs: Long = 300,
        pose: (Float, Long) -> Pose,
    ): Simulation {
        repeat(count) {
            val start = timeMs
            while (timeMs - start < periodMs) {
                val phase = (timeMs - start).toFloat() / periodMs
                val value = from + (to - from) * 0.5f * (1f - cos(2f * PI.toFloat() * phase))
                frame { pose(value, it) }
            }
            hold(restMs) { pose(from, it) }
        }
        return this
    }

    val good: Int get() = reps.count { it.correct }
    val bad: Int get() = reps.count { !it.correct }
    fun faultIds(): Set<String> = reps.flatMapTo(HashSet()) { rep -> rep.faults.map { it.id } }
}
