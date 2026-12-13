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
import com.gymassistant.exercise.Stage
import com.gymassistant.pose.Joint
import com.gymassistant.pose.Pose
import kotlin.math.min
import kotlin.math.roundToInt

/** Draws the skeleton over the camera preview, with the joints at fault in red. */
class OverlayView @JvmOverloads constructor(
    context: Context,
    attrs: AttributeSet? = null,
) : View(context, attrs) {

    private var pose: Pose? = null
    private var feedback: Feedback? = null
    private var mirrored = false

    private val density = resources.displayMetrics.density
    private val goodColor = ContextCompat.getColor(context, R.color.good)
    private val faultColor = ContextCompat.getColor(context, R.color.fault)
    private val neutralColor = ContextCompat.getColor(context, R.color.skeleton)
    private val infoColor = ContextCompat.getColor(context, R.color.info)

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
        for (joint in BODY_JOINTS) {
            if (!pose.isVisible(joint)) continue
            val x = viewX(pose[joint].x)
            val y = viewY(pose[joint].y)
            jointPaint.color = if (joint in faultJoints) faultColor else baseColor
            canvas.drawCircle(x, y, 6f * density, jointPaint)
            canvas.drawCircle(x, y, 6f * density, jointRimPaint)
        }

        val angle = feedback.angle
        val angleJoint = feedback.angleJoint
        if (angle != null && angleJoint != null && pose.isVisible(angleJoint)) {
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
