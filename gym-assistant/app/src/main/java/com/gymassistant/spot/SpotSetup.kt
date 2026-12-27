package com.gymassistant.spot

import com.gymassistant.exercise.ExerciseType

/** One way of loading an exercise, as the training memory knows it. */
data class Lift(
    /** The interface's id of it, or "" for the body alone. */
    val id: String,
    val name: String,
    /** Kilograms on the bar or in each hand; 0 without weight. */
    val load: Float,
    val step: Float,
    /** The empty bar, or the smallest dumbbell. */
    val least: Float,
    /** Repetitions to aim for. */
    val reps: Int,
    /** The calculated best single lift, or 0 while nothing is known. */
    val best: Float = 0f,
)

/** What the spotter knows before the set. The interface hands it over; without it the set is watched all the same. */
data class SpotSetup(
    val lifts: List<Lift> = emptyList(),
    val chosen: Int = 0,
    /** 0 when unknown: speeds are then only compared with each other. */
    val heightCm: Float = 0f,
    /** Repetitions to keep in hand. */
    val reserve: Int = 2,
    /** The speed, in m/s, at which this person's last possible repetition moves; 0 until learnt. */
    val limit: Float = 0f,
    val limitSpread: Float = 0f,
    val pounds: Boolean = false,
) {
    val lift: Lift? get() = lifts.getOrNull(chosen)
    val goal: Int get() = lift?.reps ?: 0

    /** How many repetitions the weight should allow in all, or null when that is not known. */
    val expected: Float?
        get() {
            val lift = lift ?: return null
            if (lift.load <= 0f || lift.best <= 0f) return null
            return (30f * (lift.best / lift.load - 1f)).coerceIn(1f, 40f)
        }

    fun withLoad(load: Float) = copy(lifts = lifts.mapIndexed { i, l -> if (i == chosen) l.copy(load = load) else l })

    companion object {
        /** The lifts whose speed says something: heavy, and straight up. */
        val WATCHED = setOf(ExerciseType.SQUAT, ExerciseType.DEADLIFT, ExerciseType.SHOULDER_PRESS)
    }
}
