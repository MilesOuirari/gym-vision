package com.gymassistant.inference

import android.content.Context
import android.content.pm.PackageManager
import android.content.res.AssetFileDescriptor
import android.util.Log
import com.qualcomm.qti.QnnDelegate
import java.io.FileInputStream
import java.io.IOException
import java.nio.ByteBuffer
import java.nio.ByteOrder
import java.nio.channels.FileChannel
import kotlin.math.sqrt
import org.tensorflow.lite.Interpreter

/**
 * A float picture model: numbers in, numbers out, on the Hexagon NPU when it gives the right
 * answer there and on the CPU otherwise.
 *
 * An NPU can accept a model and compute it wrongly. So the first time this version of the app
 * loads a model, the same input goes through the CPU as well, and the NPU is only kept if every
 * output agrees. The verdict is remembered.
 *
 * Create, run and close on one thread.
 */
class VisionModel private constructor(
    private val interpreter: Interpreter,
    private val delegate: AutoCloseable?,
    val target: ComputeTarget,
) : AutoCloseable {
    private val input: ByteBuffer = buffer(interpreter.getInputTensor(0).numBytes())
    private val outputs: Map<Int, ByteBuffer> =
        (0 until interpreter.outputTensorCount).associateWith { buffer(interpreter.getOutputTensor(it).numBytes()) }

    val inputLength: Int = input.capacity() / 4

    /** How long the last [run] took. */
    var lastMs: Float = 0f
        private set

    /** The number of the output whose name contains [name], else of the only one with [length] values. */
    fun output(name: String?, length: Int): Int {
        val all = outputs.keys.filter { interpreter.getOutputTensor(it).numElements() == length }
        return all.firstOrNull { name != null && interpreter.getOutputTensor(it).name().contains(name) }
            ?: all.singleOrNull()
            ?: throw EngineUnavailableException("The model has no output of $length values")
    }

    fun run(values: FloatArray) {
        require(values.size == inputLength) { "Expected $inputLength values, got ${values.size}" }
        input.rewind()
        input.asFloatBuffer().put(values)
        outputs.values.forEach { it.rewind() }
        val start = System.nanoTime()
        interpreter.runForMultipleInputsOutputs(arrayOf<Any>(input), outputs)
        lastMs = (System.nanoTime() - start) / 1_000_000f
    }

    /** Copies an output of the last [run] into [into]. */
    fun read(output: Int, into: FloatArray): FloatArray {
        val source = outputs.getValue(output)
        source.rewind()
        source.asFloatBuffer().get(into)
        return into
    }

    private fun everyOutput(): List<FloatArray> = outputs.map { (index, bytes) -> read(index, FloatArray(bytes.capacity() / 4)) }

    override fun close() {
        interpreter.close()
        runCatching { delegate?.close() }
    }

    companion object {
        private const val TAG = "VisionModel"

        /** Outputs count as the same answer from this cosine similarity up. */
        private const val SAME = 0.99

        private const val RIGHT = "right"
        private const val WRONG = "wrong"

        /** Models the NPU refused, so that they are not tried again until the app restarts. */
        private val npuRefused = java.util.Collections.synchronizedSet(HashSet<String>())

        /**
         * @param asset the model file in the app's assets
         * @param probe an input for comparing the processors, e.g. a real picture
         */
        fun load(context: Context, asset: String, probe: () -> FloatArray, cpuThreads: Int = 4): VisionModel {
            val file = try {
                mapAsset(context, asset)
            } catch (e: Exception) {
                throw EngineUnavailableException("Model file $asset is missing from the app", e)
            }
            val verdicts = context.getSharedPreferences("npu_verdicts", Context.MODE_PRIVATE)
            val key = asset + "@" + context.packageManager.getPackageInfo(context.packageName, 0).lastUpdateTime
            val verdict = verdicts.getString(key, null)
            if (asset !in npuRefused && verdict != WRONG) {
                try {
                    val onNpu = npu(context, file, asset)
                    if (verdict == RIGHT) return onNpu
                    val right = agrees(onNpu, file, probe(), cpuThreads)
                    verdicts.edit().putString(key, if (right) RIGHT else WRONG).apply()
                    if (right) return onNpu
                    onNpu.close()
                    Log.w(TAG, "$asset: the NPU's answer differs from the CPU's; using the CPU")
                } catch (t: Throwable) {
                    // An exception from the delegate, or a LinkageError where there is no Qualcomm runtime.
                    Log.w(TAG, "$asset: not on the NPU", t)
                }
                npuRefused += asset
            }
            return cpu(file, cpuThreads)
        }

        private fun agrees(onNpu: VisionModel, file: ByteBuffer, probe: FloatArray, threads: Int): Boolean {
            onNpu.run(probe)
            return cpu(file, threads).use { reference ->
                reference.run(probe)
                reference.everyOutput().zip(onNpu.everyOutput()).all { (a, b) -> similarity(a, b) >= SAME }
            }
        }

        private fun cpu(file: ByteBuffer, threads: Int): VisionModel {
            val options = Interpreter.Options().setUseXNNPACK(true).setNumThreads(threads)
            return VisionModel(Interpreter(file, options), null, ComputeTarget.Cpu(threads))
        }

        private fun npu(context: Context, file: ByteBuffer, asset: String): VisionModel {
            val delegate = QnnDelegate(
                QnnDelegate.Options().apply {
                    setBackendType(QnnDelegate.Options.BackendType.HTP_BACKEND)
                    setSkelLibraryDir(context.applicationInfo.nativeLibraryDir)
                    setHtpPerformanceMode(QnnDelegate.Options.HtpPerformanceMode.HTP_PERFORMANCE_BURST)
                    setHtpPrecision(QnnDelegate.Options.HtpPrecision.HTP_PRECISION_FP16)
                    // Preparing a big model for the NPU takes seconds; the result is kept for next time.
                    setCacheDir(context.codeCacheDir.absolutePath)
                    setModelToken(asset.substringAfterLast('/').replace('.', '_') + "_" + file.capacity())
                    setLogLevel(QnnDelegate.Options.LogLevel.LOG_LEVEL_WARN)
                },
            )
            try {
                return VisionModel(Interpreter(file, Interpreter.Options().addDelegate(delegate)), delegate, ComputeTarget.Npu)
            } catch (t: Throwable) {
                runCatching { delegate.close() }
                throw t
            }
        }

        /** Cosine similarity; NaN anywhere gives a value that passes no threshold. */
        internal fun similarity(a: FloatArray, b: FloatArray): Double {
            var ab = 0.0
            var aa = 0.0
            var bb = 0.0
            for (i in a.indices) {
                ab += a[i].toDouble() * b[i]
                aa += a[i].toDouble() * a[i]
                bb += b[i].toDouble() * b[i]
            }
            return if (aa == 0.0 && bb == 0.0) 1.0 else ab / sqrt(aa * bb)
        }

        private fun buffer(bytes: Int): ByteBuffer = ByteBuffer.allocateDirect(bytes).order(ByteOrder.nativeOrder())

        /** The package that carries the largest model when it does not come with the app (`-PcameraPack`). */
        private const val PACK = "com.gymassistant.camera"

        /** Opens a model from the app or, failing that, from the package beside it, which has to be signed with the same key. */
        fun open(context: Context, path: String): AssetFileDescriptor = try {
            context.assets.openFd(path)
        } catch (missing: IOException) {
            if (context.packageManager.checkSignatures(context.packageName, PACK) != PackageManager.SIGNATURE_MATCH) throw missing
            context.createPackageContext(PACK, 0).assets.openFd(path)
        }

        private fun mapAsset(context: Context, path: String): ByteBuffer =
            open(context, path).use { descriptor ->
                FileInputStream(descriptor.fileDescriptor).channel.use { channel ->
                    channel.map(FileChannel.MapMode.READ_ONLY, descriptor.startOffset, descriptor.declaredLength)
                }
            }
    }
}
