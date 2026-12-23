package com.gymassistant.vision

import com.gymassistant.vision.PlateGeometry.Surface
import kotlin.math.cos
import kotlin.math.sin
import kotlin.math.tan
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class PlateGeometryTest {
    private val width = 1080
    private val height = 2340

    /** Looks down from [up] metres, [tilt] degrees towards -z from straight down, turned by [turn] degrees. */
    private fun eye(up: Float, tilt: Float = 0f, turn: Float = 0f, shift: Float = 0f): Eye {
        val a = Math.toRadians(tilt - 90.0)
        val b = Math.toRadians(turn.toDouble())
        val (ca, sa) = cos(a).toFloat() to sin(a).toFloat()
        val (cb, sb) = cos(b).toFloat() to sin(b).toFloat()
        // Turned about the room's y after being pitched about the camera's x.
        val pose = floatArrayOf(cb, 0f, -sb, 0f, sb * sa, ca, cb * sa, 0f, sb * ca, -sa, cb * ca, 0f, 0.3f, up, -0.2f, 1f)
        val tall = 1f / tan(Math.toRadians(35.0)).toFloat()
        val projection = FloatArray(16).also { it[0] = tall * height / width; it[5] = tall; it[8] = shift; it[9] = -shift; it[10] = -1f; it[11] = -1f }
        return Eye(pose, projection)
    }

    /** The ring that a round rim, [cm] wide and [rim] cm above the table, fills when seen from straight above. */
    private fun ringOf(cm: Float, up: Float, rim: Float): Triple<Float, Float, Float> {
        val focal = height / 2f / tan(Math.toRadians(35.0)).toFloat()
        val size = cm / 100f / (up - rim / 100f) * focal
        return Triple((width - size) / 2, (height - size) / 2, size)
    }

    @Test
    fun `a plate that fills the ring is measured, from any height and however the phone is turned`() {
        for (cm in listOf(18f, 26f, 30f)) for (up in listOf(0.35f, 0.5f)) for (turn in listOf(0f, 33f, 140f)) {
            val (x, y, size) = ringOf(cm, up, 2f)
            assertEquals(cm, PlateGeometry.widthCm(eye(up, turn = turn), x, y, size, width, height, 0f, 2f)!!, 0.05f)
        }
    }

    @Test
    fun `without the height of the rim the plate would come out too wide`() {
        val (x, y, size) = ringOf(26f, 0.35f, 2f)
        assertEquals(27.6f, PlateGeometry.widthCm(eye(0.35f), x, y, size, width, height, 0f, 0f)!!, 0.1f)
        // The rim guessed 1 cm wrong costs less than 1 cm of width.
        assertEquals(26f, PlateGeometry.widthCm(eye(0.35f), x, y, size, width, height, 0f, 3f)!!, 0.9f)
    }

    @Test
    fun `the height of the table and an off-centre lens are taken into account`() {
        val (x, y, size) = ringOf(26f, 0.4f, 2f)
        assertEquals(26f, PlateGeometry.widthCm(eye(1.1f), x, y, size, width, height, 0.7f, 2f)!!, 0.05f)
        assertEquals(26f, PlateGeometry.widthCm(eye(0.4f, shift = 0.05f), x, y, size, width, height, 0f, 2f)!!, 0.05f)
    }

    @Test
    fun `a slightly tilted phone still measures well, one that looks ahead sees no table`() {
        val (x, y, size) = ringOf(26f, 0.4f, 2f)
        assertEquals(26f, PlateGeometry.widthCm(eye(0.4f, tilt = 6f), x, y, size, width, height, 0f, 2f)!!, 0.6f)
        assertEquals(6f, PlateGeometry.tilt(eye(0.4f, tilt = 6f)), 0.01f)
        assertNull(PlateGeometry.widthCm(eye(0.4f, tilt = 88f), x, y, size, width, height, 0f, 2f))
    }

    @Test
    fun `the table is told from the plate on it and the floor beside it`() {
        val table = List(3) { Surface(1, 0.72f, true) }
        val plate = Surface(2, 0.745f, true)
        val floor = List(5) { Surface(3, 0f, false) }
        assertEquals(0.72f, PlateGeometry.tableY(table + plate + floor, 1.1f)!!, 1e-4f)
        // Seen equally often, the lower one is the table.
        assertEquals(0.72f, PlateGeometry.tableY(listOf(plate, table[0]), 1.1f)!!, 1e-4f)
        assertNull(PlateGeometry.tableY(listOf(Surface(3, 0f, true)), 1.5f))
        assertNull(PlateGeometry.tableY(emptyList(), 1f))
    }

    @Test
    fun `a width counts once it has held for most of a second`() {
        val steady = SteadyWidth()
        var last = 0f to false
        for (i in 0 until 8) last = steady.add(26f + if (i % 2 == 0) 0.1f else -0.1f, i * 60L)
        assertFalse(last.second)
        for (i in 8 until 20) last = steady.add(if (i == 12) 40f else 26f, i * 60L)
        assertTrue(last.second)
        assertEquals(26f, last.first, 0.1f)
        for (i in 20 until 30) last = steady.add(26f + (i - 20), i * 60L)
        assertFalse(last.second)
    }
}
