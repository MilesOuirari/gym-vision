package com.gymassistant.ui

import android.content.Context
import android.graphics.Canvas
import android.graphics.DashPathEffect
import android.graphics.LinearGradient
import android.graphics.Paint
import android.graphics.Path
import android.graphics.RectF
import android.graphics.Shader
import android.os.SystemClock
import android.text.TextPaint
import android.util.AttributeSet
import android.view.View
import com.gymassistant.R
import com.gymassistant.exercise.Feedback
import com.gymassistant.exercise.Goal
import com.gymassistant.exercise.Grade
import com.gymassistant.exercise.Pick
import com.gymassistant.exercise.Stage
import com.gymassistant.pose.Joint
import com.gymassistant.pose.Pose
import com.gymassistant.spot.Spot
import kotlin.math.PI
import kotlin.math.atan2
import kotlin.math.cos
import kotlin.math.hypot
import kotlin.math.max
import kotlin.math.min
import kotlin.math.roundToInt
import kotlin.math.sin

/**
 * Drawn over the camera picture. The body is a fine line in one neutral colour; colour appears only
 * where it says something: rose on the part to put right, mint when the target is met, steel blue
 * for the target itself. Where the picture can show it, the target is a dotted line that the
 * moving line on the body has to meet; elsewhere it is a mark on the rail at the edge.
 */
class OverlayView @JvmOverloads constructor(context: Context, attrs: AttributeSet? = null) : View(context, attrs) {

    private var pose: Pose? = null
    private var feedback: Feedback? = null
    private var mirrored = false

    /** How much of the top is taken by the system bar and the buttons, in pixels. */
    var clearTop = 0f

    private var lockedAtMs = 0L
    private var flashAtMs = 0L
    private var flashColor = 0

    private val density = resources.displayMetrics.density
    private val bone = CoachStyle.color(context, R.color.text_primary)
    private val good = CoachStyle.color(context, R.color.good)
    private val fault = CoachStyle.color(context, R.color.fault)
    private val ideal = CoachStyle.color(context, R.color.info)
    private val dark = CoachStyle.color(context, R.color.stage_0)

