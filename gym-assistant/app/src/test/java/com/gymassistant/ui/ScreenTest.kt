package com.gymassistant.ui

import android.app.Application
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Canvas
import android.graphics.Rect
import android.view.View
import android.view.ViewGroup
import android.widget.FrameLayout
import android.widget.GridLayout
import android.widget.ImageView
import android.widget.TextView
import androidx.core.view.descendants
import androidx.test.core.app.ApplicationProvider
import com.gymassistant.Figures
import com.gymassistant.R
import com.gymassistant.Simulation
import com.gymassistant.exercise.ExerciseType
import com.gymassistant.exercise.Grade
import com.gymassistant.exercise.PlankAnalyzer
import com.gymassistant.exercise.PushUpAnalyzer
import com.gymassistant.exercise.SquatAnalyzer
import com.gymassistant.inference.PosePipeline
import com.gymassistant.pose.Joint
import com.gymassistant.pose.Keypoint
import com.gymassistant.pose.Pose
import com.gymassistant.spot.SpotJson
import com.gymassistant.spot.Spotter
import java.io.File
import java.io.FileOutputStream
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.Robolectric
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode
import org.robolectric.shadows.ShadowLooper

/**
 * Runs the camera coach on the build machine: real analyzers judge drawn bodies, the real screen
 * shows what they say, and the pictures of it land in build/renders to be looked at. The gym in
 * the background is a drawing of our own.
 */
@RunWith(RobolectricTestRunner::class)
@Config(sdk = [35], qualifiers = "w412dp-h915dp-xxhdpi")
@GraphicsMode(GraphicsMode.Mode.NATIVE)
class ScreenTest {

    private val app: Application get() = ApplicationProvider.getApplicationContext()

    @Before
    fun english() {
        CoachLanguage.set(app, "en")
        WorkoutLog.clear(ExerciseType.SQUAT)
    }

    // --- The body in the drawn gym ------------------------------------------------------------

    /** The joints of the drawn lifter, standing and at the bottom of a squat, on 480 x 640. */
    private val standing = body(
        178, 172, 300, 182, 152, 235, 307, 242, 124, 152, 343, 168, 212, 330, 278, 332, 193, 462, 294, 468, 181, 585, 300, 580, nose = 260 to 102,
    )
    private val squatting = body(
        200, 340, 320, 345, 152, 400, 337, 400, 137, 320, 372, 325, 225, 450, 270, 450, 192, 462, 335, 468, 180, 585, 300, 580, nose = 287 to 295,
    )

    private fun body(vararg v: Int, nose: Pair<Int, Int>): Map<Joint, Pair<Int, Int>> {
        val order = listOf(
            Joint.RIGHT_SHOULDER, Joint.LEFT_SHOULDER, Joint.RIGHT_ELBOW, Joint.LEFT_ELBOW, Joint.RIGHT_WRIST, Joint.LEFT_WRIST,
            Joint.RIGHT_HIP, Joint.LEFT_HIP, Joint.RIGHT_KNEE, Joint.LEFT_KNEE, Joint.RIGHT_ANKLE, Joint.LEFT_ANKLE,
        )
        return order.withIndex().associate { (i, joint) -> joint to (v[2 * i] to v[2 * i + 1]) } + (Joint.NOSE to nose)
    }

    /** @param kneesIn pixels each knee falls inward at the bottom */
    private fun lifter(depth: Float, timeMs: Long, kneesIn: Float = 0f): Pose = Pose(
        Joint.entries.map { joint ->
            val a = standing[joint]
            val b = squatting[joint]
            if (a == null || b == null) return@map Keypoint(0f, 0f, 0f)
            val inward = when (joint) {
                Joint.RIGHT_KNEE -> kneesIn * depth
                Joint.LEFT_KNEE -> -kneesIn * depth
                else -> 0f
            }
            Keypoint(a.first + (b.first - a.first) * depth + inward, a.second + (b.second - a.second) * depth, 0.9f)
        },
        480, 640, timeMs,
    )

    // --- The screen ---------------------------------------------------------------------------

