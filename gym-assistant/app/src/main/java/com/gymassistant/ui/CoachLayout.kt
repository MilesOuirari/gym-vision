package com.gymassistant.ui

import android.content.Context
import android.graphics.Rect
import android.util.AttributeSet
import android.view.View
import android.view.ViewGroup
import com.gymassistant.R
import kotlin.math.min

/**
 * Places the picture and the board of the camera coach. The picture is shown whole, in the 3:4 of
 * the camera, because what is cut off at the sides is what someone lying down needs to see. Upright,
 * the board fills the rest below and its top fades into the picture; with the phone on its side the
 * two stand next to each other.
 */
class CoachLayout @JvmOverloads constructor(context: Context, attrs: AttributeSet? = null) : ViewGroup(context, attrs) {

    private lateinit var picture: View
    private lateinit var board: View
    private lateinit var topBar: View
    private lateinit var setup: View

    private val density = resources.displayMetrics.density
    private val side = (22 * density).toInt()
    private val overlap = (110 * density).toInt()

    /** The system bars and the camera hole; the picture runs under them, words and buttons do not. */
    var insets = Rect()
        set(value) {
            if (field == value) return
            field = value
            requestLayout()
        }

    override fun onFinishInflate() {
        super.onFinishInflate()
        picture = findViewById(R.id.picture)
        board = findViewById(R.id.board)
        topBar = findViewById(R.id.topBar)
        setup = findViewById(R.id.setup)
    }

    override fun onMeasure(widthMeasureSpec: Int, heightMeasureSpec: Int) {
        val width = MeasureSpec.getSize(widthMeasureSpec)
        val height = MeasureSpec.getSize(heightMeasureSpec)
        setMeasuredDimension(width, height)
        val pictureWidth: Int
        val low = (18 * density).toInt()
        // Upright, the top of the board is the fading edge of the picture.
        setup.setPadding(0, if (width <= height) (64 * density).toInt() else (12 * density).toInt(), 0, 0)
        if (width <= height) {
            pictureWidth = width
            val pictureHeight = min(width * 4 / 3, (height * MOST_OF_HEIGHT).toInt())
            measure(picture, width, pictureHeight)
            board.setPadding(insets.left + side, 0, insets.right + side, insets.bottom + low)
            measure(board, width, height - pictureHeight + overlap)
        } else {
            pictureWidth = min(insets.left + height * 4 / 3, (width * MOST_OF_WIDTH).toInt())
            measure(picture, pictureWidth, height)
            board.setPadding(side, insets.top + low / 2, insets.right + side, insets.bottom + low)
            measure(board, width - pictureWidth, height)
        }
        val edge = (12 * density).toInt()
        topBar.setPadding(insets.left + edge, insets.top + edge / 2, (if (pictureWidth == width) insets.right else 0) + edge, 0)
        topBar.measure(exactly(pictureWidth), MeasureSpec.makeMeasureSpec(height, MeasureSpec.AT_MOST))
        for (i in 0 until childCount) {
            val child = getChildAt(i)
            if (child !== picture && child !== board && child !== topBar && child.visibility != GONE) measure(child, width, height)
        }
    }

    override fun onLayout(changed: Boolean, l: Int, t: Int, r: Int, b: Int) {
        for (i in 0 until childCount) {
            val child = getChildAt(i)
            if (child.visibility == GONE) continue
            val left = if (child === board) width - child.measuredWidth else 0
            val top = if (child === board) height - child.measuredHeight else 0
            child.layout(left, top, left + child.measuredWidth, top + child.measuredHeight)
        }
    }

    private fun exactly(size: Int) = MeasureSpec.makeMeasureSpec(size, MeasureSpec.EXACTLY)
    private fun measure(view: View, width: Int, height: Int) = view.measure(exactly(width), exactly(height))

    private companion object {
        /** On a short phone the picture gives way, so that the number stays large. */
        const val MOST_OF_HEIGHT = 0.62f
        const val MOST_OF_WIDTH = 0.6f
    }
}
