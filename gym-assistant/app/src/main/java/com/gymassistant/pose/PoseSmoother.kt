package com.gymassistant.pose

import kotlin.math.PI
import kotlin.math.abs
import kotlin.math.max

/**
 * One Euro filter: a low-pass filter whose cutoff rises with speed, so a still body is steady
 * and a moving one is not delayed.
 */
class OneEuroFilter(
    private val minCutoffHz: Float,
    private val beta: Float,
    private val derivativeCutoffHz: Float = 1f,
) {
    private var hasValue = false
    private var lastValue = 0f
    private var lastDerivative = 0f
    private var lastTimeSec = 0.0

    fun reset() {
        hasValue = false
    }

    fun filter(value: Float, timeSec: Double): Float {
        if (!hasValue) {
            hasValue = true
            lastValue = value
            lastDerivative = 0f
            lastTimeSec = timeSec
            return value
        }
        val dt = (timeSec - lastTimeSec).toFloat()
        if (dt <= 0f) return lastValue
        lastTimeSec = timeSec

        val derivative = (value - lastValue) / dt
        lastDerivative += alpha(dt, derivativeCutoffHz) * (derivative - lastDerivative)
        val cutoff = minCutoffHz + beta * abs(lastDerivative)
        lastValue += alpha(dt, cutoff) * (value - lastValue)
        return lastValue
    }

    private fun alpha(dt: Float, cutoffHz: Float): Float {
        val tau = 1f / (2f * PI.toFloat() * cutoffHz)
        return 1f / (1f + tau / dt)
    }
}

/**
 * Removes frame-to-frame jitter from a stream of poses, and bridges the moments in which the
 * model briefly loses confidence in a joint it was tracking — common with the integer models,
 * and with joints near the edge of the picture.
 */
class PoseSmoother(
    private val minCutoffHz: Float = 1.5f,
    private val beta: Float = 8f,
    /** How long a joint that drops out is kept where it was last seen. */
    private val holdMs: Long = 300,
) {
    private val xFilters = Array(Joint.COUNT) { OneEuroFilter(minCutoffHz, beta) }
    private val yFilters = Array(Joint.COUNT) { OneEuroFilter(minCutoffHz, beta) }
    private val lastSeen = arrayOfNulls<Keypoint>(Joint.COUNT)
    private val lastSeenAtMs = LongArray(Joint.COUNT)

    fun reset() {
        xFilters.forEach { it.reset() }
        yFilters.forEach { it.reset() }
        lastSeen.fill(null)
    }

    fun smooth(pose: Pose): Pose {
        // Filter in units of the image's longer side so the tuning does not depend on resolution.
        val scale = max(pose.imageWidth, pose.imageHeight).toFloat()
        val timeSec = pose.timestampMs / 1000.0
        val smoothed = pose.keypoints.mapIndexed { index, keypoint ->
            if (keypoint.score >= Pose.MIN_SCORE) {
                val seen = Keypoint(
                    xFilters[index].filter(keypoint.x / scale, timeSec) * scale,
                    yFilters[index].filter(keypoint.y / scale, timeSec) * scale,
                    keypoint.score,
                )
                lastSeen[index] = seen
                lastSeenAtMs[index] = pose.timestampMs
                seen
            } else {
                val held = lastSeen[index]
                if (held != null && pose.timestampMs - lastSeenAtMs[index] in 0..holdMs) {
                    held
                } else {
                    // Forget joints that are gone, so they do not glide in from a stale position.
                    lastSeen[index] = null
                    xFilters[index].reset()
                    yFilters[index].reset()
                    keypoint
                }
            }
        }
        return Pose(smoothed, pose.imageWidth, pose.imageHeight, pose.timestampMs)
    }
}
