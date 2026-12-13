package com.gymassistant.inference

import android.content.Context
import android.util.Log
import com.gymassistant.pose.MoveNetDecoder
import com.qualcomm.qti.QnnDelegate
import java.io.FileInputStream
import java.nio.ByteBuffer
import java.nio.ByteOrder
import java.nio.channels.FileChannel
import org.tensorflow.lite.DataType
import org.tensorflow.lite.Interpreter
import org.tensorflow.lite.gpu.GpuDelegate
import org.tensorflow.lite.gpu.GpuDelegateFactory

/**
 * One MoveNet model loaded onto one processor.
 *
 * An engine must be created, run and closed on the same thread: the GPU delegate is bound to
 * the thread that created it.
 */
class PoseEngine private constructor(
    val model: ModelSpec,
    val target: ComputeTarget,
    /** How much of the model the NPU was given; null on the other processors. */
    val npuScope: NpuScope?,
    private val interpreter: Interpreter,
    private val delegate: AutoCloseable?,
) : AutoCloseable {

    val inputSize: Int = model.size.inputSize

    /** RGB bytes, row by row, [inputSize] x [inputSize]. Fill it, then call [run]. */
    val input: ByteBuffer = ByteBuffer.allocateDirect(inputSize * inputSize * 3).order(ByteOrder.nativeOrder())

    private val outputBytes: ByteBuffer =
        ByteBuffer.allocateDirect(MoveNetDecoder.OUTPUT_SIZE * 4).order(ByteOrder.nativeOrder())

    /**
     * Runs the model on [input] and writes the 51 raw values into [output].
     * @return the time the inference took, in nanoseconds
     */
    fun run(output: FloatArray): Long {
        input.rewind()
        outputBytes.rewind()
        val start = System.nanoTime()
        interpreter.run(input, outputBytes)
        val elapsed = System.nanoTime() - start
        outputBytes.rewind()
        outputBytes.asFloatBuffer().get(output, 0, MoveNetDecoder.OUTPUT_SIZE)
        return elapsed
    }

    /**
     * Runs the model on the drawn test figure and compares the joints it finds with where they
     * really are. A GPU or NPU can accept a model and still compute it wrongly; this is how the
     * app notices.
     */
    fun selfCheck(): PoseCheck.Verdict {
        FramePreprocessor().fill(TestFigure.render(inputSize), input)
        val output = FloatArray(MoveNetDecoder.OUTPUT_SIZE)
        run(output)
        return PoseCheck.verify(output, TestFigure.JOINTS)
    }

    override fun close() {
        interpreter.close()
        runCatching { delegate?.close() }
    }

    companion object {
        private const val TAG = "PoseEngine"

        /**
         * @param npuScope how much of the model to hand to the NPU; ignored for other targets
         * @throws EngineUnavailableException if [target] cannot run [model] on this device
         */
        fun create(
            context: Context,
            model: ModelSpec,
            target: ComputeTarget,
            npuScope: NpuScope = NpuScope.NETWORK,
        ): PoseEngine {
            val modelBuffer = try {
                mapAsset(context, model.assetPath)
            } catch (e: Exception) {
                throw EngineUnavailableException("Model file ${model.assetPath} is missing from the app", e)
            }

            val options = Interpreter.Options()
            var delegate: AutoCloseable? = null
            try {
                when (target) {
                    is ComputeTarget.Cpu -> {
                        options.setUseXNNPACK(true)
                        options.setNumThreads(target.threads)
                    }
                    ComputeTarget.Gpu -> {
                        val gpu = GpuDelegate(
                            GpuDelegateFactory.Options()
                                .setInferencePreference(GpuDelegateFactory.Options.INFERENCE_PREFERENCE_SUSTAINED_SPEED)
                                .setPrecisionLossAllowed(true),
                        )
                        delegate = AutoCloseable { gpu.close() }
                        options.addDelegate(gpu)
                    }
                    ComputeTarget.Npu -> {
                        val qnn = QnnDelegate(npuOptions(context, model, npuScope))
                        delegate = qnn
                        options.addDelegate(qnn)
                    }
                }
                val interpreter = Interpreter(modelBuffer, options)
                checkSignature(interpreter, model)
                return PoseEngine(model, target, npuScope.takeIf { target == ComputeTarget.Npu }, interpreter, delegate)
            } catch (t: Throwable) {
                // Covers both a delegate that rejects the model (an exception) and vendor
                // libraries that are not on this device at all (a LinkageError).
                runCatching { delegate?.close() }
                Log.w(TAG, "${target.label} cannot run ${model.label}", t)
                throw EngineUnavailableException(explain(target, t), t)
            }
        }

        private fun npuOptions(context: Context, model: ModelSpec, scope: NpuScope) = QnnDelegate.Options().apply {
            setBackendType(QnnDelegate.Options.BackendType.HTP_BACKEND)
            // The Hexagon processor loads its half of the runtime ("skel" libraries) from here.
            setSkelLibraryDir(context.applicationInfo.nativeLibraryDir)
            setHtpPerformanceMode(QnnDelegate.Options.HtpPerformanceMode.HTP_PERFORMANCE_BURST)
            setHtpPrecision(
                when (model.precision) {
                    Precision.INT8 -> QnnDelegate.Options.HtpPrecision.HTP_PRECISION_QUANTIZED
                    Precision.FP16 -> QnnDelegate.Options.HtpPrecision.HTP_PRECISION_FP16
                },
            )
            setLogLevel(QnnDelegate.Options.LogLevel.LOG_LEVEL_WARN)
            val onCpu = MoveNetGraph.nodesKeptOnCpu(model.precision, scope)
            if (onCpu.isNotEmpty()) setSkipNodeIds(onCpu)
        }

        private fun checkSignature(interpreter: Interpreter, model: ModelSpec) {
            val input = interpreter.getInputTensor(0)
            val size = model.size.inputSize
            val expectedShape = intArrayOf(1, size, size, 3)
            check(input.dataType() == DataType.UINT8 && input.shape().contentEquals(expectedShape)) {
                "Unexpected model input ${input.dataType()} ${input.shape().contentToString()}"
            }
            val output = interpreter.getOutputTensor(0)
            check(output.dataType() == DataType.FLOAT32 && output.numElements() == MoveNetDecoder.OUTPUT_SIZE) {
                "Unexpected model output ${output.dataType()} ${output.shape().contentToString()}"
            }
        }

        private fun mapAsset(context: Context, path: String): ByteBuffer =
            context.assets.openFd(path).use { descriptor ->
                FileInputStream(descriptor.fileDescriptor).channel.use { channel ->
                    channel.map(FileChannel.MapMode.READ_ONLY, descriptor.startOffset, descriptor.declaredLength)
                }
            }

        private fun explain(target: ComputeTarget, cause: Throwable): String {
            val detail = cause.message?.lineSequence()?.firstOrNull()?.take(140)
            return when {
                cause is LinkageError && target == ComputeTarget.Npu ->
                    "No Qualcomm NPU runtime for this device's processor type"
                cause is LinkageError -> "${target.unit.title} runtime library could not be loaded"
                cause is UnsupportedOperationException && target == ComputeTarget.Npu ->
                    "This chip's NPU is not supported by the Qualcomm runtime" + (detail?.let { " ($it)" } ?: "")
                detail != null -> detail
                else -> cause.javaClass.simpleName
            }
        }
    }
}

/** What the Qualcomm runtime reports about this device's NPU, without loading a model. */
object NpuSupport {
    data class Capabilities(val quantized: Boolean, val float16: Boolean)

    /** Null when the Qualcomm runtime cannot be loaded at all (not a Snapdragon, or an emulator). */
    fun query(): Capabilities? = try {
        Capabilities(
            quantized = QnnDelegate.checkCapability(QnnDelegate.Capability.HTP_RUNTIME_QUANTIZED),
            float16 = QnnDelegate.checkCapability(QnnDelegate.Capability.HTP_RUNTIME_FP16),
        )
    } catch (t: Throwable) {
        null
    }
}