    private val line = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        style = Paint.Style.STROKE
        strokeCap = Paint.Cap.ROUND
        strokeJoin = Paint.Join.ROUND
    }
    private val fill = Paint(Paint.ANTI_ALIAS_FLAG)
    private val edge = Paint()
    private val dots = DashPathEffect(floatArrayOf(0.1f, 9f * density), 0f)
    private val text = TextPaint(Paint.ANTI_ALIAS_FLAG).apply {
        typeface = CoachStyle.numerals(context)
        textSize = 21f * this@OverlayView.density
        color = bone
    }
    private val mark = GradeMark(density)
    private val path = Path()
    private val rect = RectF()

    // From the picture's pixels to the view's.
    private var scale = 1f
    private var offsetX = 0f
    private var offsetY = 0f

    /** @param mirrored true for the front camera, whose preview is shown as a mirror image */
    fun update(pose: Pose?, feedback: Feedback?, mirrored: Boolean) {
        val was = this.feedback?.stage
        val now = feedback?.stage
        if (now != null && inPlace(now) && was != null && !inPlace(was)) lockedAtMs = SystemClock.uptimeMillis()
        this.pose = pose
        this.feedback = feedback
        this.mirrored = mirrored
        invalidate()
    }

    /** Lights the edges of the picture for a moment: the verdict on a rep, seen without reading. */
    fun flash(grade: Grade) {
        flashAtMs = SystemClock.uptimeMillis()
        flashColor = CoachStyle.gradeColor(context, grade)
        invalidate()
    }

    private fun inPlace(stage: Stage) = stage == Stage.READY || stage == Stage.MOVING || stage == Stage.HOLDING

    private fun x(joint: Joint) = x(pose!![joint].x)
    private fun y(joint: Joint) = y(pose!![joint].y)
    private fun x(value: Float): Float = (offsetX + value * scale).let { if (mirrored) width - it else it }
    private fun y(value: Float): Float = offsetY + value * scale

    override fun onDraw(canvas: Canvas) {
        super.onDraw(canvas)
        drawFlash(canvas)
        val pose = pose
        val feedback = feedback
        if (pose == null || feedback == null || feedback.stage == Stage.NO_PERSON) {
            drawFrame(canvas)
            return
        }
        // The preview shows the whole camera image, centred; map image pixels the same way.
        scale = min(width / pose.imageWidth.toFloat(), height / pose.imageHeight.toFloat())
        offsetX = (width - pose.imageWidth * scale) / 2f
        offsetY = (height - pose.imageHeight * scale) / 2f

        val torso = torsoOf(pose)
        val judged = inPlace(feedback.stage)
        if (judged && !feedback.exercise.isHold) {
            val goal = feedback.goal
            if (goal != null && pose.isVisible(goal.joint)) drawGoal(canvas, pose, goal, torso, feedback) else drawRail(canvas, feedback)
        }
        feedback.spot?.let { drawTrail(canvas, it) }
        drawBody(canvas, pose, feedback, torso, if (judged) 1f else 0.5f)
        if (judged) drawAngle(canvas, pose, feedback, torso)
        if (!judged) drawFrame(canvas) else drawLock(canvas, pose)
    }

    // --- The way of the weight ----------------------------------------------------------------

    /** Where the bar has been in this repetition, fading with age. It turns rose when the lift hangs. */
    private fun drawTrail(canvas: Canvas, spot: Spot) {
        val way = spot.trail
        val points = way.size / 2
        if (points < 3) return
        val color = if (spot.hanging || spot.failed) fault else ideal
        for ((width, strength) in TRAIL) {
            line.strokeWidth = width * density
            for (i in 1 until points) {
                line.color = withAlpha(color, strength * (0.15f + 0.85f * i / points))
                canvas.drawLine(x(way[2 * i - 2]), y(way[2 * i - 1]), x(way[2 * i]), y(way[2 * i + 1]), line)
            }
        }
    }

    // --- The body -----------------------------------------------------------------------------

    private fun torsoOf(pose: Pose): Float {
        val lengths = listOf(Joint.LEFT_SHOULDER to Joint.LEFT_HIP, Joint.RIGHT_SHOULDER to Joint.RIGHT_HIP)
            .filter { (a, b) -> pose.isVisible(a) && pose.isVisible(b) }
            .map { (a, b) -> hypot(x(a) - x(b), y(a) - y(b)) }
        return (lengths.maxOrNull() ?: (height * 0.2f)).coerceIn(48f * density, 240f * density)
    }

    private fun drawBody(canvas: Canvas, pose: Pose, feedback: Feedback, torso: Float, strength: Float) {
        val thick = (torso * 0.034f).coerceIn(2.6f * density, 5.5f * density)
        val wrong = feedback.faultJoints
        val back = pose.back
        // Limbs, shoulders and hips are drawn as they are; the trunk is one line, the spine.
        val bones = Pose.BONES.filter { (a, b) -> pose.isVisible(a) && pose.isVisible(b) && !isTorsoSide(a, b) }
        val top = middle(pose, Joint.LEFT_SHOULDER, Joint.RIGHT_SHOULDER)
        val low = middle(pose, Joint.LEFT_HIP, Joint.RIGHT_HIP)
        val spine = if (back == null && top != null && low != null) top to low else null

        // A fault at one joint (the knees) is shown on the limbs that meet there.
        val spineWrong = (Joint.LEFT_SHOULDER in wrong || Joint.RIGHT_SHOULDER in wrong) && (Joint.LEFT_HIP in wrong || Joint.RIGHT_HIP in wrong)
        val aligned = spineWrong || Pose.BONES.any { (a, b) -> a in wrong && b in wrong && a.name.substringAfter('_') != b.name.substringAfter('_') }

        // A dark halo first, so that the line reads on a white wall as well as on a black shirt.
        line.color = withAlpha(dark, 0.42f * strength)
        line.strokeWidth = thick * 2.5f
        for ((a, b) in bones) canvas.drawLine(x(a), y(a), x(b), y(b), line)
        spine?.let { (a, b) -> canvas.drawLine(a.first, a.second, b.first, b.second, line) }

        spine?.let { (a, b) ->
            if (spineWrong) glow(canvas, thick) { canvas.drawLine(a.first, a.second, b.first, b.second, line) }
            limb(canvas, a.first, a.second, b.first, b.second, thick * 0.6f, thick * 0.6f, if (spineWrong) fault else withAlpha(bone, 0.94f * strength))
        }

        for ((a, b) in bones) {
            val bad = if (aligned) a in wrong && b in wrong else a in wrong || b in wrong
            if (bad) {
                glow(canvas, thick) { canvas.drawLine(x(a), y(a), x(b), y(b), line) }
                limb(canvas, x(a), y(a), x(b), y(b), thick * 0.85f, thick * 0.7f, fault)
            } else {
                // The girdles are no limbs: thin, so that the arms and legs carry the figure.
                val girdle = a.name.substringAfter('_') == b.name.substringAfter('_')
                val r = if (girdle) 0.4f else 0.62f
                limb(canvas, x(a), y(a), x(b), y(b), thick * r, thick * 0.4f, withAlpha(bone, 0.94f * strength))
            }
        }
        if (back != null) {
            val rounded = feedback.readings.any { it.check.id.endsWith("_back") && it.zone == Grade.FIX }
            path.rewind()
            back.points.forEachIndexed { i, p ->
                if (i == 0) path.moveTo(x(p.x), y(p.y)) else {
                    val q = back.points[i - 1]
                    // Through the middle of each stretch, so that the curve has no corners.
                    path.quadTo(x(q.x), y(q.y), (x(q.x) + x(p.x)) / 2f, (y(q.y) + y(p.y)) / 2f)
                    if (i == back.points.lastIndex) path.lineTo(x(p.x), y(p.y))
                }
            }
            if (rounded) glow(canvas, thick) { canvas.drawPath(path, line) }
            line.color = if (rounded) fault else withAlpha(bone, 0.94f * strength)
            line.strokeWidth = thick * 1.2f
            canvas.drawPath(path, line)
        }
        for (joint in BODY_JOINTS) {
            if (!pose.isVisible(joint)) continue
            val bad = joint in wrong
            val r = thick * if (bad) 1.55f else 1.1f
            fill.color = dark
            fill.alpha = (255 * strength).toInt()
            canvas.drawCircle(x(joint), y(joint), r, fill)
            line.color = if (bad) fault else withAlpha(bone, strength)
            line.strokeWidth = thick * 0.55f
            canvas.drawCircle(x(joint), y(joint), r, line)
        }
    }

    /** Between two joints, or the one of them that is seen. */
    private fun middle(pose: Pose, a: Joint, b: Joint): Pair<Float, Float>? {
        val seen = listOf(a, b).filter { pose.isVisible(it) }
        if (seen.isEmpty()) return null
        return seen.map { x(it) }.average().toFloat() to seen.map { y(it) }.average().toFloat()
    }

    private fun isTorsoSide(a: Joint, b: Joint) =
        (a == Joint.LEFT_SHOULDER && b == Joint.LEFT_HIP) || (a == Joint.RIGHT_SHOULDER && b == Joint.RIGHT_HIP)

    private inline fun glow(canvas: Canvas, thick: Float, draw: () -> Unit) {
        for ((width, alpha) in GLOW) {
            line.color = withAlpha(fault, alpha)
            line.strokeWidth = thick * width
            draw()
        }
    }

    /** A limb: a line that tapers from the body outward. */
    private fun limb(canvas: Canvas, ax: Float, ay: Float, bx: Float, by: Float, ra: Float, rb: Float, color: Int) {
        val length = hypot(bx - ax, by - ay)
        if (length < 1f) return
        val nx = -(by - ay) / length
        val ny = (bx - ax) / length
        path.rewind()
        path.moveTo(ax + nx * ra, ay + ny * ra)
        path.lineTo(bx + nx * rb, by + ny * rb)
        path.lineTo(bx - nx * rb, by - ny * rb)
        path.lineTo(ax - nx * ra, ay - ny * ra)
        path.close()
        fill.color = color
        canvas.drawPath(path, fill)
    }

    // --- The angle that is being worked on ----------------------------------------------------

    private fun drawAngle(canvas: Canvas, pose: Pose, feedback: Feedback, torso: Float) {
        // A posture fault with a number shows its number, on the joint it belongs to.
        val active = feedback.activeFaults.mapTo(HashSet()) { it.id }
        val wrong = feedback.readings.firstOrNull { reading ->
            reading.joint != null && reading.check.unit == "°" && pose.isVisible(reading.joint) && reading.zone == Grade.FIX &&
                reading.check.pick != Pick.HIGHEST && reading.check.pick != Pick.LOWEST && reading.check.faultIds.any { it in active }
        }
        val joint = feedback.angleJoint
        val angle = feedback.angle
        if (joint != null && angle != null && pose.isVisible(joint) && wrong?.joint != joint) {
            NEIGHBOURS[joint]?.takeIf { (a, b) -> pose.isVisible(a) && pose.isVisible(b) }?.let { (a, b) ->
                // A straight joint has no bend to draw; for a hold its number is enough.
                if (angle > STRAIGHT) {
                    if (feedback.exercise.isHold) tag(canvas, "${angle.roundToInt()}°", x(joint), y(joint), 0f, -1f, torso * 0.2f, null, if (feedback.formOk == true) good else bone)
                    return@let
                }
                val met = !feedback.exercise.isHold && feedback.progress >= 1f || feedback.exercise.isHold && feedback.formOk == true
                drawArc(canvas, joint, a, b, "${angle.roundToInt()}°", torso * 0.3f, if (met) good else bone)
            }
        }
        if (wrong != null) {
            val at = wrong.joint!!
            tag(canvas, wrong.text, x(at), y(at), -1f, -0.35f, torso * 0.3f, Grade.FIX)
        }
    }

    private fun drawArc(canvas: Canvas, at: Joint, a: Joint, b: Joint, label: String, radius: Float, color: Int) {
        val cx = x(at)
        val cy = y(at)
        val from = atan2(y(a) - cy, x(a) - cx)
        var sweep = atan2(y(b) - cy, x(b) - cx) - from
        while (sweep > PI) sweep -= (2 * PI).toFloat()
        while (sweep < -PI) sweep += (2 * PI).toFloat()
        rect.set(cx - radius, cy - radius, cx + radius, cy + radius)
        fill.color = withAlpha(color, 0.16f)
        canvas.drawArc(rect, degrees(from), degrees(sweep), true, fill)
        line.color = color
        line.strokeWidth = 3f * density
        canvas.drawArc(rect, degrees(from), degrees(sweep), false, line)
        // The number stands outside the bend, where there is no body.
        val out = from + sweep / 2f + PI.toFloat()
        tag(canvas, label, cx, cy, cos(out), sin(out), radius * 0.55f, null, color)
    }

    /** A number on a dark pill, [away] from the point in the direction ([dx], [dy]). */
    private fun tag(canvas: Canvas, label: String, px: Float, py: Float, dx: Float, dy: Float, away: Float, grade: Grade?, color: Int = bone) {
        val markSize = if (grade != null) 13f * density else 0f
        val gap = if (grade != null) 6f * density else 0f
        val wide = text.measureText(label) + markSize + gap + 20f * density
        val tall = 32f * density
        val length = max(hypot(dx, dy), 0.01f)
        val cx = (px + dx / length * (away + wide / 2f)).coerceIn(wide / 2f + 8f * density, width - wide / 2f - 8f * density)
        val cy = (py + dy / length * (away + tall / 2f)).coerceIn(clearTop + tall, height - tall * 2f)
        rect.set(cx - wide / 2f, cy - tall / 2f, cx + wide / 2f, cy + tall / 2f)
        fill.color = withAlpha(dark, 0.78f)
        canvas.drawRoundRect(rect, tall / 2f, tall / 2f, fill)
        if (grade != null) mark.draw(canvas, grade, rect.left + 10f * density + markSize / 2f, cy, markSize, CoachStyle.gradeColor(context, grade))
        text.color = color
        canvas.drawText(label, rect.left + 10f * density + markSize + gap, cy + text.textSize * 0.35f, text)
    }

    // --- Where to get to ----------------------------------------------------------------------

    private fun drawGoal(canvas: Canvas, pose: Pose, goal: Goal, torso: Float, feedback: Feedback) {
        // Mint means well done, so not while something else is wrong.
        val met = feedback.progress >= 1f && feedback.formOk != false
        val centre = TRUNK.filter { pose.isVisible(it) }.map { x(it) }.average().toFloat()
        val half = torso * 1.15f
        val left = max(centre - half, 14f * density)
        val right = min(centre + half, width - 14f * density)
        val target = y(goal.y)
        val now = y(goal.joint)

        line.color = withAlpha(if (met) good else ideal, 0.95f)
        line.strokeWidth = (if (met) 5f else 3.5f) * density
        line.pathEffect = dots
        canvas.drawLine(left, target, right, target, line)
        line.pathEffect = null

        // Standing still it only waits; the line comes alive with the movement.
        val alive = if (feedback.stage == Stage.MOVING) 1f else 0.45f
        line.color = withAlpha(if (met) good else bone, 0.9f * alive)
        line.strokeWidth = (if (met) 4f else 2.5f) * density
        canvas.drawLine(left + 10f * density, now, right - 10f * density, now, line)
    }

    private fun drawRail(canvas: Canvas, feedback: Feedback) {
        val at = width - 26f * density
        val top = max(clearTop + 18f * density, height * 0.24f)
        val bottom = height * 0.76f
        val (start, end) = if (feedback.exercise.goesDown) top to bottom else bottom to top
        val filled = feedback.progress.coerceIn(0f, 1f)
        val met = filled >= 1f && feedback.formOk != false
        val now = start + (end - start) * filled

        line.strokeWidth = 7f * density
        line.color = withAlpha(dark, 0.45f)
        canvas.drawLine(at, start, at, end, line)
        line.strokeWidth = 3f * density
        line.color = withAlpha(bone, 0.3f)
        canvas.drawLine(at, start, at, end, line)
        line.color = if (met) good else bone
        canvas.drawLine(at, start, at, now, line)

        line.color = if (met) good else ideal
        line.strokeWidth = 3.5f * density
        line.pathEffect = dots
        canvas.drawLine(at - 18f * density, end, at + 18f * density, end, line)
        line.pathEffect = null

        rect.set(at - 14f * density, now - 4f * density, at + 14f * density, now + 4f * density)
        fill.color = if (met) good else bone
        canvas.drawRoundRect(rect, 4f * density, 4f * density, fill)
    }

    // --- Getting into place -------------------------------------------------------------------

    /** Four corners that breathe while the coach is waiting for a body to fill them. */
    private fun drawFrame(canvas: Canvas) {
        val breath = 0.5f + 0.5f * sin(SystemClock.uptimeMillis() % BREATH_MS / BREATH_MS.toFloat() * 2f * PI.toFloat())
        val inset = (22f + 4f * breath) * density
        rect.set(inset, clearTop + inset * 0.6f, width - inset, height - 78f * density - inset * 0.4f)
        corners(canvas, rect, withAlpha(bone, 0.6f + 0.35f * breath), 3f * density)
        if (isAttachedToWindow) postInvalidateDelayed(33)
    }

    /** The corners close in on the body and are gone: found you. */
    private fun drawLock(canvas: Canvas, pose: Pose) {
        val t = (SystemClock.uptimeMillis() - lockedAtMs) / LOCK_MS.toFloat()
        if (lockedAtMs == 0L || t >= 1f) return
        val seen = BODY_JOINTS.filter { pose.isVisible(it) }
        if (seen.isEmpty()) return
        val move = CoachStyle.EASE.getInterpolation(min(1f, t * 1.6f))
        val pad = 34f * density
        val inset = 22f * density
        fun between(from: Float, to: Float) = from + (to - from) * move
        rect.set(
            between(inset, max(inset, seen.minOf { x(it) } - pad)),
            between(clearTop + inset * 0.6f, max(clearTop, seen.minOf { y(it) } - pad * 1.8f)),
            between(width - inset, min(width - inset, seen.maxOf { x(it) } + pad)),
            between(height - 86f * density, min(height - inset, seen.maxOf { y(it) } + pad)),
        )
        corners(canvas, rect, withAlpha(good, 1f - max(0f, (t - 0.6f) / 0.4f)), 4f * density)
        postInvalidateOnAnimation()
    }

    private fun corners(canvas: Canvas, box: RectF, color: Int, thick: Float) {
        val arm = 30f * density
        val r = 16f * density
        line.color = color
        line.strokeWidth = thick
        for (right in listOf(false, true)) for (low in listOf(false, true)) {
            val cx = if (right) box.right else box.left
            val cy = if (low) box.bottom else box.top
            val sx = if (right) -1f else 1f
            val sy = if (low) -1f else 1f
            path.rewind()
            path.moveTo(cx, cy + sy * arm)
            path.lineTo(cx, cy + sy * r)
            path.quadTo(cx, cy, cx + sx * r, cy)
            path.lineTo(cx + sx * arm, cy)
            canvas.drawPath(path, line)
        }
    }

    private fun drawFlash(canvas: Canvas) {
        val t = (SystemClock.uptimeMillis() - flashAtMs) / FLASH_MS.toFloat()
        if (flashAtMs == 0L || t >= 1f) return
        val alpha = 0.6f * (1f - t)
        val reach = 64f * density
        val strong = withAlpha(flashColor, alpha)
        val none = withAlpha(flashColor, 0f)
        edge.shader = LinearGradient(0f, 0f, reach, 0f, strong, none, Shader.TileMode.CLAMP)
        canvas.drawRect(0f, 0f, reach, height.toFloat(), edge)
        edge.shader = LinearGradient(width.toFloat(), 0f, width - reach, 0f, strong, none, Shader.TileMode.CLAMP)
        canvas.drawRect(width - reach, 0f, width.toFloat(), height.toFloat(), edge)
        if (isAttachedToWindow) postInvalidateOnAnimation()
    }

    private fun degrees(radians: Float) = (radians * 180f / PI).toFloat()

    private fun withAlpha(color: Int, alpha: Float) = (color and 0xFFFFFF) or ((alpha.coerceIn(0f, 1f) * 255).toInt() shl 24)

    private companion object {
        const val BREATH_MS = 2600L
        const val LOCK_MS = 900L
        const val FLASH_MS = 1100L
        const val STRAIGHT = 165f

        /** Width, as a multiple of the limb's, and strength of each layer of the glow. */
        val GLOW = listOf(6f to 0.12f, 4f to 0.2f, 2.6f to 0.3f)

        /** The face keypoints are left out: they add clutter and no exercise uses them. */
        val BODY_JOINTS = Joint.entries.filter { it.ordinal >= Joint.LEFT_SHOULDER.ordinal }

        /** Width in dp and strength of the two layers of the trail. */
        val TRAIL = listOf(11f to 0.16f, 4f to 0.95f)

        val TRUNK = listOf(Joint.LEFT_SHOULDER, Joint.RIGHT_SHOULDER, Joint.LEFT_HIP, Joint.RIGHT_HIP)

        /** The two joints an angle at this one is measured between. */
        val NEIGHBOURS = mapOf(
            Joint.LEFT_ELBOW to (Joint.LEFT_SHOULDER to Joint.LEFT_WRIST),
            Joint.RIGHT_ELBOW to (Joint.RIGHT_SHOULDER to Joint.RIGHT_WRIST),
            Joint.LEFT_KNEE to (Joint.LEFT_HIP to Joint.LEFT_ANKLE),
            Joint.RIGHT_KNEE to (Joint.RIGHT_HIP to Joint.RIGHT_ANKLE),
            Joint.LEFT_HIP to (Joint.LEFT_SHOULDER to Joint.LEFT_KNEE),
            Joint.RIGHT_HIP to (Joint.RIGHT_SHOULDER to Joint.RIGHT_KNEE),
            Joint.LEFT_SHOULDER to (Joint.LEFT_HIP to Joint.LEFT_ELBOW),
            Joint.RIGHT_SHOULDER to (Joint.RIGHT_HIP to Joint.RIGHT_ELBOW),
        )
    }
}
