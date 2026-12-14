package com.gymassistant.ui

import android.content.Context
import android.graphics.Canvas
import android.graphics.Paint
import android.graphics.RectF
import android.util.AttributeSet
import android.view.View
import androidx.core.content.ContextCompat
import com.gymassistant.R
import com.gymassistant.exercise.Grade
import com.gymassistant.exercise.RepResult
import kotlin.math.max

/**
 * A row of tiles, one per repetition: its score out of 100 (or one measured value) with the
 * repetition's number under it, coloured by how good it was.
 *
 * In a single row the newest repetitions are shown and older ones drop off the left; with
 * [wrap] every repetition is shown, on as many rows as it takes.
 */
class RepTilesView @JvmOverloads constructor(
    context: Context,
    attrs: AttributeSet? = null,
) : View(context, attrs) {

    /** Show every repetition on several rows instead of the newest in one row. */
    var wrap = false
        set(value) {
            field = value
            requestLayout()
        }

    /** One tile: a big line, a small line under it, and its colours. */
    class Tile(val top: String, val bottom: String, val background: Int, val foreground: Int)

    private var tiles: List<Tile> = emptyList()

    private val density = resources.displayMetrics.density
    private var tileWidth = 44f * density
    private val tileHeight = 46f * density
    private val gap = 6f * density
    private val radius = 10f * density

    private val tilePaint = Paint(Paint.ANTI_ALIAS_FLAG)
    private val emptyPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        style = Paint.Style.STROKE
        strokeWidth = 1.5f * density
        color = ContextCompat.getColor(context, R.color.outline)
    }
    private val scorePaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        textAlign = Paint.Align.CENTER
        textSize = 18f * density
        isFakeBoldText = true
    }
    private val numberPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        textAlign = Paint.Align.CENTER
        textSize = 11f * density
    }
    private val hintPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        textSize = 13f * density
        color = ContextCompat.getColor(context, R.color.text_secondary)
    }
    private val rect = RectF()

    fun setReps(reps: List<RepResult>) = setTiles(
        reps.map { rep ->
            val (background, foreground) = ScoreColors.of(context, rep.score)
            Tile(rep.score.toString(), "rep ${rep.number}", background, foreground)
        },
    )

    /** @param widthDp how wide one tile is; wider for text longer than a score */
    fun setTiles(tiles: List<Tile>, widthDp: Int = 44) {
        val rowsBefore = rowCount(width)
        this.tiles = tiles.toList()
        tileWidth = widthDp * density
        scorePaint.textSize = (if (widthDp > 44) 15f else 18f) * density
        if (wrap && rowCount(width) != rowsBefore) requestLayout()
        contentDescription = if (tiles.isEmpty()) {
            context.getString(R.string.no_reps_yet)
        } else {
            tiles.joinToString { "${it.bottom}: ${it.top}" }
        }
        invalidate()
    }

    private fun perRow(width: Int): Int = max(1, ((width + gap) / (tileWidth + gap)).toInt())

    private fun rowCount(width: Int): Int =
        if (!wrap || tiles.isEmpty() || width <= 0) 1 else (tiles.size + perRow(width) - 1) / perRow(width)

    override fun onMeasure(widthMeasureSpec: Int, heightMeasureSpec: Int) {
        val width = MeasureSpec.getSize(widthMeasureSpec)
        val rows = rowCount(width)
        val height = (rows * tileHeight + (rows - 1) * gap).toInt()
        setMeasuredDimension(width, resolveSize(height, heightMeasureSpec))
    }

    override fun onDraw(canvas: Canvas) {
        super.onDraw(canvas)
        if (tiles.isEmpty()) {
            rect.set(emptyPaint.strokeWidth, emptyPaint.strokeWidth, tileWidth, tileHeight - emptyPaint.strokeWidth)
            canvas.drawRoundRect(rect, radius, radius, emptyPaint)
            canvas.drawText(
                context.getString(R.string.no_reps_yet),
                tileWidth + 2 * gap,
                tileHeight / 2f + hintPaint.textSize * 0.35f,
                hintPaint,
            )
            return
        }
        val perRow = perRow(width)
        val shown = if (wrap) tiles else tiles.takeLast(perRow)
        for ((index, tile) in shown.withIndex()) {
            val left = (index % perRow) * (tileWidth + gap)
            val top = (index / perRow) * (tileHeight + gap)
            tilePaint.color = tile.background
            scorePaint.color = tile.foreground
            numberPaint.color = tile.foreground
            rect.set(left, top, left + tileWidth, top + tileHeight)
            canvas.drawRoundRect(rect, radius, radius, tilePaint)
            canvas.drawText(tile.top, rect.centerX(), top + 21f * density, scorePaint)
            canvas.drawText(tile.bottom, rect.centerX(), top + 38f * density, numberPaint)
        }
    }
}

/** The colours that stand for a score, shared by everything that shows one. */
object ScoreColors {
    const val GOOD_FROM = 90
    const val FAIR_FROM = 75

    /** Background and text colour for a tile showing [score]. */
    fun of(context: Context, score: Int): Pair<Int, Int> {
        fun color(id: Int) = ContextCompat.getColor(context, id)
        return when {
            score >= GOOD_FROM -> color(R.color.good) to color(R.color.on_good)
            score >= FAIR_FROM -> color(R.color.warn) to color(R.color.on_warn)
            else -> color(R.color.fault) to color(R.color.on_fault)
        }
    }

    /** Background and text colour for a tile showing a value with this grade; null = not measured. */
    fun of(context: Context, grade: Grade?): Pair<Int, Int> {
        fun color(id: Int) = ContextCompat.getColor(context, id)
        return when (grade) {
            Grade.ON_TARGET -> color(R.color.good) to color(R.color.on_good)
            Grade.BORDERLINE -> color(R.color.warn) to color(R.color.on_warn)
            Grade.FIX -> color(R.color.fault) to color(R.color.on_fault)
            null -> color(R.color.surface_high) to color(R.color.text_secondary)
        }
    }

    /** The colour to write [score] in on a dark background. */
    fun text(context: Context, score: Int): Int = of(context, score).first
}
