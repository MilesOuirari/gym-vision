package com.gymassistant.exercise

import com.gymassistant.pose.Joint
import com.gymassistant.pose.Pose
import com.gymassistant.spot.Spot

enum class ExerciseType(
    val title: String,
    val cameraHint: String,
    val isHold: Boolean = false,
    /** What one repetition is called. */
    val repWord: String = "rep",
    /** What the timed halves of a repetition are called: the judged one, then the other. */
    val loweringWord: String = "down",
    val liftingWord: String = "up",
    /** True when a repetition is over in a fraction of a second, so its halves are timed in hundredths. */
    val isQuick: Boolean = false,
    /** True when the body travels down to full range; otherwise it travels up, or out. */
    val goesDown: Boolean = false,
) {
    SQUAT("Squat", "Whole body in frame, side-on or facing the camera", goesDown = true),
    PUSH_UP("Push-up", "Whole body in frame, side-on to the camera", goesDown = true),
    BICEP_CURL("Bicep curl", "Upper body in frame, side-on or facing the camera"),
    SHOULDER_PRESS("Shoulder press", "Upper body and raised arms in frame, facing the camera"),
    BOXING(
        "Boxing",
        "Straight punches. Upper body in frame, side-on, punching across the picture",
        repWord = "punch",
        loweringWord = "strike",
        liftingWord = "back",
        isQuick = true,
    ),
    PLANK("Plank", "Whole body in frame, side-on to the camera", isHold = true),
    LUNGE("Lunge", "Lunge or split squat. Whole body in frame, side-on to the camera", goesDown = true),
    DEADLIFT("Deadlift", "Deadlift or hip hinge. Whole body in frame, side-on to the camera", goesDown = true),
    LATERAL_RAISE("Lateral raise", "Upper body and both arms in frame, facing the camera"),
    BENT_OVER_ROW("Bent-over row", "Whole body in frame, side-on to the camera"),
    GLUTE_BRIDGE("Glute bridge", "Bridge or hip thrust. Lying side-on to the camera, whole body in frame"),
    SIT_UP("Sit-up", "Sit-up or crunch. Lying side-on to the camera, whole body in frame"),
    JUMPING_JACK(
        "Jumping jack",
        "Whole body in frame with room for your arms overhead, facing the camera",
        loweringWord = "jump",
        liftingWord = "back",
        isQuick = true,
    ),
    ;

    val repWordPlural: String get() = if (repWord.endsWith("ch")) "${repWord}es" else "${repWord}s"

    /** "1 rep", "4 reps", "3 punches". */
    fun count(repetitions: Int): String = if (repetitions == 1) "1 $repWord" else "$repetitions $repWordPlural"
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

/** The height a joint has to reach for the repetition to count in full, where the picture can show it. */
data class Goal(
    val joint: Joint,
    /** In pixels of the camera image, like the joints. */
    val y: Float,
)

/** Where in a repetition the movement is. */
enum class Phase { START, OUTWARD, TURN, RETURN }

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
    /** 0-100: 100 minus what each check cost. */
    val score: Int = 100,
    val checks: List<CheckResult> = emptyList(),
    /** Time spent on the way down, and on the way up, in the sense of the load. */
    val loweringMs: Long = 0,
    val liftingMs: Long = 0,
    /** Mean speed of the lift in m/s, where the spotter watched it. */
    val speed: Float? = null,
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
    /** The numbers this exercise is judged on, as they stand in this frame. */
    val readings: List<Reading> = emptyList(),
    /** Null when the exercise has no phases, or nobody is in position. */
    val phase: Phase? = null,
    /** The line to reach, for the exercises where it is a height in the picture. */
    val goal: Goal? = null,
    /** What the spotter sees, in the lifts it watches. */
    val spot: Spot? = null,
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

    /** Whether this exercise looks at [Pose.back], which takes a second model to find. */
    val readsBack: Boolean get() = false

    /** What the four [Phase]s are called in this exercise; empty if it has none. */
    val phaseNames: List<String> get() = emptyList()

    companion object {
        fun create(type: ExerciseType): ExerciseAnalyzer = when (type) {
            ExerciseType.SQUAT -> SquatAnalyzer()
            ExerciseType.PUSH_UP -> PushUpAnalyzer()
            ExerciseType.BICEP_CURL -> BicepCurlAnalyzer()
            ExerciseType.SHOULDER_PRESS -> ShoulderPressAnalyzer()
            ExerciseType.BOXING -> BoxingAnalyzer()
            ExerciseType.PLANK -> PlankAnalyzer()
            ExerciseType.LUNGE -> LungeAnalyzer()
            ExerciseType.DEADLIFT -> DeadliftAnalyzer()
            ExerciseType.LATERAL_RAISE -> LateralRaiseAnalyzer()
            ExerciseType.BENT_OVER_ROW -> BentOverRowAnalyzer()
            ExerciseType.GLUTE_BRIDGE -> GluteBridgeAnalyzer()
            ExerciseType.SIT_UP -> SitUpAnalyzer()
            ExerciseType.JUMPING_JACK -> JumpingJackAnalyzer()
        }
    }
}
