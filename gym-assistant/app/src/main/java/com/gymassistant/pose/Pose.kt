package com.gymassistant.pose

/** The 17 COCO keypoints, in the order MoveNet emits them. Left/right are the person's own. */
enum class Joint {
    NOSE,
    LEFT_EYE, RIGHT_EYE,
    LEFT_EAR, RIGHT_EAR,
    LEFT_SHOULDER, RIGHT_SHOULDER,
    LEFT_ELBOW, RIGHT_ELBOW,
    LEFT_WRIST, RIGHT_WRIST,
    LEFT_HIP, RIGHT_HIP,
    LEFT_KNEE, RIGHT_KNEE,
    LEFT_ANKLE, RIGHT_ANKLE;

    companion object {
        const val COUNT = 17
    }
}

enum class Side(
    val shoulder: Joint,
    val elbow: Joint,
    val wrist: Joint,
    val hip: Joint,
    val knee: Joint,
    val ankle: Joint,
) {
    LEFT(
        Joint.LEFT_SHOULDER, Joint.LEFT_ELBOW, Joint.LEFT_WRIST,
        Joint.LEFT_HIP, Joint.LEFT_KNEE, Joint.LEFT_ANKLE,
    ),
    RIGHT(
        Joint.RIGHT_SHOULDER, Joint.RIGHT_ELBOW, Joint.RIGHT_WRIST,
        Joint.RIGHT_HIP, Joint.RIGHT_KNEE, Joint.RIGHT_ANKLE,
    );

    val other: Side get() = if (this == LEFT) RIGHT else LEFT
}

/** A keypoint in pixels of the upright camera image, with the model's confidence in [0, 1]. */
data class Keypoint(val x: Float, val y: Float, val score: Float)

class Pose(
    val keypoints: List<Keypoint>,
    val imageWidth: Int,
    val imageHeight: Int,
    val timestampMs: Long,
    /** The line of the back, when it was looked for and can be seen. */
    val back: BackLine? = null,
) {
    init {
        require(keypoints.size == Joint.COUNT) { "Expected ${Joint.COUNT} keypoints, got ${keypoints.size}" }
    }

    fun withBack(back: BackLine?) = Pose(keypoints, imageWidth, imageHeight, timestampMs, back)

    operator fun get(joint: Joint): Keypoint = keypoints[joint.ordinal]

    fun isVisible(joint: Joint, minScore: Float = MIN_SCORE): Boolean = this[joint].score >= minScore

    fun allVisible(vararg joints: Joint): Boolean = joints.all { isVisible(it) }

    val visibleCount: Int get() = keypoints.count { it.score >= MIN_SCORE }

    companion object {
        /** Keypoints below this confidence are treated as not seen. */
        const val MIN_SCORE = 0.3f

        /** Skeleton segments, for drawing. */
        val BONES: List<Pair<Joint, Joint>> = listOf(
            Joint.LEFT_SHOULDER to Joint.RIGHT_SHOULDER,
            Joint.LEFT_SHOULDER to Joint.LEFT_ELBOW,
            Joint.LEFT_ELBOW to Joint.LEFT_WRIST,
            Joint.RIGHT_SHOULDER to Joint.RIGHT_ELBOW,
            Joint.RIGHT_ELBOW to Joint.RIGHT_WRIST,
            Joint.LEFT_SHOULDER to Joint.LEFT_HIP,
            Joint.RIGHT_SHOULDER to Joint.RIGHT_HIP,
            Joint.LEFT_HIP to Joint.RIGHT_HIP,
            Joint.LEFT_HIP to Joint.LEFT_KNEE,
            Joint.LEFT_KNEE to Joint.LEFT_ANKLE,
            Joint.RIGHT_HIP to Joint.RIGHT_KNEE,
            Joint.RIGHT_KNEE to Joint.RIGHT_ANKLE,
        )
    }
}
