package com.gymassistant.exercise

import com.gymassistant.pose.Joint
import com.gymassistant.pose.Pose

enum class ExerciseType(val title: String, val cameraHint: String, val isHold: Boolean = false) {
    SQUAT("Squat", "Whole body in frame, side-on or facing the camera"),
    PUSH_UP("Push-up", "Whole body in frame, side-on to the camera"),
    BICEP_CURL("Bicep curl", "Upper body in frame, side-on or facing the camera"),
    SHOULDER_PRESS("Shoulder press", "Upper body and raised arms in frame, facing the camera"),
    PLANK("Plank", "Whole body in frame, side-on to the camera", isHold = true),
}

/** One thing wrong with the movement, and the joints to highlight for it. */
data class Fault(
    val id: String,
    /** Shown on screen. */
    val message: String,
    /** Read aloud; kept short. */
    val spoken: String,
    val joints: Set<Joint>,
)

enum class Stage {
    /** Nobody is detected. */
    NO_PERSON,

    /** Someone is there, but the joints or the starting posture this exercise needs are not. */
    POSITIONING,

    /** In the start position, waiting for a repetition. */
    READY,

    /** Part-way through a repetition. */
    MOVING,

    /** Holding a static exercise. */
    HOLDING,
}

data class RepResult(
    /** 1-based count of all repetitions, good and bad. */
    val number: Int,
    val correct: Boolean,
    val faults: List<Fault>,
    /** Furthest point reached, where 1 is the full range of motion. */
    val peakProgress: Float,
    val durationMs: Long,
)

/** What the assistant concluded from one camera frame. */
data class Feedback(
    val exercise: ExerciseType,
    val stage: Stage,
    /** The one line of guidance to show right now. */
    val message: String,
    /** Whether the form is right at this instant; null while there is nothing to judge. */
    val formOk: Boolean?,
    /** Faults visible in this frame. */
    val activeFaults: List<Fault> = emptyList(),
    /** Position within the range of motion: 0 at the start position, 1 at full depth. */
    val progress: Float = 0f,
    /** A joint angle worth displaying, with the joint it belongs to. */
    val angle: Float? = null,
    val angleJoint: Joint? = null,
    val goodReps: Int = 0,
    val badReps: Int = 0,
    /** Time held with good form in the current hold. */
    val holdMs: Long = 0,
    val bestHoldMs: Long = 0,
    /** Set only on the frame in which a repetition finishes. */
    val completedRep: RepResult? = null,
) {
    val totalReps: Int get() = goodReps + badReps

    val faultJoints: Set<Joint> get() = activeFaults.flatMapTo(mutableSetOf()) { it.joints }
}

interface ExerciseAnalyzer {
    val type: ExerciseType

    /** Feed one pose; poses must arrive in time order. */
    fun analyze(pose: Pose): Feedback

    /** Clears counts and any movement in progress. */
    fun reset()

    companion object {
        fun create(type: ExerciseType): ExerciseAnalyzer = when (type) {
            ExerciseType.SQUAT -> SquatAnalyzer()
            ExerciseType.PUSH_UP -> PushUpAnalyzer()
            ExerciseType.BICEP_CURL -> BicepCurlAnalyzer()
            ExerciseType.SHOULDER_PRESS -> ShoulderPressAnalyzer()
            ExerciseType.PLANK -> PlankAnalyzer()
        }
    }
}
