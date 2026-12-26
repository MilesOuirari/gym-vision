package com.gymassistant.ui

import android.Manifest
import android.content.Context
import android.content.pm.PackageManager
import android.graphics.Rect
import android.os.Bundle
import android.os.SystemClock
import android.util.Log
import android.util.Size
import android.view.View
import android.view.WindowManager
import android.widget.ImageButton
import android.widget.ImageView
import android.widget.TextView
import androidx.activity.enableEdgeToEdge
import androidx.activity.result.contract.ActivityResultContracts
import androidx.activity.viewModels
import androidx.appcompat.app.AppCompatActivity
import androidx.camera.core.CameraSelector
import androidx.camera.core.ImageAnalysis
import androidx.camera.core.Preview
import androidx.camera.core.resolutionselector.AspectRatioStrategy
import androidx.camera.core.resolutionselector.ResolutionSelector
import androidx.camera.core.resolutionselector.ResolutionStrategy
import androidx.camera.lifecycle.ProcessCameraProvider
import androidx.camera.view.PreviewView
import androidx.core.content.ContextCompat
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat
import com.gymassistant.R
import com.gymassistant.exercise.CoachWords
import com.gymassistant.exercise.ExerciseType
import com.gymassistant.exercise.Feedback
import com.gymassistant.exercise.Grade
import com.gymassistant.exercise.RepResult
import com.gymassistant.exercise.Stage
import com.gymassistant.inference.PosePipeline
import java.util.concurrent.atomic.AtomicReference
import kotlin.math.roundToInt

/**
 * The camera coach. It is used from three metres away, so during a set it shows the picture, one
 * number and one cue; everything else waits behind the two buttons at the top.
 */
class MainActivity : AppCompatActivity(), PosePipeline.Listener {

    private val viewModel: MainViewModel by viewModels()
    private val pipeline get() = viewModel.pipeline

    private lateinit var preview: PreviewView
    private lateinit var overlay: OverlayView
    private lateinit var exerciseLabel: TextView
    private lateinit var setup: View
    private lateinit var setupTitle: TextView
    private lateinit var setupDetail: TextView
    private lateinit var live: View
    private lateinit var repCount: CountView
    private lateinit var cueMark: GradeMarkView
    private lateinit var cueHead: FitTextView
    private lateinit var cueTail: TextView
    private lateinit var setLine: View
    private lateinit var repUnit: TextView
    private lateinit var setScore: TextView
    private lateinit var repStrip: RepStripView
    private lateinit var finishButton: TextView
    private lateinit var voiceButton: ImageButton
    private lateinit var permissionPanel: View

    private val pendingFrame = AtomicReference<PosePipeline.Frame?>()
    private val drawPendingFrame = Runnable { pendingFrame.getAndSet(null)?.let(::showFrame) }

    private var language = "en"
    private val voice by lazy { CoachVoice(this) {} }
    private var engineSheet: EngineSheet? = null

    /** The verdict on the last rep stays on screen until this time, over the live guidance. */
    private var verdictUntilMs = 0L
    private var verdict: Cue? = null

    /** When the person was last in place; the set stays on screen through a moment's loss. */
    private var inPlaceAtMs = 0L

    /** One thing to do: a word to read from afar, the rest of it, and how good or bad it is. */
    private data class Cue(val head: String, val tail: String, val grade: Grade?)

    private val cameraPermission = registerForActivityResult(ActivityResultContracts.RequestPermission()) { granted ->
        if (granted) startCamera() else askForCamera()
    }

    override fun attachBaseContext(base: Context) = super.attachBaseContext(CoachLanguage.wrap(base))

    override fun onCreate(savedInstanceState: Bundle?) {
        enableEdgeToEdge()
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_main)
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        language = CoachLanguage.of(this)

        preview = findViewById(R.id.preview)
        overlay = findViewById(R.id.overlay)
        exerciseLabel = findViewById(R.id.exerciseLabel)
        setup = findViewById(R.id.setup)
        setupTitle = findViewById(R.id.setupTitle)
        setupDetail = findViewById(R.id.setupDetail)
        live = findViewById(R.id.live)
        repCount = findViewById(R.id.repCount)
        cueMark = findViewById(R.id.cueMark)
        cueHead = findViewById(R.id.cueHead)
        cueTail = findViewById(R.id.cueTail)
        setLine = findViewById(R.id.setLine)
        repUnit = findViewById(R.id.repUnit)
        setScore = findViewById(R.id.setScore)
        repStrip = findViewById(R.id.repStrip)
        finishButton = findViewById(R.id.finishButton)
        voiceButton = findViewById(R.id.voiceButton)
        permissionPanel = findViewById(R.id.permissionPanel)

