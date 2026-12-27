package com.gymassistant.ui

import android.animation.ValueAnimator
import android.content.Context
import android.graphics.Canvas
import android.graphics.DashPathEffect
import android.graphics.Paint
import android.graphics.Path
import android.graphics.RectF
import android.graphics.Typeface
import android.text.Layout
import android.text.StaticLayout
import android.text.TextPaint
import android.util.AttributeSet
import android.view.View
import android.view.animation.PathInterpolator
import androidx.core.content.ContextCompat
import androidx.core.content.res.ResourcesCompat
import com.gymassistant.R
import com.gymassistant.exercise.Grade
import com.gymassistant.exercise.RepResult
import kotlin.math.ceil
import kotlin.math.max
import kotlin.math.min

/** What the views of the camera coach share: the typeface of its numbers, its colours and its easing. */
internal object CoachStyle {
    val EASE = PathInterpolator(0.22f, 1f, 0.36f, 1f)

    fun numerals(context: Context, bold: Boolean = false): Typeface =
        ResourcesCompat.getFont(context, if (bold) R.font.barlow_700 else R.font.barlow_600) ?: Typeface.DEFAULT_BOLD

    fun color(context: Context, id: Int) = ContextCompat.getColor(context, id)

    fun gradeColor(context: Context, grade: Grade?) = color(
        context,
        when (grade) {
            Grade.ON_TARGET -> R.color.good
            Grade.BORDERLINE -> R.color.warn
            Grade.FIX -> R.color.fault
            null -> R.color.text_primary
        },
    )

    fun gradeOf(rep: RepResult): Grade = when {
        !rep.correct -> Grade.FIX
        rep.score < CLEAN_FROM -> Grade.BORDERLINE
        else -> Grade.ON_TARGET
    }

    private const val CLEAN_FROM = 90
}

/** A grade as a shape, so that it never depends on telling colours apart: ring, triangle, diamond. */
internal class GradeMark(private val density: Float) {
    private val paint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        strokeCap = Paint.Cap.ROUND
        strokeJoin = Paint.Join.ROUND
    }
    private val path = Path()

    fun draw(canvas: Canvas, grade: Grade, cx: Float, cy: Float, size: Float, color: Int, tick: Boolean = true) {
        val r = size / 2f
        paint.color = color
        path.rewind()
        when (grade) {
            Grade.ON_TARGET -> {
                paint.style = Paint.Style.STROKE
                paint.strokeWidth = max(size * 0.115f, 1.4f * density)
                canvas.drawCircle(cx, cy, r - paint.strokeWidth / 2f, paint)
                if (tick) {
                    path.moveTo(cx - r * 0.38f, cy + r * 0.04f)
                    path.lineTo(cx - r * 0.1f, cy + r * 0.32f)
                    path.lineTo(cx + r * 0.4f, cy - r * 0.26f)
                    canvas.drawPath(path, paint)
                }
            }
            Grade.BORDERLINE -> {
                paint.style = Paint.Style.FILL
                path.moveTo(cx, cy - r * 0.86f)
                path.lineTo(cx + r, cy + r * 0.8f)
                path.lineTo(cx - r, cy + r * 0.8f)
                path.close()
                canvas.drawPath(path, paint)
            }
            Grade.FIX -> {
                paint.style = Paint.Style.FILL
                path.moveTo(cx, cy - r)
                path.lineTo(cx + r, cy)
                path.lineTo(cx, cy + r)
                path.lineTo(cx - r, cy)
                path.close()
                canvas.drawPath(path, paint)
            }
        }
    }
}

class GradeMarkView @JvmOverloads constructor(context: Context, attrs: AttributeSet? = null) : View(context, attrs) {
    private val mark = GradeMark(resources.displayMetrics.density)

    var grade: Grade? = null
        set(value) {
            field = value
            visibility = if (value == null) GONE else VISIBLE
            invalidate()
        }

