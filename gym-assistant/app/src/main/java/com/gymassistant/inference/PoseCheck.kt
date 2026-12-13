package com.gymassistant.inference

import com.gymassistant.pose.Joint
import kotlin.math.hypot

/** Judges whether a model output is a correct reading of the self-test figure. */
object PoseCheck {
    /** Mean joint error, as a fraction of the image, above which an output is wrong. */
    const val MAX_MEAN_ERROR = 0.08f

    /** Joints the model must report seeing for the output to count. */
    const val MIN_CONFIDENT_JOINTS = 9
    private const val MIN_SCORE = 0.2f

    data class Verdict(
        /** Mean distance between found and true joint positions, as a fraction of the image. */
        val meanError: Float,
        val confidentJoints: Int,
        /** Joints found farther than [MAX_MEAN_ERROR] from where they are. */
        val misplacedJoints: Int,
        val pass: Boolean,
    )

    /**
     * @param output raw MoveNet output: 17 x (y, x, score), normalized to the input image
     * @param truth where the joints really are, as (x, y) fractions of the image
     */
    fun verify(output: FloatArray, truth: Map<Joint, Pair<Float, Float>>): Verdict {
        var errorSum = 0f
        var confident = 0
        var misplaced = 0
        var finite = true
        for ((joint, position) in truth) {
            val y = output[joint.ordinal * 3]
            val x = output[joint.ordinal * 3 + 1]
            val score = output[joint.ordinal * 3 + 2]
            if (!x.isFinite() || !y.isFinite() || !score.isFinite()) finite = false
            val error = hypot(x - position.first, y - position.second)
            errorSum += error
            if (!(error <= MAX_MEAN_ERROR)) misplaced++
            if (score >= MIN_SCORE) confident++
        }
        val meanError = if (finite) errorSum / truth.size else Float.POSITIVE_INFINITY
        return Verdict(meanError, confident, misplaced, finite && meanError <= MAX_MEAN_ERROR && confident >= MIN_CONFIDENT_JOINTS)
    }
}