    private inner class Coach(exercise: ExerciseType = ExerciseType.SQUAT, landscape: Boolean = false, spot: String? = null) {
        private val controller = Robolectric.buildActivity(
            MainActivity::class.java,
            android.content.Intent(app, MainActivity::class.java).putExtra(MainActivity.EXTRA_EXERCISE, exercise.name).putExtra(MainActivity.EXTRA_SPOT, spot),
        ).setup()
        val activity: MainActivity = controller.get()
        val spotter = spot?.let { Spotter(exercise, SpotJson.read(it).getValue(exercise)) }
        private val root: CoachLayout = activity.findViewById(R.id.root)
        private val wide = if (landscape) 2745 else 1236
        private val tall = if (landscape) 1236 else 2745

        init {
            root.insets = if (landscape) Rect(96, 0, 0, 72) else Rect(0, 96, 0, 72)
            activity.findViewById<OverlayView>(R.id.overlay).clearTop = (if (landscape) 62 else 94) * 3f
        }

        fun <T : View> view(id: Int): T = activity.findViewById(id)
        fun text(id: Int) = view<TextView>(id).text.toString()
        val cue get() = view<FitTextView>(R.id.cueHead).text
        val mark get() = view<GradeMarkView>(R.id.cueMark).grade
        val count get() = view<CountView>(R.id.repCount).value
        fun shows(id: Int) = view<View>(id).isShown

        /** Plays the frames of a set into the screen, as the pipeline would. */
        fun play(sim: Simulation, frames: Int, pose: (Int, Long) -> Pose) = repeat(frames) { i ->
            lateinit var seen: Pose
            val judged = sim.frame { t -> pose(i, t).also { seen = it } }
            val feedback = spotter?.watch(seen, judged) ?: judged
            feedback.completedRep?.let { activity.showVerdict(feedback.exercise, it, RepMotion.EMPTY, feedback.spot) }
            activity.showFrame(PosePipeline.Frame(seen, feedback, 8f, 30f, null))
            ShadowLooper.idleMainLooper(33, java.util.concurrent.TimeUnit.MILLISECONDS)
        }

        /** @param after frames standing after the rep */
        fun squat(sim: Simulation, depth: Float = 1f, frames: Int = 84, kneesIn: Float = 0f, after: Int = 6) {
            play(sim, frames) { i, t -> lifter(depth * (0.5f - 0.5f * kotlin.math.cos(2 * Math.PI * i / (frames - 1)).toFloat()), t, kneesIn) }
            play(sim, after) { _, t -> lifter(0f, t) }
        }

        /** A heavy rep: down in 40 frames, and up in [up]. */
        fun heavy(sim: Simulation, up: Int, depth: Float = 1f) {
            sink(sim, depth)
            play(sim, up) { i, t -> lifter(depth * (0.5f + 0.5f * kotlin.math.cos(Math.PI * i / (up - 1)).toFloat()), t) }
            play(sim, 14) { _, t -> lifter(0f, t) }
        }

        fun sink(sim: Simulation, depth: Float = 1f) = play(sim, 40) { i, t -> lifter(depth * (0.5f - 0.5f * kotlin.math.cos(Math.PI * i / 39).toFloat()), t) }

        fun draw(name: String, scene: String? = null) {
            val picture = view<FrameLayout>(R.id.picture)
            val behind = scene?.let {
                ImageView(activity).apply {
                    setImageBitmap(BitmapFactory.decodeStream(javaClass.classLoader!!.getResourceAsStream("coach_$it.webp")))
                    scaleType = ImageView.ScaleType.FIT_CENTER
                }
            }
            behind?.let { picture.addView(it, 1, FrameLayout.LayoutParams(-1, -1)) }
            save(root, name, wide, tall)
            behind?.let(picture::removeView)
        }
    }

    private fun save(view: View, name: String, widthPx: Int = 1236, heightPx: Int? = null) {
        val height = if (heightPx == null) {
            View.MeasureSpec.makeMeasureSpec(0, View.MeasureSpec.UNSPECIFIED)
        } else {
            View.MeasureSpec.makeMeasureSpec(heightPx, View.MeasureSpec.EXACTLY)
        }
        view.measure(View.MeasureSpec.makeMeasureSpec(widthPx, View.MeasureSpec.EXACTLY), height)
        view.layout(0, 0, view.measuredWidth, view.measuredHeight)
        val bitmap = Bitmap.createBitmap(view.measuredWidth, view.measuredHeight.coerceAtLeast(1), Bitmap.Config.ARGB_8888)
        val canvas = Canvas(bitmap)
        canvas.drawColor(0xFF15191B.toInt())
        view.draw(canvas)
        val dir = File("build/renders").apply { mkdirs() }
        FileOutputStream(File(dir, "$name.png")).use { bitmap.compress(Bitmap.CompressFormat.PNG, 100, it) }
    }