        val root = findViewById<CoachLayout>(R.id.root)
        val density = resources.displayMetrics.density
        overlay.clearTop = 62 * density
        ViewCompat.setOnApplyWindowInsetsListener(root) { _, insets ->
            val bars = insets.getInsets(WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout())
            root.insets = Rect(bars.left, bars.top, bars.right, bars.bottom)
            overlay.clearTop = bars.top + 62 * density
            WindowInsetsCompat.CONSUMED
        }

        // The web interface opens this screen for one exercise.
        if (savedInstanceState == null) {
            intent.getStringExtra(EXTRA_EXERCISE)?.let { name ->
                val type = NativeBridge.exerciseNamed(name)
                if (type == null) {
                    Log.w(TAG, "Unknown exercise \"$name\"; keeping ${pipeline.exercise.name}")
                } else if (type != pipeline.exercise) {
                    pipeline.exercise = type
                    WorkoutLog.clear(type)
                }
            }
        }

        setUpButtons()
        showExercise(pipeline.exercise)
        if (hasCameraPermission()) startCamera() else cameraPermission.launch(Manifest.permission.CAMERA)
    }

    override fun onStart() {
        super.onStart()
        pipeline.listener = this
        showSet()
        if (hasCameraPermission() && permissionPanel.visibility == View.VISIBLE) startCamera()
    }

    override fun onStop() {
        pipeline.listener = null
        engineSheet?.close()
        voice.hush()
        super.onStop()
    }

    override fun onDestroy() {
        voice.close()
        super.onDestroy()
    }

    // --- Pipeline callbacks (pipeline thread) -------------------------------------------------

    override fun onFrame(frame: PosePipeline.Frame) {
        // The movement of the rep in progress is kept here, on the pipeline's thread, and handed
        // over with the rep when it completes.
        val motion = viewModel.recorder.record(frame.pose, frame.feedback)
        // A finished rep or a spoken phrase must never be skipped, so each is delivered by itself.
        val rep = frame.feedback.completedRep
        if (rep != null || frame.phrase != null) {
            runOnUiThread {
                rep?.let { showVerdict(frame.feedback.exercise, it, motion ?: RepMotion.EMPTY) }
                frame.phrase?.let(::speak)
            }
        }
        // The picture only needs the newest frame; older ones are dropped if the screen falls behind.
        if (pendingFrame.getAndSet(frame) == null) runOnUiThread(drawPendingFrame)
    }

    override fun onEngineState(state: PosePipeline.EngineState) {
        runOnUiThread { engineSheet?.showState(state) }
    }

    // --- Rendering ----------------------------------------------------------------------------

    internal fun showFrame(frame: PosePipeline.Frame) {
        val feedback = frame.feedback
        // A frame still on its way when the exercise was switched is about the old one.
        if (feedback.exercise != pipeline.exercise) return
        overlay.update(frame.pose, feedback, mirrored = viewModel.frontCamera)
        engineSheet?.showFrame(frame)

        val now = SystemClock.elapsedRealtime()
        val waiting = feedback.stage == Stage.NO_PERSON || feedback.stage == Stage.POSITIONING
        if (!waiting) inPlaceAtMs = now
        val begun = WorkoutLog.reps.isNotEmpty() || feedback.bestHoldMs >= 1000
        if (waiting && !begun && now - inPlaceAtMs > LOST_MS) {
            val (head, tail) = CoachWords.split(CoachWords.say(feedback.message, language))
            // Nobody there yet: how to stand the phone and oneself. Someone there: what to change.
            showSetup(
                head,
                if (feedback.stage == Stage.NO_PERSON) {
                    CoachWords.say(feedback.exercise.cameraHint, language) + ". " + getString(R.string.coach_place)
                } else {
                    tail.ifEmpty { CoachWords.say(feedback.exercise.cameraHint, language) + "." }
                },
            )
            return
        }

        showLive()
        if (feedback.exercise.isHold) {
            repCount.value = (feedback.holdMs / 1000).toInt()
            setScore.text = if (feedback.bestHoldMs >= 1000) getString(R.string.coach_best_hold, (feedback.bestHoldMs / 1000).toInt()) else ""
            repStrip.setHold(feedback.holdMs, feedback.bestHoldMs)
        } else {
            repCount.value = feedback.goodReps
        }
        showCue(verdict?.takeIf { now < verdictUntilMs } ?: cueOf(feedback))
    }

    private fun cueOf(feedback: Feedback): Cue {
        val (head, tail) = CoachWords.split(CoachWords.say(feedback.message, language))
        val grade = when {
            feedback.formOk == false -> Grade.FIX
            feedback.formOk == true && feedback.exercise.isHold -> Grade.ON_TARGET
            else -> null
        }
        return Cue(head, tail, grade)
    }

    private fun showCue(cue: Cue) {
        cueMark.grade = cue.grade
        cueHead.text = cue.head
        cueHead.color = CoachStyle.gradeColor(this, cue.grade)
        cueTail.text = cue.tail
        cueHead.roomBelow = if (cue.tail.isEmpty()) 0 else (54 * resources.displayMetrics.density).toInt()
        cueTail.visibility = if (cue.tail.isEmpty()) View.GONE else View.VISIBLE
    }

    private fun showSetup(title: String, detail: String) {
        setup.visibility = View.VISIBLE
        for (view in listOf(live, setLine, repStrip)) view.visibility = View.GONE
        if (setupTitle.text.toString() != title) setupTitle.text = title
        if (setupDetail.text.toString() != detail) setupDetail.text = detail
    }

    private fun showLive() {
        if (live.visibility == View.VISIBLE) return
        setup.visibility = View.GONE
        for (view in listOf(live, setLine, repStrip)) {
            view.visibility = View.VISIBLE
            view.alpha = 0f
            view.animate().alpha(1f).setDuration(240).start()
        }
    }

    internal fun showVerdict(exercise: ExerciseType, rep: RepResult, motion: RepMotion) {
        // A rep that was still on its way here when the exercise was switched belongs to no set.
        if (exercise != pipeline.exercise) return
        WorkoutLog.add(exercise, rep, motion)
        showSet()
        val grade = CoachStyle.gradeOf(rep)
        verdict = if (rep.correct) {
            Cue(getString(R.string.coach_good_rep), getString(R.string.coach_rep_score, rep.score), grade)
        } else {
            val (head, tail) = CoachWords.split(CoachWords.say(rep.faults.first().message, language))
            Cue(head, tail, grade)
        }
        verdictUntilMs = SystemClock.elapsedRealtime() + VERDICT_MS
        overlay.flash(grade)
        verdict?.let(::showCue)
    }

    /** The reps of the set so far and its score. */
    private fun showSet() {
        val reps = if (WorkoutLog.exercise == pipeline.exercise) WorkoutLog.reps else emptyList()
        finishButton.setText(if (reps.isEmpty()) R.string.coach_back else R.string.coach_finish)
        finishButton.setBackgroundResource(if (reps.isEmpty()) R.drawable.pill_quiet else R.drawable.pill_action)
        finishButton.setTextColor(color(if (reps.isEmpty()) R.color.text_primary else R.color.bg))
        if (pipeline.exercise.isHold) return
        repStrip.setReps(reps)
        repCount.value = reps.count { it.correct }
        setScore.text = if (reps.isEmpty()) "" else getString(R.string.coach_score, reps.map { it.score }.average().roundToInt())
    }

    private fun showExercise(type: ExerciseType) {
        exerciseLabel.text = CoachWords.say(type.title, language)
        repUnit.setText(if (type.isHold) R.string.coach_seconds else R.string.coach_clean_reps)
        val figure = ExerciseFigures.of(this, type)
        for (id in listOf(R.id.setupFigure, R.id.permissionFigure)) findViewById<ImageView>(id).setImageBitmap(figure)
        overlay.update(null, null, mirrored = viewModel.frontCamera)
        inPlaceAtMs = 0
        repCount.value = 0
        if (type.isHold) {
            setScore.text = ""
            repStrip.setHold(0, 0)
        }
        showSetup(getString(R.string.coach_getting_ready), getString(R.string.coach_getting_ready_sub))
    }

    private fun speak(phrase: String) {
        if (viewModel.voiceEnabled) voice.say(CoachWords.say(phrase, language), language, now = true)
    }

    // --- Controls -----------------------------------------------------------------------------

    private fun setUpButtons() {
        // Back to the web interface, which picks up the set (see WebActivity).
        for (id in listOf(R.id.finishButton, R.id.closeButton, R.id.leaveButton)) findViewById<View>(id).setOnClickListener { finish() }
        exerciseLabel.setOnClickListener { showExerciseSheet(this, pipeline.exercise, ::switchTo) }
        findViewById<View>(R.id.moreButton).setOnClickListener { openEngineSheet() }
        findViewById<View>(R.id.flipButton).setOnClickListener {
            viewModel.frontCamera = !viewModel.frontCamera
            if (hasCameraPermission()) startCamera()
        }
        showVoiceState()
        voiceButton.setOnClickListener {
            viewModel.voiceEnabled = !viewModel.voiceEnabled
            if (!viewModel.voiceEnabled) voice.hush()
            showVoiceState()
        }
        findViewById<View>(R.id.allowCamera).setOnClickListener { cameraPermission.launch(Manifest.permission.CAMERA) }
    }

    private fun switchTo(type: ExerciseType) {
        if (type == pipeline.exercise) return
        pipeline.exercise = type
        verdictUntilMs = 0
        WorkoutLog.clear(type)
        showExercise(type)
        showSet()
    }

    internal fun openEngineSheet(): EngineSheet = EngineSheet(this, pipeline, ::restartSet).also {
        engineSheet = it
        it.show { engineSheet = null }
    }

    internal fun restartSet() {
        pipeline.requestReset()
        verdictUntilMs = 0
        WorkoutLog.clear(pipeline.exercise)
        showSet()
    }

    private fun showVoiceState() {
        val on = viewModel.voiceEnabled
        voiceButton.setImageResource(if (on) R.drawable.ic_voice_on else R.drawable.ic_voice_off)
        voiceButton.contentDescription = getString(if (on) R.string.coach_voice_on else R.string.coach_voice_off)
    }

    // --- Camera -------------------------------------------------------------------------------

    private fun hasCameraPermission() =
        ContextCompat.checkSelfPermission(this, Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED

    private fun askForCamera() {
        permissionPanel.visibility = View.VISIBLE
    }

    private fun startCamera() {
        permissionPanel.visibility = View.GONE
        val providerFuture = ProcessCameraProvider.getInstance(this)
        providerFuture.addListener({
            try {
                bindCamera(providerFuture.get())
            } catch (e: Exception) {
                Log.e(TAG, "Camera could not be started", e)
                showSetup(getString(R.string.coach_no_camera), getString(R.string.coach_no_camera_sub))
            }
        }, ContextCompat.getMainExecutor(this))
    }

    private fun bindCamera(provider: ProcessCameraProvider) {
        var selector = if (viewModel.frontCamera) CameraSelector.DEFAULT_FRONT_CAMERA else CameraSelector.DEFAULT_BACK_CAMERA
        if (!provider.hasCamera(selector)) {
            // Fall back to whichever camera the device does have.
            viewModel.frontCamera = !viewModel.frontCamera
            selector = if (viewModel.frontCamera) CameraSelector.DEFAULT_FRONT_CAMERA else CameraSelector.DEFAULT_BACK_CAMERA
        }

        // Preview and analysis share the 4:3 sensor image, so skeleton and picture line up.
        val previewUseCase = Preview.Builder()
            .setResolutionSelector(
                ResolutionSelector.Builder()
                    .setAspectRatioStrategy(AspectRatioStrategy.RATIO_4_3_FALLBACK_AUTO_STRATEGY)
                    .build(),
            )
            .build()
        previewUseCase.setSurfaceProvider(preview.surfaceProvider)

        val analysis = ImageAnalysis.Builder()
            .setResolutionSelector(
                ResolutionSelector.Builder()
                    .setAspectRatioStrategy(AspectRatioStrategy.RATIO_4_3_FALLBACK_AUTO_STRATEGY)
                    .setResolutionStrategy(
                        ResolutionStrategy(ANALYSIS_SIZE, ResolutionStrategy.FALLBACK_RULE_CLOSEST_HIGHER_THEN_LOWER),
                    )
                    .build(),
            )
            .setBackpressureStrategy(ImageAnalysis.STRATEGY_KEEP_ONLY_LATEST)
            .setOutputImageFormat(ImageAnalysis.OUTPUT_IMAGE_FORMAT_RGBA_8888)
            .build()
        analysis.setAnalyzer(pipeline.executor) { image -> pipeline.process(image) }

        provider.unbindAll()
        provider.bindToLifecycle(this, selector, previewUseCase, analysis)
    }

    private fun color(id: Int) = ContextCompat.getColor(this, id)

    companion object {
        /** The [ExerciseType] name to start with, e.g. "SQUAT". */
        const val EXTRA_EXERCISE = "com.gymassistant.EXERCISE"

        private const val TAG = "MainActivity"
        private const val VERDICT_MS = 1800L

        /** So long may the person be out of place before the first rep until the instructions return. */
        private const val LOST_MS = 1500L
        private val ANALYSIS_SIZE = Size(640, 480)
    }
}
