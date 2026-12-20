package com.gymassistant.ui

import com.gymassistant.exercise.ExerciseType
import com.gymassistant.exercise.RepResult

/**
 * The repetitions of the set in progress, shared by the workout screen, the set report and the
 * web interface, with the recorded movement of each repetition next to it.
 * Used from the main thread only. It lives as long as the app's process: a set is not saved.
 */
object WorkoutLog {
    var exercise: ExerciseType = ExerciseType.SQUAT
        private set

    private val list = ArrayList<RepResult>()
    val reps: List<RepResult> get() = list

    private val motionList = ArrayList<RepMotion>()

    /** The movement of each repetition, in the order of [reps]; [RepMotion.EMPTY] where none was recorded. */
    val motions: List<RepMotion> get() = motionList

    /** Changes whenever a new set starts, so that a set can be told apart from the one before. */
    var setId: Long = 0
        private set

    /** Wall-clock time (ms since 1970) of the last repetition of the set; 0 while it is empty. */
    var finishedAtMs: Long = 0
        private set

    fun add(
        exercise: ExerciseType,
        rep: RepResult,
        motion: RepMotion = RepMotion.EMPTY,
        nowMs: Long = System.currentTimeMillis(),
    ) {
        // Rep numbers restart at 1 whenever the counting was reset, which starts a new set.
        if (exercise != this.exercise || rep.number <= list.size) startSet()
        this.exercise = exercise
        list += rep
        motionList += motion
        finishedAtMs = nowMs
    }

    fun clear(exercise: ExerciseType) {
        this.exercise = exercise
        startSet()
    }

    private fun startSet() {
        list.clear()
        motionList.clear()
        finishedAtMs = 0
        setId++
    }
}