    private val nobody = Pose(List(Joint.COUNT) { Keypoint(0f, 0f, 0f) }, 480, 640, 0)

    @Test
    @Config(qualifiers = "w360dp-h640dp-xxhdpi")
    fun `a short phone still has room for the number and the cue`() {
        val coach = Coach()
        val root = coach.view<CoachLayout>(R.id.root)
        val sim = Simulation(SquatAnalyzer())
        coach.play(sim, 20) { _, t -> lifter(0f, t) }
        repeat(11) { coach.squat(sim) }
        coach.squat(sim, depth = 0.72f)
        save(root, "coach_short", 1080, 1920)
        assertEquals(11, coach.count)
        assertTrue(coach.view<View>(R.id.repCount).height > 240)
        assertTrue(coach.view<View>(R.id.cueHead).height > 0)
    }

    // --- What it does -------------------------------------------------------------------------

    @Test
    fun `it says how to stand until somebody is in place, then counts`() {
        val coach = Coach()
        val sim = Simulation(SquatAnalyzer())
        coach.play(sim, 60) { _, _ -> nobody }
        assertTrue(coach.shows(R.id.setup))
        assertFalse(coach.shows(R.id.live))
        assertEquals("Step into the frame", coach.text(R.id.setupTitle))
        assertEquals("Back", coach.text(R.id.finishButton))
        coach.draw("coach_1_nobody", "stand")

        coach.play(sim, 20) { _, t -> lifter(0f, t) }
        assertTrue(coach.shows(R.id.live))
        assertFalse(coach.shows(R.id.setup))
        assertEquals("Ready", coach.cue)
        assertEquals("Squat down", coach.text(R.id.cueTail))
        assertEquals(0, coach.count)
        coach.draw("coach_2_ready", "stand")
    }

    @Test
    fun `a set is counted, scored and drawn rep by rep`() {
        val coach = Coach()
        val sim = Simulation(SquatAnalyzer())
        coach.play(sim, 20) { _, t -> lifter(0f, t) }
        coach.squat(sim, after = 1)
        assertEquals("Clean", coach.cue)
        assertEquals(Grade.ON_TARGET, coach.mark)
        coach.draw("coach_4_clean", "stand")
        repeat(3) { coach.squat(sim) }
        coach.squat(sim, depth = 0.72f)
        assertEquals("Too shallow", coach.cue)
        assertEquals("Thighs down to parallel", coach.text(R.id.cueTail))
        assertEquals(Grade.FIX, coach.mark)
        assertEquals(4, coach.count)
        assertEquals(5, WorkoutLog.reps.size)
        assertEquals("Finish set", coach.text(R.id.finishButton))
        coach.draw("coach_5_shallow", "stand")

        coach.squat(sim)
        coach.play(sim, 42) { i, t -> lifter(0.5f - 0.5f * kotlin.math.cos(Math.PI * i / 41).toFloat(), t) }
        ShadowLooper.idleMainLooper(2, java.util.concurrent.TimeUnit.SECONDS)
        coach.play(sim, 1) { _, t -> lifter(1f, t) }
        assertEquals("Good depth", coach.cue)
        assertEquals(null, coach.mark)
        coach.draw("coach_3_bottom", "squat")

        val score = WorkoutLog.reps.map { it.score }.average()
        assertEquals("Set score ${Math.round(score)}", coach.text(R.id.setScore))
        coach.activity.restartSet()
        assertEquals("", coach.text(R.id.setScore))
        assertEquals(0, coach.count)
        assertTrue(WorkoutLog.reps.isEmpty())
        assertEquals("Back", coach.text(R.id.finishButton))
    }

    // --- The spotter --------------------------------------------------------------------------

