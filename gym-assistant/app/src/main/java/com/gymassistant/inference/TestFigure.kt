package com.gymassistant.inference

import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.Path
import android.graphics.RectF
import com.gymassistant.pose.Joint

/**
 * A mannequin drawn in code, used as the known input of the compute self-test.
 *
 * MoveNet finds its joints reliably, and because the figure is drawn from [JOINTS] the correct
 * answer is known exactly, so each processor's output can be checked rather than just timed.
 * It also means no photograph of a person ships with the app.
 */
object TestFigure {
    /** Where each drawn joint is, as a fraction of the image width and height. */
    val JOINTS: Map<Joint, Pair<Float, Float>> = mapOf(
        Joint.LEFT_SHOULDER to (0.60f to 0.30f),
        Joint.RIGHT_SHOULDER to (0.40f to 0.30f),
        Joint.LEFT_ELBOW to (0.70f to 0.36f),
        Joint.RIGHT_ELBOW to (0.30f to 0.36f),
        Joint.LEFT_WRIST to (0.71f to 0.22f),
        Joint.RIGHT_WRIST to (0.29f to 0.22f),
        Joint.LEFT_HIP to (0.56f to 0.54f),
        Joint.RIGHT_HIP to (0.44f to 0.54f),
        Joint.LEFT_KNEE to (0.57f to 0.72f),
        Joint.RIGHT_KNEE to (0.43f to 0.72f),
        Joint.LEFT_ANKLE to (0.57f to 0.90f),
        Joint.RIGHT_ANKLE to (0.43f to 0.90f),
    )

    private val BACKGROUND = Color.rgb(38, 42, 50)
    private val SKIN = Color.rgb(224, 172, 140)
    private val SHIRT = Color.rgb(60, 130, 200)
    private val SHORTS = Color.rgb(40, 40, 60)
    private val SHOE = Color.rgb(230, 230, 230)
    private val HAIR = Color.rgb(60, 40, 30)

    fun render(size: Int): Bitmap {
        val bitmap = Bitmap.createBitmap(size, size, Bitmap.Config.ARGB_8888)
        val canvas = Canvas(bitmap)
        val s = size.toFloat()
        val fill = Paint(Paint.ANTI_ALIAS_FLAG).apply { style = Paint.Style.FILL }
        val stroke = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            style = Paint.Style.STROKE
            strokeCap = Paint.Cap.ROUND
        }

        fun limb(from: Joint, to: Joint, width: Float, color: Int) {
            val a = JOINTS.getValue(from)
            val b = JOINTS.getValue(to)
            stroke.color = color
            stroke.strokeWidth = width * s
            canvas.drawLine(a.first * s, a.second * s, b.first * s, b.second * s, stroke)
        }

        fun oval(left: Float, top: Float, right: Float, bottom: Float, color: Int) {
            fill.color = color
            canvas.drawOval(RectF(left * s, top * s, right * s, bottom * s), fill)
        }

        canvas.drawColor(BACKGROUND)

        limb(Joint.LEFT_HIP, Joint.LEFT_KNEE, 0.075f, SKIN)
        limb(Joint.LEFT_KNEE, Joint.LEFT_ANKLE, 0.06f, SKIN)
        limb(Joint.RIGHT_HIP, Joint.RIGHT_KNEE, 0.075f, SKIN)
        limb(Joint.RIGHT_KNEE, Joint.RIGHT_ANKLE, 0.06f, SKIN)
        oval(0.54f, 0.89f, 0.62f, 0.93f, SHOE)
        oval(0.38f, 0.89f, 0.46f, 0.93f, SHOE)

        fill.color = SHORTS
        val shorts = Path().apply {
            moveTo(0.40f * s, 0.50f * s)
            lineTo(0.60f * s, 0.50f * s)
            lineTo(0.615f * s, 0.62f * s)
            lineTo(0.505f * s, 0.62f * s)
            lineTo(0.50f * s, 0.57f * s)
            lineTo(0.495f * s, 0.62f * s)
            lineTo(0.385f * s, 0.62f * s)
            close()
        }
        canvas.drawPath(shorts, fill)

        fill.color = SHIRT
        canvas.drawRoundRect(RectF(0.39f * s, 0.27f * s, 0.61f * s, 0.53f * s), 0.04f * s, 0.04f * s, fill)

        limb(Joint.LEFT_SHOULDER, Joint.LEFT_ELBOW, 0.055f, SHIRT)
        limb(Joint.LEFT_ELBOW, Joint.LEFT_WRIST, 0.045f, SKIN)
        limb(Joint.RIGHT_SHOULDER, Joint.RIGHT_ELBOW, 0.055f, SHIRT)
        limb(Joint.RIGHT_ELBOW, Joint.RIGHT_WRIST, 0.045f, SKIN)

        fill.color = SKIN
        canvas.drawRect(0.48f * s, 0.23f * s, 0.52f * s, 0.28f * s, fill)
        oval(0.445f, 0.12f, 0.555f, 0.25f, SKIN)
        fill.color = HAIR
        canvas.drawArc(RectF(0.44f * s, 0.11f * s, 0.56f * s, 0.22f * s), 180f, 180f, true, fill)
        oval(0.475f, 0.175f, 0.487f, 0.187f, Color.rgb(30, 30, 30))
        oval(0.513f, 0.175f, 0.525f, 0.187f, Color.rgb(30, 30, 30))
        stroke.color = Color.rgb(150, 80, 80)
        stroke.strokeWidth = (0.006f * s).coerceAtLeast(1f)
        canvas.drawLine(0.485f * s, 0.215f * s, 0.515f * s, 0.215f * s, stroke)

        return bitmap
    }
}
