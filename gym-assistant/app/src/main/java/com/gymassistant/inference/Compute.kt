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

/** Thrown when a processor cannot run the model on this device; the message is shown to the user. */
class EngineUnavailableException(message: String, cause: Throwable? = null) : Exception(message, cause)