    private fun spotting(name: String = "Barbell", second: String = "Smith machine", height: Int = 180, load: Double = 82.5) =
        """{"heightCm":$height,"reserve":2,"sets":{"SQUAT":{"chosen":0,"lifts":[
        {"id":"back_squat","name":"$name","load":$load,"step":2.5,"least":20,"reps":10,"best":115},{"id":"smith_squat","name":"$second","load":60,"step":5,"least":15,"reps":10}]}}}"""

    @Test
    fun `the weight is asked before a heavy set and can be changed`() {
        val coach = Coach(spot = spotting())
        val sim = Simulation(SquatAnalyzer())
        coach.play(sim, 60) { _, _ -> nobody }
        assertTrue(coach.shows(R.id.loadRow))
        coach.draw("spot_1_nobody", "stand")
        coach.play(sim, 20) { _, t -> lifter(0f, t) }
        assertEquals("82.5 kg", coach.text(R.id.loadValue))
        assertEquals("Barbell", coach.text(R.id.liftName))
        assertEquals("Ready", coach.cue)
        coach.draw("spot_2_ready", "stand")
        coach.view<View>(R.id.loadMore).performClick()
        assertEquals("85 kg", coach.text(R.id.loadValue))
        coach.view<View>(R.id.liftName).performClick()
        assertEquals("Smith machine" to "60 kg", coach.text(R.id.liftName) to coach.text(R.id.loadValue))
        repeat(9) { coach.view<View>(R.id.loadLess).performClick() }
        assertEquals("15 kg", coach.text(R.id.loadValue))
        coach.view<View>(R.id.loadLess).performClick()
        assertEquals("No weight", coach.text(R.id.loadValue))
        coach.view<View>(R.id.loadMore).performClick()
        assertEquals("15 kg", coach.text(R.id.loadValue))
        coach.heavy(sim, 24)
        assertFalse(coach.shows(R.id.loadRow))
        assertTrue(coach.shows(R.id.repStrip))
        coach.activity.restartSet()
        coach.play(sim, 5) { _, t -> lifter(0f, t) }
        assertTrue(coach.shows(R.id.loadRow))
        assertFalse(coach.shows(R.id.repStrip))
    }

    @Test
    fun `a slowing set is counted down on the screen`() {
        val coach = Coach(spot = spotting())
        val sim = Simulation(SquatAnalyzer())
        coach.play(sim, 20) { _, t -> lifter(0f, t) }
        var up = 24f
        val heads = ArrayList<String>()
        while ("Rack it" !in heads && heads.size < 12) {
            coach.heavy(sim, up.toInt())
            heads += coach.cue
            if (heads.size == 3) coach.draw("spot_3_third", "stand")
            if (coach.cue == "One more") coach.draw("spot_4_one_more", "stand")
            up *= 1.13f
        }
        coach.draw("spot_5_rack", "stand")
        assertEquals("$heads", "Rack it", heads.last())
        assertTrue("$heads", "One more" in heads || "Two more" in heads)
        assertTrue(WorkoutLog.spot!!.speeds.size == heads.size)
        assertEquals(82.5f, WorkoutLog.spotSetup!!.lift!!.load)
    }

    @Test
    fun `a lift that hangs shows it, and one that fails too`() {
        val coach = Coach(spot = spotting())
        val sim = Simulation(SquatAnalyzer())
        coach.play(sim, 20) { _, t -> lifter(0f, t) }
        coach.heavy(sim, 30)
        coach.heavy(sim, 38)
        coach.heavy(sim, 46)
        coach.sink(sim)
        coach.play(sim, 30) { i, t -> lifter(1f - 0.45f * i / 29, t) }
        coach.draw("spot_6_lifting", "squat")
        coach.play(sim, 60) { _, t -> lifter(0.55f, t) }
        assertEquals("Push!", coach.cue)
        coach.draw("spot_7_push", "squat")
        coach.play(sim, 20) { i, t -> lifter(0.55f + 0.45f * i / 19, t) }
        assertEquals("Let it down safely", coach.cue)
        assertEquals("None left", coach.text(R.id.setScore))
        coach.draw("spot_8_down", "squat")
        assertTrue(WorkoutLog.spot!!.failed)
    }

