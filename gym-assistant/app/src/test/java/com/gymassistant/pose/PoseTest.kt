package com.gymassistant.pose

import com.gymassistant.Figures
import com.gymassistant.exercise.Geometry
import kotlin.math.abs
import kotlin.random.Random
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class GeometryTest {
    private fun p(x: Float, y: Float) = Keypoint(x, y, 1f)

    @Test
    fun `angle at a vertex`() {
        assertEquals(90f, Geometry.angle(p(0f, 1f), p(0f, 0f), p(1f, 0f)), 0.01f)
        assertEquals(180f, Geometry.angle(p(-1f, 0f), p(0f, 0f), p(2f, 0f)), 0.01f)
        assertEquals(45f, Geometry.angle(p(1f, 0f), p(0f, 0f), p(1f, 1f)), 0.01f)
        assertEquals(0f, Geometry.angle(p(1f, 0f), p(0f, 0f), p(3f, 0f)), 0.1f)
    }

    @Test
    fun `tilt of a line`() {
        assertEquals(0f, Geometry.tiltFromVertical(p(5f, 0f), p(5f, 10f)), 0.01f)
        assertEquals(90f, Geometry.tiltFromVertical(p(0f, 3f), p(10f, 3f)), 0.01f)
        assertEquals(45f, Geometry.tiltFromHorizontal(p(0f, 0f), p(-4f, 4f)), 0.01f)
    }
}

class MoveNetDecoderTest {
    @Test
    fun `maps normalized model output through the crop into image pixels`() {
        val output = FloatArray(MoveNetDecoder.OUTPUT_SIZE)
        // Keypoint 0 at the centre of the crop, keypoint 16 at its bottom-right corner.
        output[0] = 0.5f; output[1] = 0.5f; output[2] = 0.8f
        output[48] = 1f; output[49] = 1f; output[50] = 1.3f
        val crop = CropRegion(left = 100f, top = -40f, size = 400f)
        val pose = MoveNetDecoder.decode(output, crop, 480, 640, timestampMs = 7)

        assertEquals(Keypoint(300f, 160f, 0.8f), pose[Joint.NOSE])
        assertEquals(Keypoint(500f, 360f, 1f), pose[Joint.RIGHT_ANKLE])
        assertEquals(7, pose.timestampMs)
    }
}

class CropRegionTest {
    @Test
    fun `the first crop is the whole image, letterboxed to a square`() {
        assertEquals(CropRegion(-80f, 0f, 640f), CropRegion.full(480, 640))
        assertEquals(CropRegion(0f, -80f, 640f), CropRegion.full(640, 480))
    }

    @Test
    fun `the next crop is a square around the body that contains every joint`() {
        val pose = Figures.squatSide(40f, 0)
        val crop = CropRegion.following(pose)
        assertTrue(crop.size < 640f)
        for (keypoint in pose.keypoints.filter { it.score > 0.3f }) {
            assertTrue(keypoint.x in crop.left..crop.left + crop.size)
            assertTrue(keypoint.y in crop.top..crop.top + crop.size)
        }
    }

    @Test
    fun `falls back to the whole image when the torso is not seen`() {
        val hidden = setOf(Joint.LEFT_HIP, Joint.RIGHT_HIP)
        assertEquals(CropRegion.full(480, 640), CropRegion.following(Figures.squatSide(40f, 0, hidden = hidden)))
    }
}

class PoseSmootherTest {
    @Test
    fun `steadies a still body`() {
        val noise = Random(1)
        val smoother = PoseSmoother()
        var rawJitter = 0f
        var smoothJitter = 0f
        var previousRaw: Pose? = null
        var previousSmooth: Pose? = null
        for (frame in 0 until 90) {
            val raw = Figures.squatSide(3f, frame * 33L, noise = noise)
            val smooth = smoother.smooth(raw)
            if (frame > 30) {
                rawJitter += abs(raw[Joint.LEFT_KNEE].x - previousRaw!![Joint.LEFT_KNEE].x)
                smoothJitter += abs(smooth[Joint.LEFT_KNEE].x - previousSmooth!![Joint.LEFT_KNEE].x)
            }
            previousRaw = raw
            previousSmooth = smooth
        }
        assertTrue("raw $rawJitter, smoothed $smoothJitter", smoothJitter < rawJitter * 0.5f)
    }

    @Test
    fun `follows a fast movement without falling far behind`() {
        val smoother = PoseSmoother()
        var worstLag = 0f
        for (frame in 0 until 60) {
            // The knee angle sweeps 90 degrees in one second.
            val raw = Figures.squatSide(3f + frame * 1.5f, frame * 33L)
            val smooth = smoother.smooth(raw)
            worstLag = maxOf(worstLag, Geometry.distance(raw[Joint.LEFT_HIP], smooth[Joint.LEFT_HIP]))
        }
        assertTrue("lag of $worstLag px", worstLag < 12f)
    }

    @Test
    fun `keeps a joint in place through a brief dropout`() {
        val smoother = PoseSmoother()
        val seen = smoother.smooth(Figures.squatSide(3f, 0))[Joint.LEFT_KNEE]
        val during = smoother.smooth(Figures.squatSide(3f, 33, hidden = setOf(Joint.LEFT_KNEE)))
        assertEquals(seen, during[Joint.LEFT_KNEE])
        assertTrue(during.isVisible(Joint.LEFT_KNEE))
    }

    @Test
    fun `lets go of a joint that stays out of sight`() {
        val smoother = PoseSmoother()
        smoother.smooth(Figures.squatSide(3f, 0))
        var pose = Figures.squatSide(3f, 0)
        for (frame in 1..12) pose = smoother.smooth(Figures.squatSide(3f, frame * 33L, hidden = setOf(Joint.LEFT_KNEE)))
        assertFalse(pose.isVisible(Joint.LEFT_KNEE))
    }

    @Test
    fun `does not glide a joint in from where it was last seen`() {
        val smoother = PoseSmoother()
        smoother.smooth(Figures.squatSide(3f, 0))
        for (frame in 1..12) smoother.smooth(Figures.squatSide(3f, frame * 33L, hidden = setOf(Joint.LEFT_KNEE)))
        val back = Figures.squatSide(90f, 13 * 33L)
        assertEquals(back[Joint.LEFT_KNEE], smoother.smooth(back)[Joint.LEFT_KNEE])
    }
}
