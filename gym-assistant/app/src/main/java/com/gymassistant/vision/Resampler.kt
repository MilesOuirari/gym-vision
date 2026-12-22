package com.gymassistant.vision

import android.graphics.Bitmap
import com.gymassistant.pose.CropRegion
import kotlin.math.abs
import kotlin.math.ceil
import kotlin.math.floor
import kotlin.math.max
import kotlin.math.roundToInt

/**
 * Resizes a square of a picture the way the pictures the calorie estimate learned from were resized
 * (bicubic, averaging over all pixels when shrinking). Android's own scaling is quicker but softer,
 * which alone moves the estimate by several per cent.
 */
object Resampler {
    /** @param outside the colour of what lies beyond the edge of [picture] */
    fun square(picture: Bitmap, region: CropRegion, size: Int, outside: Int): Bitmap {
        val width = picture.width
        val height = picture.height
        val columns = weights(region.left, region.size, size)
        val rows = weights(region.top, region.size, size)
        val firstRow = rows.minOf { it.first }
        val lastRow = rows.maxOf { it.first + it.shares.size - 1 }

        // Across first: one line of the result's width for every line of the picture that is needed.
        val lines = FloatArray((lastRow - firstRow + 1) * size * 3)
        val line = IntArray(width)
        for (y in firstRow..lastRow) {
            val inside = y in 0 until height
            if (inside) picture.getPixels(line, 0, width, 0, y, width, 1)
            var at = (y - firstRow) * size * 3
            for (column in columns) {
                var red = 0f
                var green = 0f
                var blue = 0f
                for (i in column.shares.indices) {
                    val x = column.first + i
                    val pixel = if (inside && x in 0 until width) line[x] else outside
                    val share = column.shares[i]
                    red += share * (pixel shr 16 and 0xFF)
                    green += share * (pixel shr 8 and 0xFF)
                    blue += share * (pixel and 0xFF)
                }
                lines[at++] = red
                lines[at++] = green
                lines[at++] = blue
            }
        }

        val pixels = IntArray(size * size)
        for (y in 0 until size) {
            val row = rows[y]
            for (x in 0 until size) {
                var pixel = 0xFF
                for (channel in 0 until 3) {
                    var sum = 0f
                    var at = ((row.first - firstRow) * size + x) * 3 + channel
                    for (share in row.shares) {
                        sum += share * lines[at]
                        at += size * 3
                    }
                    pixel = pixel shl 8 or sum.roundToInt().coerceIn(0, 255)
                }
                pixels[y * size + x] = pixel
            }
        }
        return Bitmap.createBitmap(size, size, Bitmap.Config.ARGB_8888).apply { setPixels(pixels, 0, size, 0, 0, size, size) }
    }

    /** The pixels, from [first] on, that make up one pixel of the result, and how much each counts. */
    private class Mix(val first: Int, val shares: FloatArray)

    private fun weights(start: Float, length: Float, size: Int): List<Mix> {
        val scale = length / size
        val spread = max(1f, scale)
        return List(size) { i ->
            val middle = start + (i + 0.5f) * scale
            val first = floor(middle - 2 * spread).toInt()
            val last = ceil(middle + 2 * spread).toInt()
            val shares = FloatArray(last - first) { cubic((first + it + 0.5f - middle) / spread) }
            val sum = shares.sum()
            Mix(first, FloatArray(shares.size) { shares[it] / sum })
        }
    }

    private fun cubic(distance: Float): Float {
        val x = abs(distance)
        return when {
            x < 1f -> (1.5f * x - 2.5f) * x * x + 1f
            x < 2f -> ((-0.5f * x + 2.5f) * x - 4f) * x + 2f
            else -> 0f
        }
    }
}
