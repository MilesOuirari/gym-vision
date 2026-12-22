package com.gymassistant.vision

import java.io.InputStream
import java.nio.ByteBuffer
import java.nio.ByteOrder

/** What a plate weighs and holds, in grams and kcal. */
data class Meal(val grams: Float, val kcal: Float, val protein: Float, val carbs: Float, val fat: Float) {
    fun meanWith(other: Meal) = Meal(
        (grams + other.grams) / 2f, (kcal + other.kcal) / 2f,
        (protein + other.protein) / 2f, (carbs + other.carbs) / 2f, (fat + other.fat) / 2f,
    )
}

/**
 * Weight, energy and macronutrients from what the picture model saw in the five views of
 * [LensGeometry.views]. Several small networks with one hidden layer, trained by
 * tools/lens/train_meal.py on weighed meals; their mean is the estimate.
 */
class MealModel private constructor(
    private val hidden: Int,
    private val members: List<Member>,
) {
    private class Member(val into: FloatArray, val intoBias: FloatArray, val out: FloatArray, val outBias: FloatArray)

    /** @param views the embeddings of the whole scene and of its four quarters, in that order */
    fun estimate(views: List<FloatArray>): Meal {
        val input = input(views)
        val sum = FloatArray(OUTPUTS)
        val inner = FloatArray(hidden)
        for (member in members) {
            for (h in 0 until hidden) {
                var value = member.intoBias[h]
                for (i in input.indices) value += member.into[h * input.size + i] * input[i]
                inner[h] = value.coerceAtLeast(0f)
            }
            for (o in 0 until OUTPUTS) {
                var value = member.outBias[o]
                for (h in 0 until hidden) value += member.out[o * hidden + h] * inner[h]
                sum[o] += value.coerceAtLeast(0f)
            }
        }
        for (o in 0 until OUTPUTS) sum[o] /= members.size.toFloat()
        return Meal(grams = sum[0], kcal = sum[1], protein = sum[2], carbs = sum[3], fat = sum[4])
    }

    companion object {
        private const val OUTPUTS = 5
        private const val VIEWS = 5
        private const val INPUTS = 3 * LabelBank.SIZE

        /** The whole scene, then the mean and the largest of the quarters, number by number. */
        private fun input(views: List<FloatArray>): FloatArray {
            require(views.size == VIEWS) { "${views.size} views instead of $VIEWS" }
            val size = LabelBank.SIZE
            val input = FloatArray(INPUTS)
            for (i in 0 until size) {
                input[i] = views[0][i]
                input[size + i] = (views[1][i] + views[2][i] + views[3][i] + views[4][i]) / 4f
                input[2 * size + i] = maxOf(maxOf(views[1][i], views[2][i]), maxOf(views[3][i], views[4][i]))
            }
            return input
        }

        /** Three little-endian ints (networks, inputs, hidden cells), then the weights as floats. */
        fun read(stream: InputStream): MealModel {
            val bytes = ByteBuffer.wrap(stream.readBytes()).order(ByteOrder.LITTLE_ENDIAN)
            val count = bytes.int
            val inputs = bytes.int
            val hidden = bytes.int
            require(inputs == INPUTS) { "made for $inputs inputs, not $INPUTS" }
            val numbers = bytes.slice().order(ByteOrder.LITTLE_ENDIAN).asFloatBuffer()
            fun next(size: Int) = FloatArray(size).also(numbers::get)
            val members = List(count) { Member(next(inputs * hidden), next(hidden), next(hidden * OUTPUTS), next(OUTPUTS)) }
            require(!numbers.hasRemaining()) { "${numbers.remaining()} numbers too many" }
            return MealModel(hidden, members)
        }
    }
}
