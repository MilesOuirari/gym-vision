package com.gymassistant.inference

/** The three processors of a Snapdragon that can run the pose model. */
enum class ComputeUnit(val title: String, val hardware: String) {
    CPU("CPU", "Kryo / Oryon cores"),
    GPU("GPU", "Adreno"),
    NPU("NPU", "Hexagon"),
}

/** Exactly where and how an engine runs. */
sealed class ComputeTarget(val unit: ComputeUnit) {
    /** LiteRT's XNNPACK kernels on [threads] CPU threads. */
    data class Cpu(val threads: Int) : ComputeTarget(ComputeUnit.CPU)

    /** LiteRT's OpenCL / OpenGL delegate on the Adreno GPU. */
    data object Gpu : ComputeTarget(ComputeUnit.GPU)

    /** Qualcomm AI Engine Direct (QNN) on the Hexagon Tensor Processor. */
    data object Npu : ComputeTarget(ComputeUnit.NPU)

    val label: String
        get() = when (this) {
            is Cpu -> if (threads == 1) "CPU · 1 thread" else "CPU · $threads threads"
            Gpu -> "GPU · Adreno"
            Npu -> "NPU · Hexagon"
        }
}

enum class ModelSize(val title: String, val inputSize: Int, val fileKey: String) {
    /** Smaller and faster. */
    LIGHTNING("Lightning", 192, "lightning"),

    /** Larger and more accurate; the default, and the heavier load for comparing processors. */
    THUNDER("Thunder", 256, "thunder"),
}

enum class Precision(val title: String, val fileKey: String) {
    /** Floating-point arithmetic, weights stored as float16. */
    FP16("float", "fp16"),

    /** 8-bit integer arithmetic, the native format of the NPU. */
    INT8("int8", "int8"),
}

data class ModelSpec(val size: ModelSize, val precision: Precision) {
    val assetPath: String get() = "models/movenet_${size.fileKey}_${precision.fileKey}.tflite"
    val label: String get() = "MoveNet ${size.title} ${precision.title}"
}

/** How much of the model the NPU is given. */
enum class NpuScope(val description: String) {
    /** The neural network runs on the NPU; turning its heat maps into coordinates stays on the CPU. */
    NETWORK("network on the NPU, joint read-out on the CPU"),

    /** Every operation the NPU runtime accepts. */
    WHOLE("whole model on the NPU"),
}

/**
 * Where the neural network ends inside the MoveNet files.
 *
 * After its last convolutions the model finds the peak of each heat map and looks up the joint
 * coordinates there: index arithmetic on whole numbers. With the whole model on the NPU of a
 * Snapdragon 8 Elite the joints came out 14-22 % of the image away from where the CPU and GPU
 * put them, and that arithmetic is the likely reason, since the NPU works in 8-bit integers
 * and 16-bit floats. The steps cost almost nothing, so they are kept on the CPU.
 *
 * The node numbers belong to the exact model files the build downloads (pinned by checksum in
 * models.gradle.kts); Lightning and Thunder share them. They are every node that no convolution
 * depends on.
 */
object MoveNetGraph {
    fun nodesKeptOnCpu(precision: Precision, scope: NpuScope): IntArray = when (scope) {
        NpuScope.WHOLE -> IntArray(0)
        NpuScope.NETWORK -> when (precision) {
            // 0-1 turn the camera bytes into the model's integers by way of a float.
            Precision.INT8 -> nodes(0..1, 87..99, 104..105, 112..156)
            // 0 turns the camera bytes into floats.
            Precision.FP16 -> nodes(0..0, 218..229, 255..296)
        }
    }

    private fun nodes(vararg ranges: IntRange): IntArray = ranges.flatMap { it }.toIntArray()
}

/** Thrown when a processor cannot run the model on this device; the message is shown to the user. */
class EngineUnavailableException(message: String, cause: Throwable? = null) : Exception(message, cause)
