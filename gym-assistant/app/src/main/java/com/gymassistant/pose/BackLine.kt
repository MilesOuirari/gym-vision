package com.gymassistant.pose

import kotlin.math.abs
import kotlin.math.acos
import kotlin.math.atan
import kotlin.math.exp
import kotlin.math.hypot

/**
 * The line of the back, seen from the side: nine points from the hips up to the shoulders, and
 * how far the spine is bent between its lower and its upper end.
 */
class BackLine(
    /** In pixels of the upright camera image, from the hips to the shoulders. */
    val points: List<Keypoint>,
    /** Degrees: 0 is a neutral back, + rounded, − arched. */
    val bend: Float,
)

/**
 * Reads the line of the back off the outline of the body.
 *
 * The pose model gives one point for the shoulder and one for the hip, and nothing between them.
 * But seen from the side the edge of the body *is* the back. Rays go out from the straight line
 * between hip and shoulder, square to it on the side of the back, and end where the body does.
 * The bend is the angle between the lowest part of that edge and its upper part.
 *
 * On a 3D figure whose spine was bent by known amounts, from standing to nearly horizontal and
 * seen side-on, the reading was within 7 degrees of the true bend up to 40 degrees. That is a bare
 * figure on a plain background; loose clothing on a real person will blur it. Where the edge is
 * not the back (an elbow drawn past it, clothing lost against the background) there is no
 * reading, rather than a wrong one.
 */
object BackLineReader {
    /** Side of the square outline map, in cells. */
    const val MAP_SIZE = 256

    /**
     * @param outline [MAP_SIZE] x [MAP_SIZE] values for the picture inside [crop], row by row:
     *   above 0 where the model sees the body (a logit)
     */
    fun read(outline: FloatArray, crop: CropRegion, pose: Pose): BackLine? {
        val torso = arrayOf(Joint.LEFT_SHOULDER, Joint.RIGHT_SHOULDER, Joint.LEFT_HIP, Joint.RIGHT_HIP)
        if (torso.count { pose.isVisible(it) } < 3) return null
        val scale = MAP_SIZE / crop.size
        fun x(joint: Joint) = (pose[joint].x - crop.left) * scale
        fun y(joint: Joint) = (pose[joint].y - crop.top) * scale

        val hipX = (x(Joint.LEFT_HIP) + x(Joint.RIGHT_HIP)) / 2f
        val hipY = (y(Joint.LEFT_HIP) + y(Joint.RIGHT_HIP)) / 2f
        val shoulderX = (x(Joint.LEFT_SHOULDER) + x(Joint.RIGHT_SHOULDER)) / 2f
        val shoulderY = (y(Joint.LEFT_SHOULDER) + y(Joint.RIGHT_SHOULDER)) / 2f
        val length = hypot(shoulderX - hipX, shoulderY - hipY)
        if (length < MIN_TORSO_CELLS) return null
        val shoulderWidth = hypot(x(Joint.LEFT_SHOULDER) - x(Joint.RIGHT_SHOULDER), y(Joint.LEFT_SHOULDER) - y(Joint.RIGHT_SHOULDER))
        if (shoulderWidth > MAX_SHOULDER_WIDTH * length) return null

        val alongX = (shoulderX - hipX) / length
        val alongY = (shoulderY - hipY) / length
        var outX = -alongY
        var outY = alongX
        // Bent forward, the back is the upper side; standing, it is the side the face looks away from.
        val tilt = Math.toDegrees(acos((-alongY).coerceIn(-1f, 1f)).toDouble())
        val backIsOut = if (tilt > UPRIGHT_BELOW) {
            outY < 0f
        } else {
            val ear = if (pose[Joint.LEFT_EAR].score >= pose[Joint.RIGHT_EAR].score) Joint.LEFT_EAR else Joint.RIGHT_EAR
            if (!pose.allVisible(ear, Joint.NOSE)) return null
            outX * (x(Joint.NOSE) - x(ear)) + outY * (y(Joint.NOSE) - y(ear)) < 0f
        }
        if (!backIsOut) {
            outX = -outX
            outY = -outY
        }

        // An elbow behind the back hides its edge.
        for (elbow in arrayOf(Joint.LEFT_ELBOW, Joint.RIGHT_ELBOW)) {
            if (!pose.isVisible(elbow)) continue
            val dx = x(elbow) - hipX
            val dy = y(elbow) - hipY
            val behind = (dx * outX + dy * outY) / length
            val up = (dx * alongX + dy * alongY) / length
            if (behind > MAX_ELBOW_BEHIND && up in -0.2f..1.1f) return null
        }

        val depths = FloatArray(SAMPLES)
        for (i in 0 until SAMPLES) {
            val along = (FIRST + i * STEP) * length
            val depth = edge(outline, hipX + alongX * along, hipY + alongY * along, outX, outY, length * MAX_DEPTH)
            if (depth.isNaN()) return null
            depths[i] = depth / length
            // A back has no steps: a jump means a hole in the outline, or something else in the way.
            if (i > 0 && abs(depths[i] - depths[i - 1]) > MAX_STEP) return null
        }

        val bend = slopeDegrees(depths, LOWER) - slopeDegrees(depths, UPPER)
        val points = List(POINTS) { index ->
            val at = index * (SAMPLES - 1f) / (POINTS - 1f)
            val i = at.toInt().coerceAtMost(SAMPLES - 2)
            val depth = (depths[i] + (depths[i + 1] - depths[i]) * (at - i)) * length
            val along = (FIRST + at * STEP) * length
            Keypoint(
                crop.left + (hipX + alongX * along + outX * depth) / scale,
                crop.top + (hipY + alongY * along + outY * depth) / scale,
                1f,
            )
        }
        return BackLine(points, bend + NEUTRAL_EDGE)
    }

