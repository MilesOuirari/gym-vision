package com.gymassistant.inference

import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Matrix
import android.graphics.Paint
import com.gymassistant.pose.CropRegion
import java.nio.ByteBuffer

/** Turns a camera frame into the model's input: upright, cropped to the body, resized, RGB. */
class FramePreprocessor {
    private var bitmap: Bitmap? = null
    private var canvas: Canvas? = null
    private var pixels = IntArray(0)
    private var bytes = ByteArray(0)
    private val matrix = Matrix()
    private val paint = Paint(Paint.FILTER_BITMAP_FLAG)

    /**
     * @param frame the camera frame as delivered by the sensor
     * @param frameWidth the valid width of [frame] (the bitmap may carry padding columns)
     * @param rotationDegrees clockwise rotation that makes [frame] upright
     * @param crop the square to cut out, in pixels of the upright image
     */
    fun fill(
        frame: Bitmap,
        frameWidth: Int,
        frameHeight: Int,
        rotationDegrees: Int,
        crop: CropRegion,
        input: ByteBuffer,
        inputSize: Int,
    ) {
        val target = targetBitmap(inputSize)
        val canvas = canvas!!

        matrix.reset()
        matrix.postRotate(rotationDegrees.toFloat())
        when (rotationDegrees) {
            90 -> matrix.postTranslate(frameHeight.toFloat(), 0f)
            180 -> matrix.postTranslate(frameWidth.toFloat(), frameHeight.toFloat())
            270 -> matrix.postTranslate(0f, frameWidth.toFloat())
        }
        matrix.postTranslate(-crop.left, -crop.top)
        val scale = inputSize / crop.size
        matrix.postScale(scale, scale)

        canvas.drawColor(Color.BLACK)
        canvas.save()
        canvas.concat(matrix)
        canvas.clipRect(0, 0, frameWidth, frameHeight)
        canvas.drawBitmap(frame, 0f, 0f, paint)
        canvas.restore()

        writeRgb(target, input)
    }

    /** Copies an already model-sized bitmap into [input]. */
    fun fill(source: Bitmap, input: ByteBuffer) {
        require(source.width == source.height) { "Model input must be square" }
        ensureBuffers(source.width)
        writeRgb(source, input)
    }

    private fun targetBitmap(size: Int): Bitmap {
        bitmap?.let { if (it.width == size) return it }
        val created = Bitmap.createBitmap(size, size, Bitmap.Config.ARGB_8888)
        bitmap = created
        canvas = Canvas(created)
        ensureBuffers(size)
        return created
    }

    private fun ensureBuffers(size: Int) {
        if (pixels.size != size * size) {
            pixels = IntArray(size * size)
            bytes = ByteArray(size * size * 3)
        }
    }

    private fun writeRgb(source: Bitmap, input: ByteBuffer) {
        val size = source.width
        source.getPixels(pixels, 0, size, 0, 0, size, size)
        var out = 0
        for (pixel in pixels) {
            bytes[out++] = (pixel shr 16).toByte()
            bytes[out++] = (pixel shr 8).toByte()
            bytes[out++] = pixel.toByte()
        }
        input.rewind()
        input.put(bytes)
    }

    companion object {
        /** Width and height of a frame once rotated upright. */
        fun uprightSize(width: Int, height: Int, rotationDegrees: Int): Pair<Int, Int> =
            if (rotationDegrees % 180 == 0) width to height else height to width
    }
}
