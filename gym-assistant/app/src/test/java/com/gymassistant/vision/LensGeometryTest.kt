package com.gymassistant.vision

import com.gymassistant.pose.CropRegion
import org.junit.Assert.assertEquals
import org.junit.Test

class LensGeometryTest {
    private fun same(left: Float, top: Float, size: Float, region: CropRegion) {
        assertEquals(left, region.left, 0.01f)
        assertEquals(top, region.top, 0.01f)
        assertEquals(size, region.size, 0.01f)
    }

    @Test
    fun `the guide is found in a picture that is cut off at the sides`() {
        // 960 x 1280 on a screen of 1080 x 2400: drawn 1800 wide, 360 cut off on each side.
        same(192f + 100 / 1.875f, 200 / 1.875f, 400 / 1.875f, LensGeometry.toPicture(100f, 200f, 400f, 1080, 2400, 960, 1280))
    }

    @Test
    fun `the guide is found in a picture that is cut off at top and bottom`() {
        // 1000 x 2000 on a screen of 1000 x 1000.
        same(10f, 520f, 300f, LensGeometry.toPicture(10f, 20f, 300f, 1000, 1000, 1000, 2000))
    }

    @Test
    fun `the scene is as wide on the table whatever the plate`() {
        val guide = CropRegion(100f, 200f, 300f)
        for (plate in listOf(18f, 26f, 30f)) {
            val scene = LensGeometry.scene(guide, plate)
            assertEquals(LensGeometry.SCENE_CM, scene.size / guide.size * plate, 0.01f)
            assertEquals(250f, scene.left + scene.size / 2, 0.01f)
            assertEquals(350f, scene.top + scene.size / 2, 0.01f)
        }
    }

    @Test
    fun `the table is painted over, but a small plate keeps some of it`() {
        assertEquals(26f / LensGeometry.SCENE_CM, LensGeometry.visible(26f), 1e-4f)
        assertEquals(0.85f, LensGeometry.visible(18f), 0f)
        assertEquals(1f, LensGeometry.visible(34f), 0f)
    }

    @Test
    fun `the quarters reach into every corner of the scene`() {
        val views = LensGeometry.views(CropRegion(0f, 0f, 448f))
        assertEquals(5, views.size)
        same(0f, 0f, 448f, views[0])
        same(0f, 0f, 269f, views[1])
        same(179f, 0f, 269f, views[2])
        same(0f, 179f, 269f, views[3])
        same(179f, 179f, 269f, views[4])
    }
}