    @Test
    fun `the spotter speaks the language of the app`() {
        for ((language, names) in listOf("de" to ("Langhantel" to "x"), "fr" to ("Barre guidée" to "x"), "ar" to ("بار" to "x"))) {
            CoachLanguage.set(app, language)
            WorkoutLog.clear(ExerciseType.SQUAT)
            val coach = Coach(spot = spotting(names.first, names.second, height = 0))
            val sim = Simulation(SquatAnalyzer())
            coach.play(sim, 20) { _, t -> lifter(0f, t) }
            coach.draw("spot_${language}_1", "stand")
            coach.heavy(sim, 24); coach.heavy(sim, 30); coach.heavy(sim, 40)
            coach.draw("spot_${language}_2", "stand")
        }
    }

    @Test
    @Config(qualifiers = "w360dp-h640dp-xxhdpi")
    fun `the weight fits a short phone`() {
        val coach = Coach(spot = spotting("Smith machine"))
        val sim = Simulation(SquatAnalyzer())
        coach.play(sim, 20) { _, t -> lifter(0f, t) }
        save(coach.view(R.id.root), "spot_short", 1080, 1920)
        assertTrue(coach.view<View>(R.id.loadRow).height > 150)
        assertTrue(coach.view<View>(R.id.cueHead).height > 0)
    }

    @Test
    @Config(qualifiers = "w915dp-h412dp-land-xxhdpi")
    fun `the weight fits a phone on its side`() {
        val coach = Coach(landscape = true, spot = spotting())
        val sim = Simulation(SquatAnalyzer())
        coach.play(sim, 20) { _, t -> lifter(0f, t) }
        coach.draw("spot_land_1", "stand")
        repeat(3) { coach.heavy(sim, 30) }
        coach.draw("spot_land_2", "stand")
    }

    @Test
    fun `a fault is shown on the body while it happens`() {
        val coach = Coach()
        val sim = Simulation(SquatAnalyzer())
        coach.play(sim, 20) { _, t -> lifter(0f, t) }
        coach.play(sim, 40) { i, t -> lifter(0.5f - 0.5f * kotlin.math.cos(Math.PI * i / 39).toFloat(), t, kneesIn = 44f) }
        assertEquals("Knees caving in", coach.cue)
        assertEquals("Push them out", coach.text(R.id.cueTail))
        assertEquals(Grade.FIX, coach.mark)
        coach.draw("coach_6_knees", "squat")
    }

    @Test
    fun `a hold is timed`() {
        val coach = Coach(ExerciseType.PLANK)
        val sim = Simulation(PlankAnalyzer())
        coach.play(sim, 30 * 22) { _, t -> Figures.pushUpSide(170f, t) }
        assertTrue(coach.count in 20..24)
        assertEquals(Grade.ON_TARGET, coach.mark)
        assertEquals("seconds held", coach.text(R.id.repUnit))
        assertEquals("a hold leaves no set to hand over", "Back", coach.text(R.id.finishButton))
        coach.draw("coach_7_plank")
    }

    @Test
    fun `an exercise without a line in the picture gets the rail`() {
        val coach = Coach(ExerciseType.PUSH_UP)
        val sim = Simulation(PushUpAnalyzer())
        coach.play(sim, 20) { _, t -> Figures.pushUpSide(172f, t) }
        coach.play(sim, 30) { i, t -> Figures.pushUpSide(172f - 1.8f * i, t) }
        coach.draw("coach_8_pushup")
        assertEquals("Down", coach.cue)
    }

