package com.gymassistant.inference

import android.content.Context
import android.graphics.Bitmap
import com.gymassistant.pose.BackLineReader
import com.gymassistant.pose.CropRegion
import java.nio.ByteBuffer
import java.nio.ByteOrder

/** Finds the outline of the body in a camera frame, with the segmentation half of MediaPipe's pose model. */
class OutlineEngine private constructor(private val model: VisionModel) : AutoCloseable {
    private val preprocessor = FramePreprocessor()
    private val bytes = rgbBuffer()
    private val values = FloatArray(LENGTH)
    private val outline = FloatArray(BackLineReader.MAP_SIZE * BackLineReader.MAP_SIZE)
    private val outlineOutput = model.output(null, outline.size)

    val target: ComputeTarget get() = model.target

    /** The outline inside [region], as [BackLineReader.read] takes it. Overwritten by the next call. */
    fun outline(frame: Bitmap, width: Int, height: Int, rotation: Int, region: CropRegion): FloatArray {
        preprocessor.fill(frame, width, height, rotation, region, bytes, BackLineReader.MAP_SIZE)
        model.run(toUnit(bytes, values))
        return model.read(outlineOutput, outline)
    }

    override fun close() = model.close()

    companion object {
        private const val LENGTH = BackLineReader.MAP_SIZE * BackLineReader.MAP_SIZE * 3

        fun create(context: Context): OutlineEngine =
            OutlineEngine(VisionModel.load(context, "models/pose_outline_full.tflite", probe = {
                val bytes = rgbBuffer()
                FramePreprocessor().fill(TestFigure.render(BackLineReader.MAP_SIZE), bytes)
                toUnit(bytes, FloatArray(LENGTH))
            }, cpuThreads = 2))

        private fun rgbBuffer() = ByteBuffer.allocateDirect(LENGTH).order(ByteOrder.nativeOrder())

        /** Bytes 0..255 to numbers 0..1. */
        private fun toUnit(bytes: ByteBuffer, into: FloatArray): FloatArray {
            for (i in into.indices) into[i] = (bytes.get(i).toInt() and 0xFF) / 255f
            return into
        }
    }
}
