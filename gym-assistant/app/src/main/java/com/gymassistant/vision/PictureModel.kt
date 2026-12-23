package com.gymassistant.vision

import android.content.Context
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Matrix
import android.graphics.Paint
import android.graphics.Path
import com.gymassistant.inference.ComputeTarget
import com.gymassistant.inference.TestFigure
import com.gymassistant.inference.VisionModel
import com.gymassistant.pose.CropRegion
import kotlin.math.sqrt

/** The image half of SigLIP2 base (Google, Apache 2.0): any picture to 768 numbers that say what is on it. */
class PictureModel private constructor(private val model: VisionModel) : AutoCloseable {
    private val output = model.output(null, LabelBank.SIZE)
    private val bitmap = Bitmap.createBitmap(INPUT, INPUT, Bitmap.Config.ARGB_8888)
    private val pixels = IntArray(INPUT * INPUT)
    private val values = FloatArray(INPUT * INPUT * 3)

    val target: ComputeTarget get() = model.target
    val lastMs: Float get() = model.lastMs

    /**
     * @param region the square to look at, in pixels of [picture]; what lies outside the picture is grey
     * @param mirrored whether to look at it left-right reversed
     */
    fun embed(picture: Bitmap, region: CropRegion, mirrored: Boolean = false): FloatArray {
        draw(picture, region, bitmap, mirrored)
        bitmap.getPixels(pixels, 0, INPUT, 0, 0, INPUT, INPUT)
        // Red, green and blue planes one after the other, -1 to 1.
        val plane = INPUT * INPUT
        for (i in 0 until plane) {
            val pixel = pixels[i]
            values[i] = (pixel shr 16 and 0xFF) / 127.5f - 1f
            values[i + plane] = (pixel shr 8 and 0xFF) / 127.5f - 1f
            values[i + 2 * plane] = (pixel and 0xFF) / 127.5f - 1f
        }
        model.run(values)
        return unit(model.read(output, FloatArray(LabelBank.SIZE)))
    }

    private fun unit(v: FloatArray): FloatArray {
        val length = sqrt(v.sumOf { it.toDouble() * it }).toFloat()
        if (length > 0f) for (i in v.indices) v[i] /= length
        return v
    }

    override fun close() = model.close()

    companion object {
        private const val INPUT = 224
        val WHOLE = CropRegion(0f, 0f, INPUT.toFloat())
        const val ASSET = "models/siglip2_base_224_fp16.tflite"

        /** The grey around the plates the calorie estimate was trained on. */
        private val OUTSIDE = Color.rgb(150, 148, 145)

        /** Copies [region] of [picture] into the square [into]. */
        fun draw(picture: Bitmap, region: CropRegion, into: Bitmap, mirrored: Boolean = false) {
            val matrix = Matrix().apply {
                postTranslate(-region.left, -region.top)
                postScale(into.width / region.size, into.width / region.size)
                if (mirrored) postScale(-1f, 1f, into.width / 2f, into.width / 2f)
            }
            Canvas(into).run {
                drawColor(OUTSIDE)
                drawBitmap(picture, matrix, Paint(Paint.FILTER_BITMAP_FLAG))
            }
        }

        /**
         * The five views of a plate that the calorie estimate needs, ready for [embed].
         *
         * @param guide the square around the plate, in pixels of [picture]
         */
        fun plate(picture: Bitmap, guide: CropRegion, plateCm: Float): List<Bitmap> {
            val scene = Resampler.square(picture, LensGeometry.scene(guide, plateCm), LensGeometry.SCENE_PIXELS, OUTSIDE)
            keepCircle(scene, LensGeometry.visible(plateCm))
            return LensGeometry.views(CropRegion(0f, 0f, LensGeometry.SCENE_PIXELS.toFloat())).map { Resampler.square(scene, it, INPUT, OUTSIDE) }
        }

        /** Paints over everything outside the circle in the middle that is [share] of the picture wide. */
        fun keepCircle(picture: Bitmap, share: Float) {
            val middle = picture.width / 2f
            val outside = Path().apply {
                addRect(0f, 0f, picture.width.toFloat(), picture.height.toFloat(), Path.Direction.CW)
                addCircle(middle, middle, middle * share, Path.Direction.CCW)
            }
            Canvas(picture).drawPath(outside, Paint(Paint.ANTI_ALIAS_FLAG).apply { color = OUTSIDE })
        }

        fun isIncluded(context: Context): Boolean = runCatching { VisionModel.open(context, ASSET).close() }.isSuccess

        /** Takes seconds the first time; never call it on the main thread. */
        fun load(context: Context): PictureModel = PictureModel(
            VisionModel.load(context, ASSET, probe = {
                val figure = TestFigure.render(INPUT)
                val pixels = IntArray(INPUT * INPUT).also { figure.getPixels(it, 0, INPUT, 0, 0, INPUT, INPUT) }
                FloatArray(pixels.size * 3) { i -> (pixels[i % pixels.size] shr (16 - 8 * (i / pixels.size)) and 0xFF) / 127.5f - 1f }
            }),
        )
    }
}
