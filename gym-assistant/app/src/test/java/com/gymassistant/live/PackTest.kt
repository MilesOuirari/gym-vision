package com.gymassistant.live

import com.gymassistant.soc.CpuCore
import com.gymassistant.soc.CpuTopology
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class PackTest {
    @Test fun `every file has one published version and a checksum`() {
        for (part in Pack.entries.flatMap { it.parts }) {
            assertTrue(part.url, Regex("https://huggingface\\.co/[\\w-]+/[\\w.-]+/resolve/[0-9a-f]{40}/${Regex.escape(part.name)}").matches(part.url))
            assertTrue(part.sha256, Regex("[0-9a-f]{64}").matches(part.sha256))
            assertTrue(part.size > 100_000_000)
        }
        assertEquals(Pack.entries.size, Pack.entries.map { it.event }.toSet().size)
    }

    @Test fun `phones with little memory are left alone`() {
        assertTrue(Pack.enough(7_400_000_000))
        assertTrue(Pack.enough(11_500_000_000))
        assertFalse(Pack.enough(5_600_000_000))
    }

    @Test fun `small cores do not count`() {
        fun cores(vararg ghz: Double) = ghz.mapIndexed { i, g -> CpuCore(i, (g * 1_000_000).toLong()) }
        assertEquals(8, CpuTopology.strong(cores(3.53, 3.53, 3.53, 3.53, 3.53, 3.53, 4.47, 4.47)))
        assertEquals(4, CpuTopology.strong(cores(1.8, 1.8, 1.8, 1.8, 2.5, 2.5, 2.5, 3.0)))
        assertEquals(4, CpuTopology.strong(cores(0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0)))
        assertEquals(1, CpuTopology.strong(emptyList()))
    }

    @Test fun `says what the page needs to know`() {
        assertEquals("""{"type":"think_done","id":3,"text":"other","first":200,"ms":650}""", ThinkSession.textJson("think_done", 3, "other", 200, 650))
        assertEquals("""{"type":"think","state":"learning","part":0.5}""", ThinkSession.stateJson("learning", 0.5f))
    }
}
