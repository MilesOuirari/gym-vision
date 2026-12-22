package com.gymassistant.ui

import android.content.Context
import android.graphics.Canvas
import android.graphics.Paint
import android.graphics.RectF
import android.util.AttributeSet
import android.view.View
import androidx.core.content.ContextCompat
import com.gymassistant.R
import com.gymassistant.exercise.Feedback
import com.gymassistant.exercise.Grade
import com.gymassistant.exercise.Pick
import com.gymassistant.exercise.Reading
import com.gymassistant.exercise.Stage
import com.gymassistant.pose.Joint
import com.gymassistant.pose.Pose
import kotlin.math.min
import kotlin.math.roundToInt

/**
 * Draws over the camera preview: the skeleton with the joints at fault in red, a numbered marker
 * on each joint that is being measured, and the list of those measurements as they change.
 */
class OverlayView @JvmOverloads constructor(
    context: Context,
    attrs: AttributeSet? = null,
) : View(context, attrs) {

    private var pose: Pose? = null
    private var feedback: Feedback? = null
    private var mirrored = false

    /** The names of the four phases of a repetition, in order; empty for an exercise without them. */
    var phaseNames: List<String> = emptyList()

    private val density = resources.displayMetrics.density
    private val goodColor = ContextCompat.getColor(context, R.color.good)
    private val faultColor = ContextCompat.getColor(context, R.color.fault)
    private val neutralColor = ContextCompat.getColor(context, R.color.skeleton)
    private val infoColor = ContextCompat.getColor(context, R.color.info)
    private val warnColor = ContextCompat.getColor(context, R.color.warn)
    private val backColor = 0xFFFFC857.toInt()
    private val quietColor = ContextCompat.getColor(context, R.color.text_secondary)

    private val bonePaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        style = Paint.Style.STROKE
        strokeCap = Paint.Cap.ROUND
        strokeWidth = 5f * density
    }
    private val jointPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply { style = Paint.Style.FILL }
    private val jointRimPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        style = Paint.Style.STROKE
        strokeWidth = 2f * density
        color = 0xCC000000.toInt()
    }
    private val labelPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        textSize = 16f * density
        isFakeBoldText = true
        color = 0xFFFFFFFF.toInt()
    }
    private val labelBackPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = 0xCC000000.toInt() }
    private val gaugeTrackPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = 0x99000000.toInt() }
    private val gaugeFillPaint = Paint(Paint.ANTI_ALIAS_FLAG)
    private val gaugeMarkPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        color = 0xFFFFFFFF.toInt()
        strokeWidth = 2f * density
    }
    private val markerPaint = Paint(Paint.ANTI_ALIAS_FLAG)
    private val markerTextPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        textAlign = Paint.Align.CENTER
        textSize = 12f * density
        isFakeBoldText = true
        color = 0xFF0B0F14.toInt()
    }
    private val listBackPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = 0xB80B0F14.toInt() }
    private val listTextPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        textSize = 13f * density
        color = 0xFFF2F5F8.toInt()
    }
    private val listValuePaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        textSize = 14f * density
        isFakeBoldText = true
        textAlign = Paint.Align.RIGHT
        fontFeatureSettings = "tnum"
    }
    private val phasePaint = Paint(Paint.ANTI_ALIAS_FLAG).apply { textSize = 12f * density }
    private val phaseBackPaint = Paint(Paint.ANTI_ALIAS_FLAG)
    private val rect = RectF()

    /**
     * @param mirrored true for the front camera, whose preview is shown as a mirror image
     */
    fun update(pose: Pose?, feedback: Feedback?, mirrored: Boolean) {
        this.pose = pose
        this.feedback = feedback
        this.mirrored = mirrored
        invalidate()
    }

    override fun onDraw(canvas: Canvas) {
        super.onDraw(canvas)
        val pose = pose ?: return
        val feedback = feedback ?: return
        if (feedback.stage == Stage.NO_PERSON) return

        // The preview shows the whole camera image, centred; map image pixels the same way.
        val scale = min(width / pose.imageWidth.toFloat(), height / pose.imageHeight.toFloat())
        val offsetX = (width - pose.imageWidth * scale) / 2f
        val offsetY = (height - pose.imageHeight * scale) / 2f
        fun viewX(x: Float): Float {
            val mapped = offsetX + x * scale
            return if (mirrored) width - mapped else mapped
        }
        fun viewY(y: Float): Float = offsetY + y * scale

        val faultJoints = feedback.faultJoints
        val baseColor = if (feedback.formOk == true) goodColor else neutralColor

        for ((from, to) in Pose.BONES) {
            if (!pose.isVisible(from) || !pose.isVisible(to)) continue
            bonePaint.color = if (from in faultJoints && to in faultJoints) faultColor else baseColor
            canvas.drawLine(viewX(pose[from].x), viewY(pose[from].y), viewX(pose[to].x), viewY(pose[to].y), bonePaint)
        }
        pose.back?.let { back ->
            val rounded = feedback.readings.any { it.check.id.endsWith("_back") && it.zone == Grade.FIX }
            val color = if (rounded) faultColor else backColor
            bonePaint.color = color
            for ((a, b) in back.points.zipWithNext()) canvas.drawLine(viewX(a.x), viewY(a.y), viewX(b.x), viewY(b.y), bonePaint)
            jointPaint.color = color
            for (point in back.points) {
                canvas.drawCircle(viewX(point.x), viewY(point.y), 4.5f * density, jointPaint)
                canvas.drawCircle(viewX(point.x), viewY(point.y), 4.5f * density, jointRimPaint)
            }
        }
        for (joint in BODY_JOINTS) {
            if (!pose.isVisible(joint)) continue
            val x = viewX(pose[joint].x)
            val y = viewY(pose[joint].y)
            jointPaint.color = if (joint in faultJoints) faultColor else baseColor
            canvas.drawCircle(x, y, 6f * density, jointPaint)
            canvas.drawCircle(x, y, 6f * density, jointRimPaint)
        }

        val readings = feedback.readings
        val angle = feedback.angle
        val angleJoint = feedback.angleJoint
        if (readings.isNotEmpty()) {
            drawLiveList(canvas, feedback)
            // The markers go on last, so the list never hides the joint it refers to.
            for ((index, reading) in readings.withIndex()) {
                val joint = reading.joint ?: continue
                if (!pose.isVisible(joint)) continue
                drawMarker(canvas, index + 1, viewX(pose[joint].x), viewY(pose[joint].y), liveColor(reading))
            }
        } else if (angle != null && angleJoint != null && pose.isVisible(angleJoint)) {
            drawLabel(canvas, "${angle.roundToInt()}°", viewX(pose[angleJoint].x), viewY(pose[angleJoint].y))
        }

        if (!feedback.exercise.isHold && (feedback.stage == Stage.READY || feedback.stage == Stage.MOVING)) {
            drawRangeGauge(canvas, feedback.progress)
        }
    }

    private fun drawLabel(canvas: Canvas, text: String, jointX: Float, jointY: Float) {
        val pad = 6f * density
        val textWidth = labelPaint.measureText(text)
        val boxWidth = textWidth + 2 * pad
        val boxHeight = labelPaint.textSize + pad
        // Beside the joint, on whichever side has room.
        var left = jointX + 14f * density
        if (left + boxWidth > width) left = jointX - 14f * density - boxWidth
        val top = (jointY - boxHeight / 2f).coerceIn(0f, (height - boxHeight).coerceAtLeast(0f))
        rect.set(left, top, left + boxWidth, top + boxHeight)
        canvas.drawRoundRect(rect, 8f * density, 8f * density, labelBackPaint)
        canvas.drawText(text, left + pad, top + boxHeight - pad, labelPaint)
    }

    /**
     * How far the movement went is only known at its furthest point, so until such a reading
     * reaches its target it is shown as "not there yet" rather than as a fault. Posture
     * readings are judged as they stand.
     */
    private fun liveColor(reading: Reading): Int = when (reading.zone) {
        Grade.ON_TARGET -> goodColor
        else -> when (reading.check.pick) {
            Pick.HIGHEST, Pick.LOWEST -> infoColor
            else -> if (reading.zone == Grade.BORDERLINE) warnColor else faultColor
        }
    }

    private fun drawMarker(canvas: Canvas, number: Int, x: Float, y: Float, color: Int) {
        val radius = 10f * density
        markerPaint.color = color
        canvas.drawCircle(x, y, radius, markerPaint)
        canvas.drawCircle(x, y, radius, jointRimPaint)
        canvas.drawText(number.toString(), x, y + markerTextPaint.textSize * 0.36f, markerTextPaint)
    }

    /** The phase of the repetition and the numbered measurements, in the bottom left corner. */
    private fun drawLiveList(canvas: Canvas, feedback: Feedback) {
        val readings = feedback.readings
        val pad = 8f * density
        val rowHeight = 23f * density
        val dot = 8f * density
        val labelLeft = pad + 2 * dot + 6f * density
        val valueGap = 12f * density

        val phase = feedback.phase
        val showPhases = phase != null && phaseNames.size == 4
        val phaseGap = 8f * density
        val phaseWidth = if (showPhases) {
            phaseNames.sumOf { phasePaint.measureText(it).toDouble() }.toFloat() + phaseGap * 2 * phaseNames.size
        } else {
            0f
        }
        val phaseHeight = if (showPhases) 24f * density else 0f

        val rowsWidth = readings.maxOf { listTextPaint.measureText(it.check.label) + listValuePaint.measureText(it.text) } +
            labelLeft + valueGap + pad
        val boxWidth = maxOf(rowsWidth, phaseWidth + 2 * pad).coerceAtMost(width - 2 * pad)
        val boxHeight = phaseHeight + readings.size * rowHeight + 2 * pad
        val left = 10f * density
        // Clear of the guidance line at the bottom of the picture.
        val top = (height - 66f * density - boxHeight).coerceAtLeast(0f)

        rect.set(left, top, left + boxWidth, top + boxHeight)
        canvas.drawRoundRect(rect, 12f * density, 12f * density, listBackPaint)

        var y = top + pad
        if (showPhases) {
            var x = left + pad
            for ((index, name) in phaseNames.withIndex()) {
                val textWidth = phasePaint.measureText(name)
                val current = index == phase!!.ordinal
                if (current) {
                    phaseBackPaint.color = infoColor
                    rect.set(x, y, x + textWidth + 2 * phaseGap, y + 19f * density)
                    canvas.drawRoundRect(rect, 10f * density, 10f * density, phaseBackPaint)
                }
                phasePaint.color = if (current) 0xFF001E2E.toInt() else quietColor
                phasePaint.isFakeBoldText = current
                canvas.drawText(name, x + phaseGap, y + 14f * density, phasePaint)
                x += textWidth + 2 * phaseGap
            }
            y += phaseHeight
        }
        for ((index, reading) in readings.withIndex()) {
            val color = liveColor(reading)
            val centerY = y + rowHeight / 2f
            markerPaint.color = color
            canvas.drawCircle(left + pad + dot, centerY, dot, markerPaint)
            markerTextPaint.textSize = 11f * density
            canvas.drawText((index + 1).toString(), left + pad + dot, centerY + 4f * density, markerTextPaint)
            markerTextPaint.textSize = 12f * density
            canvas.drawText(reading.check.label, left + labelLeft, centerY + 4.5f * density, listTextPaint)
            listValuePaint.color = color
            canvas.drawText(reading.text, left + boxWidth - pad, centerY + 5f * density, listValuePaint)
            y += rowHeight
        }
    }

    /** A vertical bar at the edge that fills as the movement approaches full range. */
    private fun drawRangeGauge(canvas: Canvas, progress: Float) {
        val barWidth = 10f * density
        val right = width - 14f * density
        val top = height * 0.30f
        val bottom = height * 0.78f
        val radius = barWidth / 2f
        rect.set(right - barWidth, top, right, bottom)
        canvas.drawRoundRect(rect, radius, radius, gaugeTrackPaint)

        val filled = progress.coerceIn(0f, 1f)
        if (filled > 0.01f) {
            gaugeFillPaint.color = if (filled >= 1f) goodColor else infoColor
            rect.set(right - barWidth, bottom - (bottom - top) * filled, right, bottom)
            canvas.drawRoundRect(rect, radius, radius, gaugeFillPaint)
        }
        // The mark the bar has to reach for the rep to count as full range.
        canvas.drawLine(right - barWidth - 5f * density, top, right + 5f * density, top, gaugeMarkPaint)
    }

    private companion object {
        /** The face keypoints are left out: they add clutter and no exercise uses them. */
        val BODY_JOINTS = Joint.entries.filter { it.ordinal >= Joint.LEFT_SHOULDER.ordinal }
    }
}
