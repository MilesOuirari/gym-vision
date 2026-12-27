package com.gymassistant.inference

import android.content.Context
import android.graphics.Bitmap
import android.os.SystemClock
import android.util.Log
import androidx.camera.core.ImageProxy
import com.gymassistant.exercise.ExerciseAnalyzer
import com.gymassistant.exercise.ExerciseType
import com.gymassistant.exercise.Feedback
import com.gymassistant.exercise.Phrase
import com.gymassistant.exercise.VoiceCoach
import com.gymassistant.pose.BackLine
import com.gymassistant.pose.BackLineReader
import com.gymassistant.pose.CropRegion
import com.gymassistant.pose.MoveNetDecoder
import com.gymassistant.pose.Pose
import com.gymassistant.pose.PoseSmoother
import com.gymassistant.spot.SpotSetup
import com.gymassistant.spot.SpotVoice
import com.gymassistant.spot.Spotter
import java.nio.ByteBuffer
import java.util.concurrent.ExecutorService
import java.util.concurrent.Executors
import java.util.concurrent.atomic.AtomicBoolean

/**
 * Camera frame in, coaching out: preprocess, run the pose model on the chosen processor, smooth
 * the pose and judge the exercise. Everything happens on [executor], one frame at a time.
 */
class PosePipeline(context: Context) {

    /** What the user asked for. Changing it takes effect on the next frame. */
    data class Config(
        val unit: ComputeUnit = ComputeUnit.CPU,
        val cpuThreads: Int = 4,
        val modelSize: ModelSize = ModelSize.THUNDER,
    )

    /** Which processor the model is really on. */
    data class EngineState(
        val requested: ComputeUnit,
        /** Null while loading, or if nothing could be loaded. */
        val target: ComputeTarget?,
        val model: ModelSpec?,
        val loading: Boolean,
        /** Why the requested processor is not the one in use, when that is the case. */
        val problem: String?,
    )

    data class Frame(
        val pose: Pose,
        val feedback: Feedback,
        /** Time the model took on this frame, smoothed. */
        val inferenceMs: Float,
        /** Frames fully processed per second, smoothed. */
        val framesPerSecond: Float,
        /** Something to say aloud, or null. */
        val phrase: Phrase?,
    )

    /** Called on the pipeline's thread, never on the main thread. */
    interface Listener {
        fun onFrame(frame: Frame)
        fun onEngineState(state: EngineState)
    }

    val executor: ExecutorService = Executors.newSingleThreadExecutor { Thread(it, "pose-pipeline") }

    @Volatile var config = Config()
    @Volatile var exercise = ExerciseType.SQUAT
    /** What the spotter knows about the set, by exercise. A changed weight counts from the next frame. */
    @Volatile var spotSetups: Map<ExerciseType, SpotSetup> = emptyMap()
    @Volatile var listener: Listener? = null

    /** The most recent engine state, for a screen that starts listening late. */
    @Volatile var engineState = EngineState(config.unit, null, null, loading = true, problem = null)
        private set

    private val appContext = context.applicationContext
    private val resetRequested = AtomicBoolean(false)

    // Everything below is touched only on the executor thread.
    private var engine: PoseEngine? = null
    private var outlineEngine: OutlineEngine? = null
    private var outlineFailed = false
    /** What to try on the NPU, per model size; narrowed to the arrangement that worked. */
    private val npuPlans = HashMap<ModelSize, List<Attempt>>()
    private val npuFailures = HashMap<ModelSize, String>()
    private var appliedConfig: Config? = null
    private var analyzer: ExerciseAnalyzer = ExerciseAnalyzer.create(exercise)
    private val voiceCoach = VoiceCoach()
    private var spotter: Spotter? = spotterFor(exercise)
    private val spotVoice = SpotVoice()
    private var clockOffsetMs = 0L
    private val smoother = PoseSmoother()
    private val preprocessor = FramePreprocessor()
    private val output = FloatArray(MoveNetDecoder.OUTPUT_SIZE)
    private var crop: CropRegion? = null
    private var cropImageWidth = 0
    private var cropImageHeight = 0
    private var frameBitmap: Bitmap? = null
    private var rowScratch: ByteBuffer? = null
    private var inferenceMs = 0f
    private var frameIntervalMs = 0f
    private var lastFrameAtMs = 0L

    /** Zeroes the rep counts of the current exercise. */
    fun requestReset() = resetRequested.set(true)

