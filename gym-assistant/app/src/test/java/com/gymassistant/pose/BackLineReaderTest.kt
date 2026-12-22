package com.gymassistant.pose

import java.io.DataInputStream
import java.util.zip.GZIPInputStream
import kotlin.math.abs
import kotlin.math.ln
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

/**
 * Pictures of the app's 3D figure with its spine bent by known amounts, as the two real models saw
 * them: the joints from MoveNet Thunder, the outline from the MediaPipe pose model.
 */
class BackLineReaderTest {
    private class Case(val posture: Int, val view: Int, val spine: Int, val crop: CropRegion, val pose: Pose, val outline: FloatArray)

    private val cases: List<Case> = DataInputStream(
        GZIPInputStream(javaClass.getResourceAsStream("/back_outlines.bin.gz")!!).buffered(),
    ).use { data ->
        List(data.readInt()) {
            val posture = data.readInt()
            val view = data.readInt()
            val spine = data.readInt()
            val crop = CropRegion(data.readFloat(), data.readFloat(), data.readFloat())
            val joints = List(Joint.COUNT) { Keypoint(data.readFloat(), data.readFloat(), data.readFloat()) }
            val cells = ByteArray(BackLineReader.MAP_SIZE * BackLineReader.MAP_SIZE).also { data.readFully(it) }
            val outline = FloatArray(cells.size) { i ->
                val p = ((cells[i].toInt() and 0xFF) / 255f).coerceIn(0.002f, 0.998f)
                ln(p / (1 - p))
            }
            Case(posture, view, spine, crop, Pose(joints, 480, 480, 0), outline)
        }
    }

    private fun Case.read() = BackLineReader.read(outline, crop, pose)
    private fun Case.name() = "posture $posture view $view spine $spine: ${read()?.bend}"

    /** Posture 4 is a row, with the elbow drawn past the back. */
    private val hinges = cases.filter { it.posture < 4 }

    @Test
    fun `side-on, the bend of the back is read to within 12 degrees`() {
        val sideOn = hinges.filter { it.view == 90 }
        for (case in sideOn) {
            val back = case.read()
            assertNotNull(case.name(), back)
            // Past 45 degrees it only has to read as clearly rounded.
            if (case.spine <= 40) assertEquals(case.name(), case.spine.toFloat(), back!!.bend, 12f) else assertTrue(case.name(), back!!.bend > 40f)
        }
    }

    /** 18 degrees off, the far side of the body starts to show: fewer readings, and an arch flattens out. */
    @Test
    fun `with the camera a little off, rounding is neither missed nor made up`() {
        val offAngle = hinges.filter { it.view == 72 }
        val read = offAngle.filter { it.read() != null }
        for (case in read) {
            val bend = case.read()!!.bend
            if (case.spine < 0) assertTrue(case.name(), bend < 15f) else assertEquals(case.name(), case.spine.toFloat(), bend, 12f)
        }
        assertTrue("only ${read.size} of ${offAngle.size} read", read.size > offAngle.size / 2)
    }

    @Test
    fun `an elbow past the back never makes a flat back look rounded`() {
        for (case in cases.filter { it.posture == 4 && it.spine <= 0 }) {
            val back = case.read() ?: continue
            assertTrue(case.name(), back.bend < 28f)
        }
    }

    @Test
    fun `the points run from the hips to the shoulders along the edge of the body`() {
        val case = hinges.first { it.posture == 1 && it.view == 90 && it.spine == 40 }
        val points = case.read()!!.points
        assertEquals(9, points.size)
        val hip = case.pose[Joint.LEFT_HIP]
        val shoulder = case.pose[Joint.LEFT_SHOULDER]
        fun gap(a: Keypoint, b: Keypoint) = abs(a.x - b.x) + abs(a.y - b.y)
        assertTrue(gap(points.first(), hip) < gap(points.first(), shoulder))
        assertTrue(gap(points.last(), shoulder) < gap(points.last(), hip))
        // Bent forward, the back is the upper edge.
        assertTrue(points[4].y < (hip.y + shoulder.y) / 2)
    }

    @Test
    fun `no back is read without a body, or with a hole in it`() {
        val case = hinges.first { it.posture == 1 && it.view == 90 && it.spine == 0 }
        val nothing = FloatArray(case.outline.size) { -6f }
        assertNull(BackLineReader.read(nothing, case.crop, case.pose))
        val everywhere = FloatArray(case.outline.size) { 6f }
        assertNull(BackLineReader.read(everywhere, case.crop, case.pose))
    }
}
