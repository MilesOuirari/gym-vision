package com.gymassistant.ui

import android.Manifest
import android.content.Intent
import android.content.pm.PackageManager
import android.content.res.ColorStateList
import android.os.Bundle
import android.os.SystemClock
import android.speech.tts.TextToSpeech
import android.util.Log
import android.util.Size
import android.view.View
import android.view.WindowManager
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
import com.google.android.material.button.MaterialButton
import com.google.android.material.button.MaterialButtonToggleGroup
import com.google.android.material.chip.Chip
import com.google.android.material.chip.ChipDrawable
import com.google.android.material.chip.ChipGroup
import com.gymassistant.R
import com.gymassistant.exercise.ExerciseAnalyzer
import com.gymassistant.exercise.ExerciseType
import com.gymassistant.exercise.RepResult
import com.gymassistant.inference.ComputeUnit
import com.gymassistant.inference.ModelSize
import com.gymassistant.inference.PosePipeline
import com.gymassistant.soc.CpuCore
import com.gymassistant.soc.SocInfo
import java.util.Locale
import java.util.concurrent.Executors
import java.util.concurrent.ScheduledExecutorService
import java.util.concurrent.TimeUnit
import java.util.concurrent.atomic.AtomicReference
import kotlin.math.roundToInt

/** The workout screen: camera, skeleton, rep count, coaching, and the processor switch. */
class MainActivity : AppCompatActivity(), PosePipeline.Listener {

    private val viewModel: MainViewModel by viewModels()
    private val pipeline get() = viewModel.pipeline

    private lateinit var preview: PreviewView
    private lateinit var overlay: OverlayView
    private lateinit var exerciseLabel: TextView
    private lateinit var repCount: TextView
    private lateinit var repUnit: TextView
    private lateinit var repDetail: TextView
    private lateinit var computeBadge: TextView
    private lateinit var statsText: TextView
    private lateinit var message: TextView
    private lateinit var cameraHint: TextView
    private lateinit var engineStatus: TextView
    private lateinit var threadGroup: MaterialButtonToggleGroup
    private lateinit var coreStrip: CoreStripView
    private lateinit var voiceButton: MaterialButton
    private lateinit var permissionPanel: View
    private lateinit var setCard: View
    private lateinit var setScore: TextView
    private lateinit var setSummary: TextView
    private lateinit var repTiles: RepTilesView

    private val pendingFrame = AtomicReference<PosePipeline.Frame?>()
    private val drawPendingFrame = Runnable { pendingFrame.getAndSet(null)?.let(::showFrame) }

    private var cores: List<CpuCore> = emptyList()
    private var coreSampler: ScheduledExecutorService? = null

    private var speech: TextToSpeech? = null
    private var speechReady = false

    /** The verdict on the last rep stays on screen until this time, over the live guidance. */
    private var verdictUntilMs = 0L
    private var verdictText = ""
    private var verdictGood = false

