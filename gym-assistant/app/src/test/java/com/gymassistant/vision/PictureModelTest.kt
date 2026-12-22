package com.gymassistant.vision

import android.graphics.Bitmap
import android.graphics.Color
import com.gymassistant.pose.CropRegion
import org.junit.Assert.assertEquals
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [35])
@GraphicsMode(GraphicsMode.Mode.NATIVE)
class PictureModelTest {
    private val grey = Color.rgb(150, 148, 145)

    /** Red on the left, blue on the right. */
    private fun picture(width: Int, height: Int) = Bitmap.createBitmap(width, height, Bitmap.Config.ARGB_8888).apply {
        eraseColor(Color.RED)
        for (y in 0 until height) for (x in width / 2 until width) setPixel(x, y, Color.BLUE)
    }

    @Test
    fun `a square of the picture is copied, grey where the picture ends`() {
        val into = Bitmap.createBitmap(100, 100, Bitmap.Config.ARGB_8888)
        PictureModel.draw(picture(200, 200), CropRegion(-100f, 0f, 400f), into)
        assertEquals(grey, into.getPixel(10, 25))
        assertEquals(Color.RED, into.getPixel(35, 25))
        assertEquals(Color.BLUE, into.getPixel(65, 25))
        assertEquals(grey, into.getPixel(50, 75))
        PictureModel.draw(picture(200, 200), CropRegion(0f, 0f, 200f), into, mirrored = true)
        assertEquals(Color.BLUE, into.getPixel(20, 50))
        assertEquals(Color.RED, into.getPixel(80, 50))
    }

    @Test
    fun `a big picture is halved until it is less than twice the size`() {
        val (square, whole) = Lens.square(picture(2000, 1600), CropRegion(200f, 0f, 1600f), 100)
        assertEquals(100, square.width)
        assertEquals(CropRegion(0f, 0f, 100f), whole)
        assertEquals(Color.RED, square.getPixel(45, 50))
        assertEquals(Color.BLUE, square.getPixel(55, 50))
    }

    @Test
    fun `resizing keeps places, colours and sharp edges`() {
        val half = Resampler.square(picture(200, 200), CropRegion(0f, 0f, 200f), 100, grey)
        assertEquals(Color.RED, half.getPixel(45, 50))
        assertEquals(Color.BLUE, half.getPixel(54, 50))
        val same = Resampler.square(picture(60, 60), CropRegion(0f, 0f, 60f), 60, grey)
        assertEquals(Color.RED, same.getPixel(29, 3))
        assertEquals(Color.BLUE, same.getPixel(30, 3))
        val beyond = Resampler.square(picture(60, 60), CropRegion(-60f, 0f, 120f), 60, grey)
        assertEquals(grey, beyond.getPixel(10, 10))
        assertEquals(Color.RED, beyond.getPixel(38, 10))
        assertEquals(Color.BLUE, beyond.getPixel(52, 10))
    }

    @Test
    fun `a plate becomes five views, the first of all of it`() {
        // A plate of 26 cm that is 260 pixels wide, in the middle.
        val views = PictureModel.plate(picture(600, 600), CropRegion(170f, 170f, 260f), 26f)
        assertEquals(5, views.size)
        assertEquals(grey, views[0].getPixel(5, 5))
        assertEquals(Color.RED, views[0].getPixel(100, 112))
        assertEquals(Color.BLUE, views[0].getPixel(124, 112))
        assertEquals(Color.RED, views[1].getPixel(150, 150))
        assertEquals(Color.BLUE, views[2].getPixel(74, 150))
        assertEquals(grey, views[4].getPixel(220, 220))
    }

    @Test
    fun `only the circle of the plate is kept`() {
        val square = picture(100, 100)
        PictureModel.keepCircle(square, 0.9f)
        assertEquals(grey, square.getPixel(3, 3))
        assertEquals(grey, square.getPixel(2, 50))
        assertEquals(Color.RED, square.getPixel(8, 50))
        assertEquals(Color.BLUE, square.getPixel(91, 50))
        assertEquals(grey, square.getPixel(97, 50))
    }
}