    /** Processes one camera frame and closes it. Must be called on [executor]. */
    fun process(image: ImageProxy) {
        try {
            ensureEngine()
            val engine = engine ?: return
            val now = takenAt(image)

            val rotation = image.imageInfo.rotationDegrees
            val (uprightWidth, uprightHeight) = FramePreprocessor.uprightSize(image.width, image.height, rotation)
            if (uprightWidth != cropImageWidth || uprightHeight != cropImageHeight) {
                crop = null
                cropImageWidth = uprightWidth
                cropImageHeight = uprightHeight
            }
            val region = crop ?: CropRegion.full(uprightWidth, uprightHeight)

            val frame = toBitmap(image)
            preprocessor.fill(frame, image.width, image.height, rotation, region, engine.input, engine.inputSize)
            val inferenceNs = engine.run(output)

            val rawPose = MoveNetDecoder.decode(output, region, uprightWidth, uprightHeight, now)
            crop = CropRegion.following(rawPose)
            val smooth = smoother.smooth(rawPose)

            if (analyzer.type != exercise) {
                analyzer = ExerciseAnalyzer.create(exercise)
                spotter = spotterFor(exercise)
                voiceCoach.reset()
                spotVoice.reset()
            }
            if (resetRequested.getAndSet(false)) {
                analyzer.reset()
                spotter?.reset()
                voiceCoach.reset()
                spotVoice.reset()
            }
            val pose = if (analyzer.readsBack) smooth.withBack(backOf(rawPose, frame, image, region)) else smooth
            val judged = analyzer.analyze(pose)
            // The spotter reads the joints as found: smoothing delays them, and more so the slower they move.
            val feedback = spotter?.let {
                spotSetups[judged.exercise]?.let { setup -> it.setup = setup }
                it.watch(rawPose, judged)
            } ?: judged
            val phrase = spotVoice.phraseFor(feedback, now) ?: if (feedback.completedRep != null && feedback.spot != null) null else voiceCoach.phraseFor(feedback, now)?.let { Phrase(it) }

            inferenceMs = smoothed(inferenceMs, inferenceNs / 1_000_000f)
            if (lastFrameAtMs != 0L) frameIntervalMs = smoothed(frameIntervalMs, (now - lastFrameAtMs).toFloat())
            lastFrameAtMs = now
            val fps = if (frameIntervalMs > 0f) 1000f / frameIntervalMs else 0f

            listener?.onFrame(Frame(pose, feedback, inferenceMs, fps, phrase))
        } catch (t: Throwable) {
            Log.e(TAG, "Frame failed", t)
        } finally {
            image.close()
        }
    }

    private fun spotterFor(type: ExerciseType) = if (type in SpotSetup.WATCHED) Spotter(type) else null

    /**
     * When the picture was taken, on the clock of [SystemClock.elapsedRealtime]. A picture reaches this
     * thread a varying time later, which would make a lift look faster or slower than it was.
     */
    private fun takenAt(image: ImageProxy): Long {
        val now = SystemClock.elapsedRealtime()
        val sensorMs = image.imageInfo.timestamp / 1_000_000
        if (sensorMs <= 0) return now
        // Cameras count from different moments: line their clock up with ours, again whenever it jumps.
        val taken = sensorMs + clockOffsetMs
        if (taken > now || now - taken > CLOCK_APART_MS) {
            clockOffsetMs = now - sensorMs
            return now
        }
        return taken
    }

    /** Releases the model. The pipeline cannot be used afterwards. */
    fun shutdown() {
        listener = null
        executor.execute {
            engine?.close()
            engine = null
            outlineEngine?.close()
            outlineEngine = null
        }
        executor.shutdown()
    }

    /** The line of the back in this frame, or null when it cannot be seen. */
    private fun backOf(pose: Pose, frame: Bitmap, image: ImageProxy, region: CropRegion): BackLine? {
        if (outlineFailed) return null
        return try {
            val outlines = outlineEngine ?: OutlineEngine.create(appContext).also {
                outlineEngine = it
                Log.i(TAG, "Body outline on ${it.target.label}")
            }
            val outline = outlines.outline(frame, image.width, image.height, image.imageInfo.rotationDegrees, region)
            BackLineReader.read(outline, region, pose)
        } catch (t: Throwable) {
            // Coaching goes on without the back.
            Log.e(TAG, "Body outline failed", t)
            outlineFailed = true
            null
        }
    }

