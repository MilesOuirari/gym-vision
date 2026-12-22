package com.gymassistant.vision

import java.io.ByteArrayInputStream
import java.io.File
import java.nio.ByteBuffer
import java.nio.ByteOrder
import org.junit.Assert.assertEquals
import org.junit.Assert.assertThrows
import org.junit.Test

class MealModelTest {
    private val size = LabelBank.SIZE

    /** One hidden cell that adds up three inputs; the outputs are multiples of it. */
    private fun file(bias: Float = 0f): ByteArray {
        val inputs = 3 * size
        val numbers = FloatArray(inputs).also { it[0] = 1f; it[size] = 10f; it[2 * size] = 100f }.toList() +
            bias + listOf(1f, 2f, 3f, 4f, -5f) + listOf(0f, 0.5f, 0f, 0f, 0f)
        val bytes = ByteBuffer.allocate(12 + 4 * numbers.size).order(ByteOrder.LITTLE_ENDIAN)
        listOf(1, inputs, 1).forEach(bytes::putInt)
        numbers.forEach(bytes::putFloat)
        return bytes.array()
    }

    private fun view(value: Float) = FloatArray(size).also { it[0] = value }

    @Test
    fun `the whole plate, the mean and the largest quarter go in, and nothing below zero comes out`() {
        val meal = MealModel.read(ByteArrayInputStream(file())).estimate(listOf(2f, 0f, 1f, 3f, 4f).map(::view))
        // 2 + 10 * 2 + 100 * 4
        assertEquals(Meal(grams = 422f, kcal = 844.5f, protein = 1266f, carbs = 1688f, fat = 0f), meal)
        val nothing = MealModel.read(ByteArrayInputStream(file(bias = -1000f))).estimate(List(5) { view(0f) })
        assertEquals(Meal(0f, 0.5f, 0f, 0f, 0f), nothing)
    }

    @Test
    fun `a file of the wrong size is refused`() {
        assertThrows(IllegalArgumentException::class.java) { MealModel.read(ByteArrayInputStream(file() + ByteArray(4))) }
    }

    @Test
    fun `two looks are averaged`() {
        assertEquals(Meal(150f, 250f, 15f, 25f, 6f), Meal(100f, 200f, 10f, 20f, 4f).meanWith(Meal(200f, 300f, 20f, 30f, 8f)))
    }

    /** meal_views.bin, written by tools/lens/train_meal.py: five views of each test dish, then what the trainer estimated. */
    @Test
    fun `the app computes what the trainer computed`() {
        val model = File("src/main/assets/lens/meal.bin").inputStream().use(MealModel::read)
        val numbers = ByteBuffer.wrap(checkNotNull(javaClass.getResourceAsStream("/meal_views.bin")).readBytes()).order(ByteOrder.LITTLE_ENDIAN).asFloatBuffer()
        while (numbers.hasRemaining()) {
            val meal = model.estimate(List(5) { FloatArray(size).also(numbers::get) })
            for (got in listOf(meal.grams, meal.kcal, meal.protein, meal.carbs, meal.fat)) assertEquals(numbers.get(), got, 0.05f)
        }
    }
}
