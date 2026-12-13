package com.gymassistant.pose

/** Converts MoveNet's raw output into a [Pose] in image pixels. */
object MoveNetDecoder {
    /** Length of the output tensor: 17 keypoints of (y, x, score), normalized to the model input. */
    const val OUTPUT_SIZE = Joint.COUNT * 3

    fun decode(
        output: FloatArray,
        crop: CropRegion,
        imageWidth: Int,
        imageHeight: Int,
        timestampMs: Long,
    ): Pose {
        require(output.size >= OUTPUT_SIZE) { "MoveNet output has ${output.size} values, expected $OUTPUT_SIZE" }
        val keypoints = List(Joint.COUNT) { index ->
            val y = output[index * 3]
            val x = output[index * 3 + 1]
            val score = output[index * 3 + 2]
            Keypoint(crop.left + x * crop.size, crop.top + y * crop.size, score.coerceIn(0f, 1f))
        }
        return Pose(keypoints, imageWidth, imageHeight, timestampMs)
    }
}