    override fun onDraw(canvas: Canvas) {
        val grade = grade ?: return
        mark.draw(canvas, grade, width / 2f, height / 2f, min(width, height).toFloat(), CoachStyle.gradeColor(context, grade))
    }
}

/**
 * The one number of the screen, as tall as its room allows: it is read from three metres away.
 * A new number drops into place.
 */
class CountView @JvmOverloads constructor(context: Context, attrs: AttributeSet? = null) : View(context, attrs) {
    private val density = resources.displayMetrics.density
    private val paint = TextPaint(Paint.ANTI_ALIAS_FLAG).apply {
        typeface = CoachStyle.numerals(context)
        color = CoachStyle.color(context, R.color.text_primary)
        letterSpacing = -0.02f
        fontFeatureSettings = "tnum"
    }
    private var settle = 1f
    private var animator: ValueAnimator? = null

    var value: Int = 0
        set(value) {
            if (field == value) return
            val wider = value.toString().length != field.toString().length
            field = value
            contentDescription = value.toString()
            if (wider) requestLayout()
            animator?.cancel()
            animator = ValueAnimator.ofFloat(0f, 1f).apply {
                duration = 260
                interpolator = CoachStyle.EASE
                addUpdateListener { settle = it.animatedValue as Float; invalidate() }
                start()
            }
        }

    override fun onMeasure(widthMeasureSpec: Int, heightMeasureSpec: Int) {
        val height = MeasureSpec.getSize(heightMeasureSpec)
        val digits = value.toString()
        val most = (when (digits.length) { 1, 2 -> 232f; else -> 150f }) * density
        paint.textSize = min(height / DIGIT_HEIGHT, most)
        // Two figures must leave room for the cue beside them.
        val room = MeasureSpec.getSize(widthMeasureSpec) * MOST_OF_WIDTH
        val wide = paint.measureText(digits)
        if (wide > room) paint.textSize *= room / wide
        setMeasuredDimension(ceil(paint.measureText(digits)).toInt(), height)
    }

    override fun onDraw(canvas: Canvas) {
        paint.alpha = (255 * (0.35f + 0.65f * settle)).toInt()
        canvas.drawText(value.toString(), -paint.textSize * 0.03f, height - paint.textSize * 0.014f - (1f - settle) * 14f * density, paint)
    }

    private companion object {
        /** The height of a figure, with the little it reaches below the line, as a share of the type size. */
        const val DIGIT_HEIGHT = 0.74f
        const val MOST_OF_WIDTH = 0.52f
    }
}

/** A word or two, set as large as fits in the space given, never breaking a word. */
class FitTextView @JvmOverloads constructor(context: Context, attrs: AttributeSet? = null) : View(context, attrs) {
    private val density = resources.displayMetrics.density
    private val latin = CoachStyle.numerals(context, bold = true)
    private val arabic by lazy { ResourcesCompat.getFont(context, R.font.readex_600) ?: Typeface.DEFAULT_BOLD }
    private val paint = TextPaint(Paint.ANTI_ALIAS_FLAG)
    private var layout: StaticLayout? = null

    var text: String = ""
        set(value) {
            if (field == value) return
            field = value
            contentDescription = value
            requestLayout()
            invalidate()
        }

    var color: Int
        get() = paint.color
        set(value) {
            paint.color = value
            invalidate()
        }

    /** Pixels to leave free under it for the line that follows. */
    var roomBelow = 0
        set(value) {
            if (field == value) return
            field = value
            requestLayout()
        }