    private fun ensureEngine() {
        val wanted = config
        if (wanted == appliedConfig) return
        appliedConfig = wanted
        engine?.close()
        engine = null
        publish(EngineState(wanted.unit, null, null, loading = true, problem = null))

        val float = ModelSpec(wanted.modelSize, Precision.FP16)
        val int8 = ModelSpec(wanted.modelSize, Precision.INT8)
        val cpu = Attempt(float, ComputeTarget.Cpu(wanted.cpuThreads))
        val attempts = when (wanted.unit) {
            ComputeUnit.CPU -> listOf(cpu)
            ComputeUnit.GPU -> listOf(Attempt(float, ComputeTarget.Gpu))
            // The NPU is an integer processor first; float models run on it only on newer chips.
            ComputeUnit.NPU -> npuPlans.getOrPut(wanted.modelSize) {
                listOf(
                    Attempt(int8, ComputeTarget.Npu, NpuScope.NETWORK),
                    Attempt(float, ComputeTarget.Npu, NpuScope.NETWORK),
                    Attempt(int8, ComputeTarget.Npu, NpuScope.WHOLE),
                )
            }
        }

        val onNpu = wanted.unit == ComputeUnit.NPU
        var failure: String? = if (onNpu) npuFailures[wanted.modelSize] else null
        for (attempt in attempts) {
            try {
                engine = load(attempt)
                break
            } catch (e: EngineUnavailableException) {
                if (failure == null) failure = e.message
            }
        }
        if (onNpu) {
            // Next time go straight to the arrangement that worked, or straight to the CPU.
            npuPlans[wanted.modelSize] = attempts.filter { it.model == engine?.model && it.npuScope == engine?.npuScope }
            if (engine == null && failure != null) npuFailures[wanted.modelSize] = failure
        }

        var problem: String? = null
        if (engine == null && wanted.unit != ComputeUnit.CPU) {
            problem = "${wanted.unit.title} unavailable: $failure. Running on the CPU instead."
            try {
                engine = load(cpu)
            } catch (e: EngineUnavailableException) {
                problem = "No processor could load the model: ${e.message}"
            }
        } else if (engine == null) {
            problem = "The model could not be loaded: $failure"
        }

        crop = null
        smoother.reset()
        inferenceMs = 0f
        publish(EngineState(wanted.unit, engine?.target, engine?.model, loading = false, problem = problem))
    }

    /**
     * Loads the model and, on the GPU and NPU, makes sure it also computes the right answer:
     * those processors can accept a model and still get it wrong.
     */
    private fun load(attempt: Attempt): PoseEngine {
        val loaded = PoseEngine.create(appContext, attempt.model, attempt.target, attempt.npuScope)
        if (attempt.target is ComputeTarget.Cpu) return loaded
        val verdict = try {
            loaded.selfCheck()
        } catch (t: Throwable) {
            loaded.close()
            throw EngineUnavailableException("it failed while running (${t.message ?: t.javaClass.simpleName})", t)
        }
        if (!verdict.pass) {
            loaded.close()
            Log.w(TAG, "${attempt.target.label} ${attempt.model.label} ${attempt.npuScope}: wrong answer, $verdict")
            throw EngineUnavailableException("it computes the wrong joint positions on this chip")
        }
        return loaded
    }

    private fun publish(state: EngineState) {
        engineState = state
        listener?.onEngineState(state)
    }

    private fun smoothed(previous: Float, sample: Float): Float =
        if (previous == 0f) sample else previous + (sample - previous) * 0.1f

    /** Copies an RGBA camera frame into a bitmap, dropping any padding at the end of each row. */
    private fun toBitmap(image: ImageProxy): Bitmap {
        val width = image.width
        val height = image.height
        var bitmap = frameBitmap
        if (bitmap == null || bitmap.width != width || bitmap.height != height) {
            bitmap = Bitmap.createBitmap(width, height, Bitmap.Config.ARGB_8888)
            frameBitmap = bitmap
        }
        val plane = image.planes[0]
        val source = plane.buffer
        source.rewind()
        val rowBytes = width * 4
        if (plane.rowStride == rowBytes) {
            bitmap.copyPixelsFromBuffer(source)
        } else {
            var packed = rowScratch
            if (packed == null || packed.capacity() != rowBytes * height) {
                packed = ByteBuffer.allocateDirect(rowBytes * height)
                rowScratch = packed
            }
            packed.clear()
            val row = ByteArray(rowBytes)
            for (y in 0 until height) {
                source.position(y * plane.rowStride)
                source.get(row, 0, rowBytes)
                packed.put(row)
            }
            packed.rewind()
            bitmap.copyPixelsFromBuffer(packed)
        }
        return bitmap
    }

    private data class Attempt(
        val model: ModelSpec,
        val target: ComputeTarget,
        val npuScope: NpuScope = NpuScope.NETWORK,
    )

    private companion object {
        const val TAG = "PosePipeline"
        const val CLOCK_APART_MS = 400L
    }
}
