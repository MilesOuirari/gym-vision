package com.gymassistant.pose

import kotlin.math.abs
import kotlin.math.max
import kotlin.math.min

/**
 * The square part of the upright camera image that is fed to the model, in image pixels.
 * It may extend past the image; the part outside is filled with black.
 *
 * MoveNet is most accurate when the person fills its input, so each frame is cropped around
 * where the body was in the previous frame.
 */
data class CropRegion(val left: Float, val top: Float, val size: Float) {

    companion object {
        private const val TORSO_EXPANSION = 1.9f
        private const val BODY_EXPANSION = 1.2f

        /** The whole image, letterboxed into a square. */
        fun full(imageWidth: Int, imageHeight: Int): CropRegion {
            val size = max(imageWidth, imageHeight).toFloat()
            return CropRegion((imageWidth - size) / 2f, (imageHeight - size) / 2f, size)
        }

        /** The crop to use for the frame that follows [pose]. */
        fun following(pose: Pose): CropRegion {
            val width = pose.imageWidth
            val height = pose.imageHeight
            val fallback = full(width, height)

            val torso = listOf(Joint.LEFT_SHOULDER, Joint.RIGHT_SHOULDER, Joint.LEFT_HIP, Joint.RIGHT_HIP)
            val hipSeen = pose.isVisible(Joint.LEFT_HIP) || pose.isVisible(Joint.RIGHT_HIP)
            val shoulderSeen = pose.isVisible(Joint.LEFT_SHOULDER) || pose.isVisible(Joint.RIGHT_SHOULDER)
            if (!hipSeen || !shoulderSeen) return fallback

            val centerX = (pose[Joint.LEFT_HIP].x + pose[Joint.RIGHT_HIP].x) / 2f
            val centerY = (pose[Joint.LEFT_HIP].y + pose[Joint.RIGHT_HIP].y) / 2f

            var torsoRange = 0f
            for (joint in torso) {
                torsoRange = max(torsoRange, abs(pose[joint].x - centerX))
                torsoRange = max(torsoRange, abs(pose[joint].y - centerY))
            }
            var bodyRange = 0f
            for (keypoint in pose.keypoints) {
                if (keypoint.score < Pose.MIN_SCORE) continue
                bodyRange = max(bodyRange, abs(keypoint.x - centerX))
                bodyRange = max(bodyRange, abs(keypoint.y - centerY))
            }

            var half = max(torsoRange * TORSO_EXPANSION, bodyRange * BODY_EXPANSION)
            val farthestEdge = max(max(centerX, width - centerX), max(centerY, height - centerY))
            half = min(half, farthestEdge)
            if (half <= 0f || half > max(width, height) / 2f) return fallback
            return CropRegion(centerX - half, centerY - half, half * 2f)
        }
    }
}