    override fun onMeasure(widthMeasureSpec: Int, heightMeasureSpec: Int) {
        val width = MeasureSpec.getSize(widthMeasureSpec)
        val height = if (MeasureSpec.getMode(heightMeasureSpec) == MeasureSpec.UNSPECIFIED) Int.MAX_VALUE else max(MeasureSpec.getSize(heightMeasureSpec) - roomBelow, 0)
        val words = text.split(' ')
        // The narrow face has no Arabic, and Arabic needs its full height between the lines.
        val inArabic = text.any { it in '\u0600'..'\u06FF' }
        paint.typeface = if (inArabic) arabic else latin
        var size = if (inArabic) LARGEST * 0.8f else LARGEST
        var made: StaticLayout
        do {
            paint.textSize = size * density
            made = StaticLayout.Builder.obtain(text, 0, text.length, paint, max(width, 1))
                .setAlignment(Layout.Alignment.ALIGN_OPPOSITE)
                .setIncludePad(false)
                .setLineSpacing(0f, if (inArabic) 1f else 0.92f)
                .build()
            val fits = words.all { paint.measureText(it) <= width } && made.lineCount <= MOST_LINES && made.height <= height
            size -= 2f
        } while (!fits && size >= SMALLEST)
        layout = made
        setMeasuredDimension(width, min(made.height, height))
    }

    override fun onDraw(canvas: Canvas) {
        layout?.draw(canvas)
    }

    private companion object {
        const val LARGEST = 58f
        const val SMALLEST = 22f
        const val MOST_LINES = 3
    }
}

/**
 * The set as a row of bars, one per rep: height is the score, the shape on top is the grade, a ring
 * marks the best. An exercise that is held is a line instead, with a mark every ten seconds.
 */
