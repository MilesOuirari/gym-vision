package com.gymassistant.vision

import com.gymassistant.pose.CropRegion
import kotlin.math.max

/** Where the guide on the screen lies in the camera's picture. */
object LensGeometry {
    /** Side of the square the calorie estimate looks at, on the table: the plates it learned from were filmed like that. */
    const val SCENE_CM = 29.5f

    /**
     * The preview fills the screen and is cut off at the sides or at top and bottom.
     *
     * @param x,y,size the square guide on the view
     */
    fun toPicture(x: Float, y: Float, size: Float, viewWidth: Int, viewHeight: Int, width: Int, height: Int): CropRegion {
        val scale = max(viewWidth / width.toFloat(), viewHeight / height.toFloat())
        val left = (viewWidth - width * scale) / 2f
        val top = (viewHeight - height * scale) / 2f
        return CropRegion((x - left) / scale, (y - top) / scale, size / scale)
    }

    /**
     * The square of [SCENE_CM] around a plate of [plateCm] that fills [guide]. Grams follow from size,
     * and a picture alone does not tell a saucer close by from a big plate far away; the plate does.
     */
    fun scene(guide: CropRegion, plateCm: Float): CropRegion {
        val size = guide.size * SCENE_CM / plateCm
        val grow = (size - guide.size) / 2f
        return CropRegion(guide.left - grow, guide.top - grow, size)
    }

    /**
     * Width of what is left of the scene, as a share of it; the table around the plate is painted over.
     * The training plates were between 25 and 29.5 cm wide, so a small plate keeps some table around it.
     */
    fun visible(plateCm: Float): Float = (plateCm / SCENE_CM).coerceIn(0.85f, 1f)

    /** The whole scene, then its four overlapping quarters, as the calorie estimate takes them. */
    fun views(scene: CropRegion): List<CropRegion> {
        val part = scene.size * PART / WHOLE
        val step = scene.size * (WHOLE - PART) / WHOLE
        return listOf(scene) + listOf(0, 1).flatMap { row -> listOf(0, 1).map { column -> CropRegion(scene.left + column * step, scene.top + row * step, part) } }
    }

    /** Cells of the prepared picture, as in tools/lens/train_meal.py. */
    const val SCENE_PIXELS = 448
    private const val WHOLE = SCENE_PIXELS.toFloat()
    private const val PART = 269f
}