    /** How far the body reaches from a point in it along (dx, dy); NaN if the point is outside or the edge is not met. */
    private fun edge(outline: FloatArray, x: Float, y: Float, dx: Float, dy: Float, limit: Float): Float {
        var before = at(outline, x, y)
        if (before < 0.5f) return Float.NaN
        var distance = 0f
        while (distance < limit) {
            distance += RAY_STEP
            val here = at(outline, x + dx * distance, y + dy * distance)
            if (here < 0.5f) return distance - RAY_STEP * (0.5f - here) / (before - here)
            before = here
        }
        return Float.NaN
    }

    /** The chance that the body covers a point of the map, between its cells; outside the map there is no body. */
    private fun at(outline: FloatArray, x: Float, y: Float): Float {
        if (x < 0f || y < 0f || x >= MAP_SIZE - 1 || y >= MAP_SIZE - 1) return 0f
        val column = x.toInt()
        val row = y.toInt()
        val fx = x - column
        val fy = y - row
        fun cell(r: Int, c: Int): Float = 1f / (1f + exp(-outline[r * MAP_SIZE + c]))
        val top = cell(row, column) * (1 - fx) + cell(row, column + 1) * fx
        val bottom = cell(row + 1, column) * (1 - fx) + cell(row + 1, column + 1) * fx
        return top * (1 - fy) + bottom * fy
    }

    /** The direction of the straight line that best fits [depths] over [range]. */
    private fun slopeDegrees(depths: FloatArray, range: IntRange): Float {
        val meanAt = (range.first + range.last) / 2f
        var product = 0f
        var square = 0f
        for (i in range) {
            product += (i - meanAt) * depths[i]
            square += (i - meanAt) * (i - meanAt)
        }
        return Math.toDegrees(atan(product / square / STEP).toDouble()).toFloat()
    }

    private const val POINTS = 9

    /** Where the rays start, as a share of the way from hip to shoulder: from just below the hips. */
    private const val FIRST = -0.1f
    private const val STEP = 0.05f
    private const val SAMPLES = 21

    /** The samples over the sacrum and lowest back, and over the ribs. The waist between them is left out. */
    private val LOWER = 0..8
    private val UPPER = 14..20

    /** What the edge of a neutral back measures: the seat and the shoulder blades stand out from the waist. */
    private const val NEUTRAL_EDGE = 14f

    private const val RAY_STEP = 0.5f
    private const val MAX_DEPTH = 0.75f
    private const val MAX_STEP = 0.07f
    private const val MIN_TORSO_CELLS = 28f
    private const val MAX_SHOULDER_WIDTH = 0.5f
    private const val MAX_ELBOW_BEHIND = 0.1f
    private const val UPRIGHT_BELOW = 25.0
}