    @Test
    fun `it speaks the language of the app`() {
        val expected = mapOf(
            "de" to listOf("Geh ins Bild", "Bereit", "Sauber", "saubere Wdh.", "Satz beenden"),
            "fr" to listOf("Entrez dans l’image", "Prêt", "Propre", "répétitions propres", "Terminer la série"),
            "ar" to listOf("ادخل في الصورة", "جاهز", "سليم", "تكرارات سليمة", "إنهاء المجموعة"),
        )
        for ((language, words) in expected) {
            CoachLanguage.set(app, language)
            WorkoutLog.clear(ExerciseType.SQUAT)
            val coach = Coach()
            val sim = Simulation(SquatAnalyzer())
            coach.play(sim, 60) { _, _ -> nobody }
            assertEquals(words[0], coach.text(R.id.setupTitle))
            coach.draw("coach_${language}_1", "stand")
            coach.play(sim, 20) { _, t -> lifter(0f, t) }
            assertEquals(words[1], coach.cue)
            coach.squat(sim)
            assertEquals(words[2], coach.cue)
            assertEquals(words[3], coach.text(R.id.repUnit))
            assertEquals(words[4], coach.text(R.id.finishButton))
            coach.squat(sim, depth = 0.72f)
            coach.draw("coach_${language}_2", "stand")
            assertEquals(if (language == "ar") View.LAYOUT_DIRECTION_RTL else View.LAYOUT_DIRECTION_LTR, coach.view<View>(R.id.board).layoutDirection)
        }
    }

    @Test
    @Config(qualifiers = "w915dp-h412dp-land-xxhdpi")
    fun `on its side the board stands beside the picture`() {
        val coach = Coach(landscape = true)
        val sim = Simulation(SquatAnalyzer())
        coach.play(sim, 60) { _, _ -> nobody }
        coach.draw("coach_land_1", "stand")
        coach.play(sim, 20) { _, t -> lifter(0f, t) }
        repeat(2) { coach.squat(sim) }
        coach.draw("coach_land_2", "stand")
        val board = coach.view<View>(R.id.board)
        assertEquals(coach.view<View>(R.id.picture).width, board.left)
        assertTrue(coach.view<View>(R.id.finishButton).height > 0)
    }

    @Test
    fun `an exercise is chosen from pictures, and the set starts anew`() {
        val coach = Coach()
        coach.squat(Simulation(SquatAnalyzer()).also { sim -> coach.play(sim, 20) { _, t -> lifter(0f, t) } })
        assertEquals(1, WorkoutLog.reps.size)
        val dialog = showExerciseSheet(coach.activity, ExerciseType.SQUAT) {}
        val grid = dialog.findViewById<GridLayout>(R.id.exerciseGrid)!!
        assertEquals(ExerciseType.entries.size, grid.childCount)
        assertTrue(grid.getChildAt(0).isSelected)
        save(dialog.findViewById(R.id.exerciseSheet)!!, "coach_sheet_exercises")
        dialog.dismiss()

        coach.view<View>(R.id.exerciseLabel).performClick()
        ShadowLooper.idleMainLooper()
        val open = org.robolectric.shadows.ShadowDialog.getLatestDialog()
        open.findViewById<GridLayout>(R.id.exerciseGrid).getChildAt(ExerciseType.LUNGE.ordinal).performClick()
        assertEquals("Lunge", coach.text(R.id.exerciseLabel))
        assertEquals(ExerciseType.LUNGE, WorkoutLog.exercise)
        assertTrue(WorkoutLog.reps.isEmpty())
        assertTrue(coach.shows(R.id.setup))
    }

    @Test
    fun `the processors are out of the way, in a sheet that can also start the set again`() {
        val coach = Coach()
        val shown = (coach.view<ViewGroup>(R.id.root)).descendants.filterIsInstance<TextView>().map { it.text.toString() }.toList()
        assertTrue(shown.none { "CPU" in it || "NPU" in it || "fps" in it })
        coach.squat(Simulation(SquatAnalyzer()).also { sim -> coach.play(sim, 20) { _, t -> lifter(0f, t) } })
        coach.activity.openEngineSheet()
        val dialog = org.robolectric.shadows.ShadowDialog.getLatestDialog()
        assertNotNull(dialog.findViewById(R.id.computeNpu))
        save(dialog.findViewById(R.id.engineSheet), "coach_sheet_engine")
        dialog.findViewById<View>(R.id.resetButton).performClick()
        assertTrue(WorkoutLog.reps.isEmpty())
        assertFalse(dialog.isShowing)
    }

    @Test
    fun `it asks for the camera in plain words`() {
        val coach = Coach()
        coach.view<View>(R.id.permissionPanel).visibility = View.VISIBLE
        coach.draw("coach_permission")
        assertEquals("Allow camera", coach.text(R.id.allowCamera))
        coach.view<View>(R.id.leaveButton).performClick()
        assertTrue(coach.activity.isFinishing)
    }
}
