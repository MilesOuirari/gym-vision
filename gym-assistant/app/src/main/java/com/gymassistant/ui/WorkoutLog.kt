package com.gymassistant.ui

import com.gymassistant.exercise.ExerciseType
import com.gymassistant.exercise.RepResult

/**
 * The repetitions of the set in progress, shared by the workout screen and the set report.
 * Used from the main thread only. It lives as long as the app's process: a set is not saved.
 */
object WorkoutLog {
    var exercise: ExerciseType = ExerciseType.SQUAT
        private set

    private val list = ArrayList<RepResult>()
    val reps: List<RepResult> get() = list

    fun add(exercise: ExerciseType, rep: RepResult) {
        // Rep numbers restart at 1 whenever the counting was reset, which starts a new set.
        if (exercise != this.exercise || rep.number <= list.size) list.clear()
        this.exercise = exercise
        list += rep
    }

    fun clear(exercise: ExerciseType) {
        this.exercise = exercise
        list.clear()
    }
}