    private val cameraPermission = registerForActivityResult(ActivityResultContracts.RequestPermission()) { granted ->
        if (granted) startCamera() else permissionPanel.visibility = View.VISIBLE
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        enableEdgeToEdge()
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_main)
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)

        val root = findViewById<View>(R.id.root)
        ViewCompat.setOnApplyWindowInsetsListener(root) { view, insets ->
            val bars = insets.getInsets(
                WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout(),
            )
            view.setPadding(bars.left, bars.top, bars.right, bars.bottom)
            WindowInsetsCompat.CONSUMED
        }

        preview = findViewById(R.id.preview)
        overlay = findViewById(R.id.overlay)
        exerciseLabel = findViewById(R.id.exerciseLabel)
        repCount = findViewById(R.id.repCount)
        repUnit = findViewById(R.id.repUnit)
        repDetail = findViewById(R.id.repDetail)
        computeBadge = findViewById(R.id.computeBadge)
        statsText = findViewById(R.id.statsText)
        message = findViewById(R.id.message)
        cameraHint = findViewById(R.id.cameraHint)
        engineStatus = findViewById(R.id.engineStatus)
        threadGroup = findViewById(R.id.threadGroup)
        coreStrip = findViewById(R.id.coreStrip)
        voiceButton = findViewById(R.id.voiceButton)
        permissionPanel = findViewById(R.id.permissionPanel)
        setCard = findViewById(R.id.setCard)
        setScore = findViewById(R.id.setScore)
        setSummary = findViewById(R.id.setSummary)
        repTiles = findViewById(R.id.repTiles)

        cores = SocInfo.cores()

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

        setUpExerciseChips()
        setUpComputeControls()
        setUpButtons()
        showExercise(pipeline.exercise)
        showEngineState(pipeline.engineState)
        setMessage(getString(R.string.app_name), Tone.NEUTRAL)

        speech = TextToSpeech(applicationContext) { status ->
            if (status == TextToSpeech.SUCCESS) {
                speech?.language = Locale.US
                speechReady = true
            }
        }

        if (hasCameraPermission()) startCamera() else cameraPermission.launch(Manifest.permission.CAMERA)
    }

    override fun onStart() {
        super.onStart()
        pipeline.listener = this
        showEngineState(pipeline.engineState)
        showSet()
        if (hasCameraPermission() && permissionPanel.visibility == View.VISIBLE) startCamera()
        startCoreSampler()
    }

    override fun onStop() {
        pipeline.listener = null
        coreSampler?.shutdownNow()
        coreSampler = null
        speech?.stop()
        super.onStop()
    }

    override fun onDestroy() {
        speech?.shutdown()
        speech = null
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
        runOnUiThread { showEngineState(state) }
    }

    // --- Rendering ----------------------------------------------------------------------------

    private fun showFrame(frame: PosePipeline.Frame) {
        val feedback = frame.feedback
        overlay.update(frame.pose, feedback, mirrored = viewModel.frontCamera)

        if (feedback.exercise.isHold) {
            repCount.text = (feedback.holdMs / 1000).toString()
            repUnit.text = "seconds held"
            repDetail.text = if (feedback.bestHoldMs >= 1000) "best ${feedback.bestHoldMs / 1000} s" else ""
            repDetail.setTextColor(color(R.color.text_primary))
        } else {
            repCount.text = feedback.goodReps.toString()
            repUnit.text = "good ${feedback.exercise.repWordPlural}"
            repDetail.text = if (feedback.badReps > 0) "${feedback.badReps} with a fault" else ""
            repDetail.setTextColor(color(R.color.fault))
        }

        val now = SystemClock.elapsedRealtime()
        when {
            now < verdictUntilMs -> setMessage(verdictText, if (verdictGood) Tone.GOOD else Tone.FAULT)
            feedback.formOk == false -> setMessage(feedback.message, Tone.FAULT)
            feedback.formOk == true && feedback.exercise.isHold -> setMessage(feedback.message, Tone.GOOD)
            else -> setMessage(feedback.message, Tone.NEUTRAL)
        }

        statsText.text = String.format(Locale.US, "%.1f ms · %.0f fps", frame.inferenceMs, frame.framesPerSecond)
    }

    private fun showVerdict(exercise: ExerciseType, rep: RepResult, motion: RepMotion) {
        // A rep that was still on its way here when the exercise was switched belongs to no set.
        if (exercise != pipeline.exercise) return
        WorkoutLog.add(exercise, rep, motion)
        showSet()
        verdictGood = rep.correct
        verdictText = if (rep.correct) "✓  Good rep · ${rep.score}" else "✗  ${rep.faults.first().message} · ${rep.score}"
        verdictUntilMs = SystemClock.elapsedRealtime() + VERDICT_MS
        setMessage(verdictText, if (verdictGood) Tone.GOOD else Tone.FAULT)
    }

    /** The score of the set so far and a tile for each of its repetitions. */
    private fun showSet() {
        val reps = if (WorkoutLog.exercise == pipeline.exercise) WorkoutLog.reps else emptyList()
        repTiles.setReps(reps)
        if (reps.isEmpty()) {
            setScore.text = "–"
            setScore.setTextColor(color(R.color.text_primary))
            setSummary.text = "every rep is scored out of 100"
        } else {
            val score = reps.map { it.score }.average().roundToInt()
            setScore.text = score.toString()
            setScore.setTextColor(ScoreColors.text(this, score))
            val exercise = pipeline.exercise
            setSummary.text = "set score · ${exercise.count(reps.size)} · last ${exercise.repWord} ${reps.last().score}"
        }
    }

    private fun showEngineState(state: PosePipeline.EngineState) {
        val target = state.target
        val model = state.model
        computeBadge.text = when {
            state.loading -> "…"
            target != null -> target.unit.title
            else -> "—"
        }
        val trouble = state.problem != null
        computeBadge.backgroundTintList = ColorStateList.valueOf(color(if (trouble) R.color.warn else R.color.info))
        engineStatus.setTextColor(color(if (trouble) R.color.warn else R.color.text_secondary))
        engineStatus.text = when {
            state.loading -> "Loading the model on the ${state.requested.title}…"
            state.problem != null -> state.problem
            target != null && model != null -> "${model.label} on ${target.label}"
            else -> ""
        }
        if (state.loading) statsText.text = ""
    }

    private fun showExercise(type: ExerciseType) {
        exerciseLabel.text = type.title
        cameraHint.text = type.cameraHint
        overlay.phaseNames = ExerciseAnalyzer.create(type).phaseNames
        // A hold is timed, not scored rep by rep.
        setCard.visibility = if (type.isHold) View.GONE else View.VISIBLE
    }

    private enum class Tone { NEUTRAL, GOOD, FAULT }

    private fun setMessage(text: String, tone: Tone) {
        message.text = text
        val (background, foreground) = when (tone) {
            Tone.NEUTRAL -> R.color.neutral_pill to R.color.text_primary
            Tone.GOOD -> R.color.good to R.color.on_good
            Tone.FAULT -> R.color.fault to R.color.on_fault
        }
        message.backgroundTintList = ColorStateList.valueOf(color(background))
        message.setTextColor(color(foreground))
    }

    private fun speak(phrase: String) {
        if (viewModel.voiceEnabled && speechReady) {
            speech?.speak(phrase, TextToSpeech.QUEUE_FLUSH, null, "coach")
        }
    }

    // --- Controls -----------------------------------------------------------------------------

    private fun setUpExerciseChips() {
        val group = findViewById<ChipGroup>(R.id.exerciseChips)
        val idToType = HashMap<Int, ExerciseType>()
        for (type in ExerciseType.entries) {
            val chip = Chip(this).apply {
                id = View.generateViewId()
                setChipDrawable(
                    ChipDrawable.createFromAttributes(
                        this@MainActivity, null, 0, com.google.android.material.R.style.Widget_Material3_Chip_Filter,
                    ),
                )
                text = type.title
                isCheckable = true
            }
            idToType[chip.id] = type
            group.addView(chip)
            if (type == pipeline.exercise) group.check(chip.id)
        }
        group.setOnCheckedStateChangeListener { _, checkedIds ->
            val type = checkedIds.firstOrNull()?.let(idToType::get) ?: return@setOnCheckedStateChangeListener
            if (type != pipeline.exercise) {
                pipeline.exercise = type
                verdictUntilMs = 0
                WorkoutLog.clear(type)
                showExercise(type)
                showSet()
            }
        }
    }

    private fun setUpComputeControls() {
        val computeGroup = findViewById<MaterialButtonToggleGroup>(R.id.computeGroup)
        val modelGroup = findViewById<MaterialButtonToggleGroup>(R.id.modelGroup)
        val config = pipeline.config
        val coreCount = cores.size.coerceAtLeast(1)

        computeGroup.check(
            when (config.unit) {
                ComputeUnit.CPU -> R.id.computeCpu
                ComputeUnit.GPU -> R.id.computeGpu
                ComputeUnit.NPU -> R.id.computeNpu
            },
        )
        threadGroup.check(
            when (config.cpuThreads) {
                1 -> R.id.threads1
                2 -> R.id.threads2
                4 -> R.id.threads4
                else -> R.id.threadsAll
            },
        )
        modelGroup.check(if (config.modelSize == ModelSize.LIGHTNING) R.id.modelLightning else R.id.modelThunder)
        findViewById<MaterialButton>(R.id.threadsAll).text = "All $coreCount"
        setThreadControlsEnabled(config.unit == ComputeUnit.CPU)

        computeGroup.addOnButtonCheckedListener { _, checkedId, isChecked ->
            if (!isChecked) return@addOnButtonCheckedListener
            val unit = when (checkedId) {
                R.id.computeGpu -> ComputeUnit.GPU
                R.id.computeNpu -> ComputeUnit.NPU
                else -> ComputeUnit.CPU
            }
            pipeline.config = pipeline.config.copy(unit = unit)
            setThreadControlsEnabled(unit == ComputeUnit.CPU)
        }
        threadGroup.addOnButtonCheckedListener { _, checkedId, isChecked ->
            if (!isChecked) return@addOnButtonCheckedListener
            val threads = when (checkedId) {
                R.id.threads1 -> 1
                R.id.threads2 -> 2
                R.id.threads4 -> 4
                else -> coreCount
            }
            pipeline.config = pipeline.config.copy(cpuThreads = threads)
        }
        modelGroup.addOnButtonCheckedListener { _, checkedId, isChecked ->
            if (!isChecked) return@addOnButtonCheckedListener
            val size = if (checkedId == R.id.modelLightning) ModelSize.LIGHTNING else ModelSize.THUNDER
            pipeline.config = pipeline.config.copy(modelSize = size)
        }
    }

    /** The thread count only applies to the CPU. */
    private fun setThreadControlsEnabled(enabled: Boolean) {
        for (index in 0 until threadGroup.childCount) threadGroup.getChildAt(index).isEnabled = enabled
    }

    private fun setUpButtons() {
        findViewById<View>(R.id.resetButton).setOnClickListener {
            pipeline.requestReset()
            verdictUntilMs = 0
            WorkoutLog.clear(pipeline.exercise)
            showSet()
        }
        // Back to the web interface, which picks up the set (see WebActivity).
        findViewById<View>(R.id.finishButton).setOnClickListener { finish() }
        findViewById<View>(R.id.reportButton).setOnClickListener {
            startActivity(Intent(this, ReportActivity::class.java))
        }
        findViewById<View>(R.id.flipButton).setOnClickListener {
            viewModel.frontCamera = !viewModel.frontCamera
            if (hasCameraPermission()) startCamera()
        }
        showVoiceState()
        voiceButton.setOnClickListener {
            viewModel.voiceEnabled = !viewModel.voiceEnabled
            if (!viewModel.voiceEnabled) speech?.stop()
            showVoiceState()
        }
        findViewById<View>(R.id.testButton).setOnClickListener {
            startActivity(Intent(this, BenchmarkActivity::class.java))
        }
        findViewById<View>(R.id.allowCamera).setOnClickListener {
            cameraPermission.launch(Manifest.permission.CAMERA)
        }
    }

    private fun showVoiceState() {
        voiceButton.setText(if (viewModel.voiceEnabled) R.string.voice_on else R.string.voice_off)
    }

    // --- Camera -------------------------------------------------------------------------------

    private fun hasCameraPermission() =
        ContextCompat.checkSelfPermission(this, Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED

    private fun startCamera() {
        permissionPanel.visibility = View.GONE
        val providerFuture = ProcessCameraProvider.getInstance(this)
        providerFuture.addListener({
            try {
                bindCamera(providerFuture.get())
            } catch (e: Exception) {
                Log.e(TAG, "Camera could not be started", e)
                setMessage("The camera could not be started", Tone.FAULT)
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

    // --- CPU core display ---------------------------------------------------------------------

    private fun startCoreSampler() {
        if (cores.isEmpty() || coreSampler != null) return
        val sampler = Executors.newSingleThreadScheduledExecutor { Thread(it, "core-sampler") }
        sampler.scheduleWithFixedDelay({
            val current = LongArray(cores.size) { SocInfo.currentKhz(cores[it].index) }
            runOnUiThread { coreStrip.update(cores, current) }
        }, 0, CORE_SAMPLE_MS, TimeUnit.MILLISECONDS)
        coreSampler = sampler
    }

    private fun color(id: Int) = ContextCompat.getColor(this, id)

    companion object {
        /** The [ExerciseType] name to start with, e.g. "SQUAT". */
        const val EXTRA_EXERCISE = "com.gymassistant.EXERCISE"

        private const val TAG = "MainActivity"
        private const val VERDICT_MS = 1800L
        private const val CORE_SAMPLE_MS = 500L
        private val ANALYSIS_SIZE = Size(640, 480)
    }
}