class RepStripView @JvmOverloads constructor(context: Context, attrs: AttributeSet? = null) : View(context, attrs) {
    private val density = resources.displayMetrics.density
    private val fill = Paint(Paint.ANTI_ALIAS_FLAG)
    private val outline = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        style = Paint.Style.STROKE
        strokeWidth = 1.4f * density
        color = CoachStyle.color(context, R.color.outline)
    }
    private val mark = GradeMark(density)
    private val path = Path()
    private val rect = RectF()
    private var reps: List<RepResult> = emptyList()
    private var held: Long? = null
    private var bestHeld = 0L
    /** With the spotter the bars are speeds, and this is the one at which nothing is left. */
    private var limit: Float? = null
    private val bed = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        style = Paint.Style.STROKE
        color = CoachStyle.color(context, R.color.stage_0)
    }
    private val dotted = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        style = Paint.Style.STROKE
        strokeCap = Paint.Cap.ROUND
        strokeWidth = 3f * density
        color = CoachStyle.color(context, R.color.info)
        pathEffect = DashPathEffect(floatArrayOf(0.1f, 8f * density), 0f)
    }
    private var rise = 1f
    private var animator: ValueAnimator? = null

    /** @param limit the speed, in m/s, of a last possible rep */
    fun setSpeeds(reps: List<RepResult>, limit: Float) {
        setReps(reps)
        this.limit = limit
    }

    fun setReps(reps: List<RepResult>) {
        limit = null
        val added = reps.size == this.reps.size + 1
        this.reps = reps.toList()
        held = null
        contentDescription = if (reps.isEmpty()) {
            context.getString(R.string.rep_strip_empty)
        } else {
            reps.joinToString { context.getString(R.string.rep_strip_rep, it.number, it.score) }
        }
        animator?.cancel()
        rise = 1f
        if (added && isAttachedToWindow) {
            animator = ValueAnimator.ofFloat(0f, 1f).apply {
                duration = 380
                interpolator = CoachStyle.EASE
                addUpdateListener { rise = it.animatedValue as Float; invalidate() }
                start()
            }
        }
        invalidate()
    }

    fun setHold(heldMs: Long, bestMs: Long) {
        held = heldMs
        bestHeld = bestMs
        contentDescription = null
        invalidate()
    }

    override fun onDraw(canvas: Canvas) {
        val held = held
        // The set grows in reading direction.
        if (layoutDirection == LAYOUT_DIRECTION_RTL) canvas.scale(-1f, 1f, width / 2f, 0f)
        if (held != null) drawHold(canvas, held) else drawReps(canvas)
    }

    private fun drawReps(canvas: Canvas) {
        val shown = reps.takeLast(MOST_BARS)
        val slots = max(shown.size, LEAST_SLOTS)
        val gap = 6f * density
        val wide = (width - gap * (slots - 1)) / slots
        val capSize = min(11f * density, wide)
        val room = height - capSize - 5f * density
        val limit = limit
        val fastest = shown.mapNotNull { it.speed }.maxOrNull()
        val best = shown.maxByOrNull { it.score }?.takeIf { it.correct && shown.size > 1 && limit == null }
        for (slot in 0 until slots) {
            val left = slot * (wide + gap)
            val rep = shown.getOrNull(slot)
            if (rep == null) {
                val inset = outline.strokeWidth / 2f
                bar(left + inset, height - 9f * density, left + wide - inset, height - inset)
                canvas.drawPath(path, outline)
                continue
            }
            val grade = CoachStyle.gradeOf(rep)
            val growth = if (rep === shown.last()) rise else 1f
            // Scores live between 58 and 96: the scale is stretched there, as in the set report.
            val share = if (limit == null) (rep.score - 58) / 38f else (rep.speed ?: 0f) / (fastest ?: 1f)
            val tall = room * share.coerceIn(0.14f, 1f) * growth
            fill.color = if (grade == Grade.ON_TARGET) CoachStyle.color(context, R.color.text_primary) else CoachStyle.gradeColor(context, grade)
            bar(left, height - tall, left + wide, height.toFloat())
            canvas.drawPath(path, fill)
            if (grade != Grade.ON_TARGET || rep === best) {
                mark.draw(canvas, grade, left + wide / 2f, height - tall - 5f * density - capSize / 2f, capSize, CoachStyle.gradeColor(context, grade), tick = false)
            }
        }
        if (limit != null && fastest != null) drawLimit(canvas, limit, fastest, room)
    }

    /** The person's limit: when the bars come down to it, the set is over. */
    private fun drawLimit(canvas: Canvas, limit: Float, fastest: Float, room: Float) {
        val y = height - room * (limit / fastest).coerceIn(0.05f, 1f)
        // A dark bed keeps the dots readable where they cross the light bars.
        bed.strokeWidth = 5f * density
        canvas.drawLine(3f * density, y, width - 3f * density, y, bed)
        canvas.drawLine(6f * density, y, width - 6f * density, y, dotted)
    }

    private fun bar(left: Float, top: Float, right: Float, bottom: Float) {
        val large = min(5f * density, (bottom - top) / 2f)
        val small = min(2f * density, large)
        rect.set(left, top, right, bottom)
        path.rewind()
        path.addRoundRect(rect, floatArrayOf(large, large, large, large, small, small, small, small), Path.Direction.CW)
    }

    private fun drawHold(canvas: Canvas, heldMs: Long) {
        val span = max(60_000L, (max(heldMs, bestHeld) / 60_000L + 1) * 60_000L)
        val top = height - 12f * density
        val r = 6f * density
        fill.color = CoachStyle.color(context, R.color.surface_high)
        rect.set(0f, top, width.toFloat(), height.toFloat())
        canvas.drawRoundRect(rect, r, r, fill)
        if (heldMs > 0) {
            fill.color = CoachStyle.color(context, R.color.text_primary)
            rect.right = max(width * heldMs / span.toFloat(), 2 * r)
            canvas.drawRoundRect(rect, r, r, fill)
        }
        fill.color = CoachStyle.color(context, R.color.outline_strong)
        for (second in 10_000L until span step 10_000L) {
            val x = width * second / span.toFloat()
            canvas.drawRect(x - density / 2f, top - 10f * density, x + density / 2f, top - 4f * density, fill)
        }
        if (bestHeld >= 1000) {
            val x = (width * bestHeld / span.toFloat()).coerceIn(r, width - r)
            mark.draw(canvas, Grade.ON_TARGET, x, top - 14f * density, 12f * density, CoachStyle.color(context, R.color.good), tick = false)
        }
    }

    private companion object {
        const val LEAST_SLOTS = 10
        const val MOST_BARS = 18
    }
}
