package com.gymassistant.ui

import android.content.Context
import android.graphics.Canvas
import android.graphics.Paint
import android.graphics.RectF
import android.util.AttributeSet
import android.view.View
import androidx.core.content.ContextCompat
import com.gymassistant.R
import com.gymassistant.soc.CpuCore
import java.util.Locale

/**
 * One bar per CPU core showing how fast it is clocked right now, relative to its own maximum.
 * Moving the model from the CPU to the GPU or NPU shows up here as the bars dropping.
 */
class CoreStripView @JvmOverloads constructor(
    context: Context,
    attrs: AttributeSet? = null,
) : View(context, attrs) {

    private var cores: List<CpuCore> = emptyList()
    private var currentKhz: LongArray = LongArray(0)

    private val density = resources.displayMetrics.density
    private val trackPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        color = ContextCompat.getColor(context, R.color.surface_high)
    }
    private val barPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        color = ContextCompat.getColor(context, R.color.info)
    }
    private val textPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        color = ContextCompat.getColor(context, R.color.text_secondary)
        textSize = 11f * density
        textAlign = Paint.Align.CENTER
    }
    private val rect = RectF()

    fun update(cores: List<CpuCore>, currentKhz: LongArray) {
        this.cores = cores
        this.currentKhz = currentKhz
        invalidate()
    }

    override fun onDraw(canvas: Canvas) {
        super.onDraw(canvas)
        if (cores.isEmpty()) return
        val readable = currentKhz.any { it > 0 }
        if (!readable) {
            canvas.drawText(
                "This device does not let apps read core frequencies",
                width / 2f, height / 2f, textPaint,
            )
            return
        }

        val labelHeight = 2 * textPaint.textSize + 6f * density
        val barBottom = height - labelHeight
        val gap = 6f * density
        val slot = (width + gap) / cores.size
        val radius = 4f * density

        cores.forEachIndexed { position, core ->
            val left = position * slot
            val right = left + slot - gap
            rect.set(left, 0f, right, barBottom)
            canvas.drawRoundRect(rect, radius, radius, trackPaint)

            val khz = currentKhz.getOrElse(position) { -1L }
            if (khz > 0 && core.maxKhz > 0) {
                val level = (khz.toFloat() / core.maxKhz).coerceIn(0.03f, 1f)
                rect.set(left, barBottom * (1f - level), right, barBottom)
                canvas.drawRoundRect(rect, radius, radius, barPaint)
            }
            val centre = (left + right) / 2f
            canvas.drawText("${core.index}", centre, barBottom + textPaint.textSize + 2f * density, textPaint)
            val reading = if (khz > 0) String.format(Locale.US, "%.1f", khz / 1_000_000.0) else "off"
            canvas.drawText(reading, centre, height - 2f * density, textPaint)
        }
    }
}
