package com.gymassistant.vision

import java.io.File
import java.nio.ByteBuffer
import java.nio.ByteOrder
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class LabelBankTest {
    private fun direction(axis: Int) = FloatArray(LabelBank.SIZE).also { it[axis] = 1f }

    private fun bank(vararg ids: String, bias: (Int) -> Float = { 0f }): LabelBank {
        val rows = ids.indices.flatMap { direction(it).toList() + bias(it) }.toFloatArray()
        return LabelBank(ids.map(::Label), rows)
    }

    @Test
    fun `the name that fits best comes first and all together make one`() {
        val ranked = bank("a", "b", "-wall").rank(listOf(FloatArray(LabelBank.SIZE).also { it[1] = 0.3f; it[0] = 0.28f }))
        assertEquals(listOf("b", "a", "-wall"), ranked.map { it.label.id })
        assertEquals(1f, ranked.map { it.confidence }.sum(), 1e-4f)
        assertTrue(ranked[0].confidence > LabelBank.SURE)
        assertFalse(ranked[2].label.listed)
    }

    @Test
    fun `a bias moves a name up`() {
        val seen = listOf(FloatArray(LabelBank.SIZE).also { it[0] = 0.3f; it[1] = 0.29f })
        assertEquals("a", bank("a", "b").rank(seen).first().label.id)
        assertEquals("b", bank("a", "b") { if (it == 1) 0.02f else 0f }.rank(seen).first().label.id)
    }

    @Test
    fun `a food in one corner of the plate is found`() {
        val views = List(5) { direction(0).also { v -> v[0] = 0.25f } } + direction(1).also { it[1] = 0.3f }
        val bank = bank("rice", "egg")
        assertEquals("rice", bank.rank(views).first().label.id)
        assertEquals("egg", bank.rank(views, anywhere = true).first().label.id)
    }

    /** The tables in the app fit the catalogue the page shows. */
    @Test
    fun `every name in the app is known to the page`() {
        for ((table, data) in listOf("machines" to "equipment", "foods" to "foods")) {
            val folder = File("src/main/assets/lens")
            val labels = File(folder, "$table.txt").readLines().filter { it.isNotBlank() }.map { Label(it.trim()) }
            File(folder, "$table.txt").inputStream().use { ids -> File(folder, "$table.bin").inputStream().use { LabelBank.read(ids, it) } }
            val known = Regex("\"id\"\\s*:\\s*\"([a-z0-9_]+)\"").findAll(File("../web/src/data/$data.json").readText()).map { it.groupValues[1] }.toSet()
            val listed = labels.filter { it.listed }.map { it.id }
            assertEquals(table, emptyList<String>(), listed.filterNot { it in known })
            assertEquals(table, listed.size, listed.toSet().size)
            assertTrue(table, labels.any { !it.listed })
            val floats = ByteBuffer.wrap(File(folder, "$table.bin").readBytes()).order(ByteOrder.LITTLE_ENDIAN).asFloatBuffer()
            while (floats.hasRemaining()) assertTrue(floats.get().isFinite())
        }
    }
}
