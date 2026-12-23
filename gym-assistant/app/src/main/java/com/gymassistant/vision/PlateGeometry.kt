package com.gymassistant.vision

import kotlin.math.abs
import kotlin.math.acos
import kotlin.math.sqrt

/** A point or a direction in the room, in metres; y is up. */
data class Vec(val x: Float, val y: Float, val z: Float) {
    operator fun plus(o: Vec) = Vec(x + o.x, y + o.y, z + o.z)
    operator fun minus(o: Vec) = Vec(x - o.x, y - o.y, z - o.z)
    operator fun times(k: Float) = Vec(x * k, y * k, z * k)
    fun dot(o: Vec) = x * o.x + y * o.y + z * o.z
    val length: Float get() = sqrt(dot(this))
}

/**
 * How the camera stands in the room.
 *
 * @param pose camera to room, 4 x 4, column by column; the camera looks along its -z
 * @param projection the perspective of what is on the screen, 4 x 4, column by column
 */
class Eye(private val pose: FloatArray, private val projection: FloatArray) {
    val position get() = Vec(pose[12], pose[13], pose[14])
    val forward get() = turned(0f, 0f, -1f)

    /** The direction that is seen at a point of the screen; x and y from -1 to 1, up is positive. */
    fun ray(x: Float, y: Float): Vec = turned((x + projection[8]) / projection[0], (y + projection[9]) / projection[5], -1f)

    private fun turned(x: Float, y: Float, z: Float) = Vec(
        pose[0] * x + pose[4] * y + pose[8] * z,
        pose[1] * x + pose[5] * y + pose[9] * z,
        pose[2] * x + pose[6] * y + pose[10] * z,
    )
}

/** Measures a plate that fills a ring on the screen, once the place of the table is known. */
object PlateGeometry {
    /**
     * @param x,y,size the ring's square on a screen of [width] x [height]
     * @param tableY height of the table in the room
     * @param rimCm how far the rim is above the table. It is nearer to the camera than the table
     *   is, so without this a plate would come out some per cent too wide.
     * @return the width across and along the ring averaged, in cm, or null if the table is out of sight
     */
    fun widthCm(eye: Eye, x: Float, y: Float, size: Float, width: Int, height: Int, tableY: Float, rimCm: Float): Float? {
        val rimY = tableY + rimCm / 100f
        fun at(px: Float, py: Float): Vec? {
            val ray = eye.ray(2f * px / width - 1f, 1f - 2f * py / height)
            if (ray.y > -0.05f) return null
            val far = (rimY - eye.position.y) / ray.y
            return if (far > 0f) eye.position + ray * far else null
        }
        val half = size / 2f
        val left = at(x, y + half) ?: return null
        val right = at(x + size, y + half) ?: return null
        val top = at(x + half, y) ?: return null
        val bottom = at(x + half, y + size) ?: return null
        return ((right - left).length + (bottom - top).length) * 50f
    }

    /** Degrees between looking straight down and where the camera looks. */
    fun tilt(eye: Eye): Float {
        val forward = eye.forward
        return Math.toDegrees(acos((-forward.y / forward.length).coerceIn(-1f, 1f)).toDouble()).toFloat()
    }

    /** A level surface seen around the plate. [inside]: the point lies in the part already seen, not in its extension. */
    data class Surface(val id: Int, val y: Float, val inside: Boolean)

    /**
     * The height of the table, from the surfaces found at some points just outside the plate.
     * The plate itself can be taken for a surface, and so can the floor beyond the table's edge:
     * the table is the one found at most points, and of two the lower one, as long as it is
     * within reach of the hand that holds the phone.
     */
    fun tableY(found: List<Surface>, cameraY: Float): Float? = found
        .filter { cameraY - it.y in 0.12f..1.1f }
        .groupBy { it.id }.values
        .maxWithOrNull(compareBy({ it.count(Surface::inside) }, { it.size }, { -it.first().y }))
        ?.map { it.y }?.average()?.toFloat()
}

/** Turns a trembling series of widths into one that can be read, and says when it has settled. */
class SteadyWidth {
    private val times = ArrayDeque<Long>()
    private val widths = ArrayDeque<Float>()

    fun clear() {
        times.clear()
        widths.clear()
    }

    /** @return the middle of the last second's widths, and whether they agree */
    fun add(cm: Float, nowMs: Long): Pair<Float, Boolean> {
        times += nowMs
        widths += cm
        while (nowMs - times.first() > WINDOW_MS) {
            times.removeFirst()
            widths.removeFirst()
        }
        val sorted = widths.sorted()
        val middle = sorted[sorted.size / 2]
        val spread = sorted.map { abs(it - middle) }.sorted()[sorted.size * 4 / 5]
        val long = nowMs - times.first() >= WINDOW_MS * 7 / 10 && widths.size >= 8
        return middle to (long && spread <= middle * AGREES)
    }

    private companion object {
        const val WINDOW_MS = 1000L
        const val AGREES = 0.02f
    }
}
