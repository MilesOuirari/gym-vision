package com.gymassistant.exercise

import com.gymassistant.pose.Pose
import com.gymassistant.pose.Side

/**
 * Watches the back for rounding under load, in the exercises that hinge or squat. Reads
 * [Pose.back]; frames without it (facing the camera, an arm in the way) simply say nothing.
 *
 * Nobody's back is a straight edge: build and clothing shift the reading, so it is taken from how
 * the person stands before the repetition, within reason. A back that is already slumped when
 * standing does not become the norm.
 */
internal class BackWatch(prefix: String, private val liftWord: String) {
    val check = CheckSpec(
        id = "${prefix}_back", label = "Back rounding", unit = "°", pick = Pick.HIGHEST_HELD,
        target = 15f, limit = MAX_ROUNDING, worst = 60f, weight = 30,
        faultIds = setOf("${prefix}_back_round"),
        praise = "back stays flat under the load",
        advice = advice(liftWord),
    )

    private var standing: Float? = null
    private val recent = ArrayDeque<Float>()

    fun reset() {
        standing = null
        recent.clear()
    }

    /**
     * @param atRest whether the person is standing in the start position
     * @return the reading for this frame with the fault it amounts to, or null if the back cannot be judged
     */
    fun look(pose: Pose, side: Side, atRest: Boolean): Pair<Reading, Fault?>? {
        val back = pose.back ?: run {
            recent.clear()
            return null
        }
        if (atRest) {
            val seen = back.bend.coerceIn(-MAX_POSTURE, MAX_POSTURE)
            standing = standing?.let { it + (seen - it) * 0.1f } ?: seen
        }
        recent.addLast(back.bend - (standing ?: 0f))
        if (recent.size > WINDOW) recent.removeFirst()
        // The middle of the last few frames: one bad outline does not show.
        val rounding = recent.sorted()[recent.size / 2].coerceAtLeast(0f)
        val fault = if (rounding > MAX_ROUNDING && recent.size == WINDOW) {
            Fault(
                id = check.faultIds.first(),
                message = "Back is rounding — chest up, brace",
                spoken = "Flatten your back",
                joints = setOf(side.shoulder, side.hip),
            )
        } else {
            null
        }
        return Reading(check, rounding, side.shoulder) to fault
    }

    companion object {
        fun advice(liftWord: String) = "Keep your back flat: lift your chest and brace your stomach before you $liftWord"

        /** Degrees of bend beyond standing posture at which a back counts as rounded. */
        const val MAX_ROUNDING = 28f

        /** How far a person's own standing posture may shift the zero. */
        private const val MAX_POSTURE = 12f
        private const val WINDOW = 5
    }
}
