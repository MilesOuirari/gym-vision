package com.gymassistant.ui

import android.graphics.Bitmap
import android.graphics.Canvas
import android.view.View
import android.view.ViewGroup
import android.widget.TextView
import com.gymassistant.Figures
import com.gymassistant.R
import com.gymassistant.Simulation
import com.gymassistant.exercise.BoxingAnalyzer
import com.gymassistant.exercise.ExerciseType
import com.gymassistant.exercise.Feedback
import com.gymassistant.exercise.SquatAnalyzer
import com.gymassistant.pose.Pose
import java.io.File
import java.io.FileOutputStream
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.Robolectric
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

/**
 * Builds the screens that show scores and draws them to pictures (in build/renders), so that
 * their content can be asserted and their look checked without a phone.
 */
@RunWith(RobolectricTestRunner::class)
@Config(sdk = [35], qualifiers = "w412dp-h915dp-xxhdpi")
@GraphicsMode(GraphicsMode.Mode.NATIVE)
class ScreenTest {

    private fun squatSet(): Simulation {
        val sim = Simulation(SquatAnalyzer()).hold(600) { Figures.squatSide(3f, it) }
        sim.cycles(1, from = 3f, to = 92f, periodMs = 3600) { angle, t -> Figures.squatSide(angle, t) }
        sim.cycles(1, from = 3f, to = 92f, periodMs = 2200) { angle, t -> Figures.squatSide(angle, t, torsoTilt = angle * 0.55f) }
        sim.cycles(1, from = 3f, to = 62f, periodMs = 2400) { angle, t -> Figures.squatSide(angle, t) }
        sim.cycles(1, from = 3f, to = 94f, periodMs = 3000) { angle, t -> Figures.squatSide(angle, t, torsoTilt = angle * 0.8f) }
        return sim
    }

    private fun texts(view: View, into: MutableList<String> = ArrayList()): List<String> {
        if (view is TextView) into += view.text.toString()
        if (view is ViewGroup) for (i in 0 until view.childCount) texts(view.getChildAt(i), into)
        return into
    }

    private fun save(view: View, name: String, widthPx: Int = 1236, heightPx: Int? = null) {
        val widthSpec = View.MeasureSpec.makeMeasureSpec(widthPx, View.MeasureSpec.EXACTLY)
        val heightSpec = if (heightPx == null) {
            View.MeasureSpec.makeMeasureSpec(0, View.MeasureSpec.UNSPECIFIED)
        } else {
            View.MeasureSpec.makeMeasureSpec(heightPx, View.MeasureSpec.EXACTLY)
        }
        view.measure(widthSpec, heightSpec)
        view.layout(0, 0, view.measuredWidth, view.measuredHeight)
        val bitmap = Bitmap.createBitmap(view.measuredWidth, view.measuredHeight.coerceAtLeast(1), Bitmap.Config.ARGB_8888)
        val canvas = Canvas(bitmap)
        canvas.drawColor(0xFF0B0F14.toInt())
        view.draw(canvas)
        val dir = File("build/renders").apply { mkdirs() }
        FileOutputStream(File(dir, "$name.png")).use { bitmap.compress(Bitmap.CompressFormat.PNG, 100, it) }
    }

    @Test
    fun `the set report lists every check, what works and what to do next`() {
        val sim = squatSet()
        assertEquals(4, sim.reps.size)
        WorkoutLog.clear(ExerciseType.SQUAT)
        sim.reps.forEach { WorkoutLog.add(ExerciseType.SQUAT, it) }

        val activity = Robolectric.buildActivity(ReportActivity::class.java).setup().get()
        val shown = texts(activity.findViewById(R.id.root))
        assertTrue(shown.toString(), "Squat · set report" in shown)
        for (label in listOf("Depth", "Torso lean", "Standing up", "Lowering time")) assertTrue(label, label in shown)
        assertTrue(shown.toString(), shown.any { it.startsWith("Sit deeper") && it.endsWith("Now 59°; aim for 72° or more.") })
        assertTrue(shown.any { it.startsWith("4 reps · 2 without a fault") })
        assertEquals(sim.reps.map { it.score }.average(), activity.findViewById<TextView>(R.id.score).text.toString().toDouble(), 0.5)
        save(activity.findViewById<ViewGroup>(R.id.root).getChildAt(0), "report")
    }

