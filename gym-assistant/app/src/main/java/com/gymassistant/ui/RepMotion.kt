package com.gymassistant.ui

import com.gymassistant.exercise.ExerciseType
import com.gymassistant.exercise.Feedback
import com.gymassistant.exercise.Stage
import com.gymassistant.pose.Joint
import com.gymassistant.pose.Pose

/**
 * One analysed camera frame of a repetition.
 *
 * Coordinates are those of the upright camera image as the pose model saw it, NOT the mirrored
 * front-camera preview: x and y are fractions of the image's width and height (0..1, y down),
 * so a person facing the front camera has their own left side on the right of the picture.
 */
class MotionFrame(
    /** Milliseconds since the first recorded frame of the repetition. */
    val tMs: Long,
    /** [Joint.COUNT] triples of x, y, confidence, in [Joint] order. */
    val points: FloatArray,
) {
    init {
        require(points.size == Joint.COUNT * 3) { "Expected ${Joint.COUNT * 3} values, got ${points.size}" }
    }

    companion object {
        fun of(pose: Pose, tMs: Long): MotionFrame {
            val width = pose.imageWidth.coerceAtLeast(1).toFloat()
            val height = pose.imageHeight.coerceAtLeast(1).toFloat()
            val points = FloatArray(Joint.COUNT * 3)
            for (i in 0 until Joint.COUNT) {
                val point = pose.keypoints[i]
                points[i * 3] = point.x / width
                points[i * 3 + 1] = point.y / height
                points[i * 3 + 2] = point.score
            }
            return MotionFrame(tMs, points)
        }
    }
}

/** How a repetition moved, and which joints its checks and faults were read from. */
class RepMotion(
    /** At most [RepFrameRecorder.MAX_FRAMES] frames, evenly spaced over the repetition. */
    val frames: List<MotionFrame>,
    /** Joints of every fault that showed up during the repetition, by fault id, held or not. */
    val faultJoints: Map<String, Set<Joint>> = emptyMap(),
    /** Joints the readings of each check were taken at, by check id. */
    val checkJoints: Map<String, Set<Joint>> = emptyMap(),
) {
    companion object {
        val EMPTY = RepMotion(emptyList())
    }
}

/**
 * Keeps the poses of the repetition in progress and hands them over, thinned out, when the
 * repetition completes. Not thread-safe: use it from the pose pipeline's thread only.
 *
 * Memory stays bounded: once [maxBuffered] frames are held, every other one is dropped and from
 * then on only every second (fourth, ...) frame is kept, so the spacing stays even.
 */
class RepFrameRecorder(
    private val maxFrames: Int = MAX_FRAMES,
    private val maxBuffered: Int = MAX_BUFFERED,
    private val preRoll: Int = PRE_ROLL,
) {
    init {
        require(maxFrames >= 2 && maxBuffered >= maxFrames)
    }

    private val frames = ArrayList<MotionFrame>()
    private val waiting = ArrayDeque<Pose>()
    private val faultJoints = HashMap<String, MutableSet<Joint>>()
    private val checkJoints = HashMap<String, MutableSet<Joint>>()
    private var startMs = 0L
    private var stride = 1
    private var skipped = 0
    private var exercise: ExerciseType? = null

    /** Frames held for the repetition in progress. */
    val buffered: Int get() = frames.size

    fun clear() {
        frames.clear()
        faultJoints.clear()
        checkJoints.clear()
        stride = 1
        skipped = 0
    }

    /** Feed every analysed frame; returns the motion of a repetition that finished in it, else null. */
    fun record(pose: Pose, feedback: Feedback): RepMotion? {
        if (feedback.exercise != exercise) {
            clear()
            waiting.clear()
            exercise = feedback.exercise
        }
        if (feedback.completedRep != null) {
            add(pose, feedback, force = true)
            val motion = RepMotion(sample(), faultJoints.toMap(), checkJoints.toMap())
            clear()
            return motion
        }
        when (feedback.stage) {
            Stage.MOVING -> add(pose, feedback, force = false)
            // The person may come back into view before the analyzer gives the repetition up.
            Stage.NO_PERSON, Stage.POSITIONING -> if (frames.isNotEmpty()) add(pose, feedback, force = false)
            else -> {
                // Between repetitions: nothing is in progress, but the last few frames show the start.
                clear()
                waiting.addLast(pose)
                while (waiting.size > preRoll) waiting.removeFirst()
            }
        }
        return null
    }

    private fun add(pose: Pose, feedback: Feedback, force: Boolean) {
        if (frames.isEmpty()) {
            val first = waiting.firstOrNull() ?: pose
            startMs = first.timestampMs
            for (earlier in waiting) frames += MotionFrame.of(earlier, 0L.coerceAtLeast(earlier.timestampMs - startMs))
            waiting.clear()
        }
        for (fault in feedback.activeFaults) faultJoints.getOrPut(fault.id) { HashSet() } += fault.joints
        for (reading in feedback.readings) {
            val joint = reading.joint ?: continue
            checkJoints.getOrPut(reading.check.id) { HashSet() } += joint
        }
        if (!force && ++skipped < stride) return
        skipped = 0
        frames += MotionFrame.of(pose, (pose.timestampMs - startMs).coerceAtLeast(0L))
        if (frames.size >= maxBuffered) {
            // Keep every other frame, and from now on take half as many.
            var kept = 0
            for (i in frames.indices step 2) frames[kept++] = frames[i]
            while (frames.size > kept) frames.removeAt(frames.size - 1)
            stride *= 2
        }
    }

    /** At most [maxFrames] frames, evenly spaced, always including the first and the last. */
    private fun sample(): List<MotionFrame> = evenlySpaced(frames, maxFrames)

    companion object {
        /** Frames attached to one repetition. */
        const val MAX_FRAMES = 60

        /** Frames held while a repetition is in progress, before thinning: 20 s at 30 fps. */
        const val MAX_BUFFERED = 600

        /** Frames from just before the repetition was recognised, so its start is included. */
        const val PRE_ROLL = 4

        fun <T> evenlySpaced(items: List<T>, count: Int): List<T> {
            if (items.size <= count) return items.toList()
            if (count <= 1) return listOf(items.last())
            val last = items.size - 1
            return List(count) { i -> items[Math.round(i.toDouble() * last / (count - 1)).toInt()] }
        }
    }
}
