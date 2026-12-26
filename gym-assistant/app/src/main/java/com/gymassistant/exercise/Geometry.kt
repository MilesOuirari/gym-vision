package com.gymassistant.exercise

import com.gymassistant.pose.Keypoint
import kotlin.math.abs
import kotlin.math.acos
import kotlin.math.atan2
import kotlin.math.cos
import kotlin.math.hypot

/** 2-D geometry on keypoints. All angles are in degrees. */
object Geometry {
    private const val RAD_TO_DEG = (180.0 / Math.PI).toFloat()

    fun distance(a: Keypoint, b: Keypoint): Float = hypot(a.x - b.x, a.y - b.y)

    fun midpoint(a: Keypoint, b: Keypoint): Keypoint =
        Keypoint((a.x + b.x) / 2f, (a.y + b.y) / 2f, minOf(a.score, b.score))

    /** The interior angle at [vertex] between the segments to [a] and [c], in [0, 180]. */
    fun angle(a: Keypoint, vertex: Keypoint, c: Keypoint): Float {
        val ux = a.x - vertex.x
        val uy = a.y - vertex.y
        val vx = c.x - vertex.x
        val vy = c.y - vertex.y
        val lengths = hypot(ux, uy) * hypot(vx, vy)
        if (lengths < 1e-6f) return 180f
        val cosine = ((ux * vx + uy * vy) / lengths).coerceIn(-1f, 1f)
        return acos(cosine) * RAD_TO_DEG
    }

    /** How far the line through [a] and [b] tilts away from vertical, in [0, 90]. */
    fun tiltFromVertical(a: Keypoint, b: Keypoint): Float =
        atan2(abs(a.x - b.x), abs(a.y - b.y)) * RAD_TO_DEG

    /** How far the line through [a] and [b] tilts away from horizontal, in [0, 90]. */
    fun tiltFromHorizontal(a: Keypoint, b: Keypoint): Float = 90f - tiltFromVertical(a, b)

    fun cosDegrees(degrees: Float): Float = cos(degrees / RAD_TO_DEG)

    fun acosDegrees(cosine: Float): Float = acos(cosine.coerceIn(-1f, 1f)) * RAD_TO_DEG
}