    @Test
    fun `the set report speaks of punches for boxing`() {
        val sim = Simulation(BoxingAnalyzer()).hold(500) { Figures.punchSide(45f, it) }
        sim.cycles(2, from = 45f, to = 170f, periodMs = 400) { angle, t -> Figures.punchSide(angle, t) }
        sim.cycles(1, from = 45f, to = 138f, periodMs = 500) { angle, t -> Figures.punchSide(angle, t) }
        sim.cycles(1, from = 45f, to = 170f, periodMs = 600) { angle, t ->
            val out = (angle - 45f) / 125f
            Figures.punchSide(angle, t, guardElbowAngle = 45f + 75f * out, guardSwing = 20f - 15f * out)
        }
        assertEquals(4, sim.reps.size)
        WorkoutLog.clear(ExerciseType.BOXING)
        sim.reps.forEach { WorkoutLog.add(ExerciseType.BOXING, it) }

        val activity = Robolectric.buildActivity(ReportActivity::class.java).setup().get()
        val shown = texts(activity.findViewById(R.id.root))
        assertTrue("Boxing · set report" in shown)
        for (label in listOf("Arm at full reach", "Guard hand drop", "Back to guard", "Strike time")) assertTrue(label, label in shown)
        assertTrue(shown.toString(), shown.any { it.contains(" s strike · ") && it.endsWith(" s back") })
        save(activity.findViewById<ViewGroup>(R.id.root).getChildAt(0), "report_boxing")
    }

    @Test
    fun `the set report says so when there are no reps`() {
        WorkoutLog.clear(ExerciseType.PUSH_UP)
        val activity = Robolectric.buildActivity(ReportActivity::class.java).setup().get()
        val shown = texts(activity.findViewById(R.id.root))
        assertTrue("Push-up · set report" in shown)
        assertTrue("No repetitions yet." in shown)
        save(activity.findViewById<ViewGroup>(R.id.root).getChildAt(0), "report_empty")
    }

    @Test
    fun `the workout screen shows the score of the set and a tile per rep`() {
        val sim = squatSet()
        val controller = Robolectric.buildActivity(MainActivity::class.java).create()
        sim.reps.forEach { WorkoutLog.add(ExerciseType.SQUAT, it) }
        val activity = controller.start().resume().visible().get()
        assertEquals("84", activity.findViewById<TextView>(R.id.setScore).text.toString())
        assertEquals("set score · 4 reps · last rep 75", activity.findViewById<TextView>(R.id.setSummary).text.toString())
        save(activity.findViewById(R.id.root), "workout", heightPx = 2745)

        // Reset starts a new set.
        activity.findViewById<View>(R.id.resetButton).performClick()
        assertEquals("–", activity.findViewById<TextView>(R.id.setScore).text.toString())
        assertTrue(WorkoutLog.reps.isEmpty())
    }

    @Test
    fun `the camera overlay draws the live measurements`() {
        val analyzer = SquatAnalyzer()
        val sim = Simulation(analyzer).hold(600) { Figures.squatSide(3f, it) }
        var pose: Pose? = null
        var feedback: Feedback? = null
        for (angle in 3..80) {
            feedback = sim.frame { t -> Figures.squatSide(angle.toFloat(), t, torsoTilt = angle * 0.7f).also { pose = it } }
        }
        assertTrue(feedback!!.readings.size >= 2)

        val activity = Robolectric.buildActivity(ReportActivity::class.java).setup().get()
        val overlay = OverlayView(activity)
        overlay.phaseNames = analyzer.phaseNames
        overlay.update(pose, feedback, mirrored = false)
        save(overlay, "overlay", widthPx = 1236, heightPx = 1648)

        val tiles = RepTilesView(activity)
        tiles.setReps(squatSet().reps)
        save(tiles, "tiles")
    }
}
