package com.gymassistant.talk

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class LanguageModelTest {

    @Test
    fun `only processors with dot products are used`() {
        assertTrue(NativeCoach.supports("arm64-v8a", setOf("fp", "asimdhp", "asimddp")))
        assertFalse(NativeCoach.supports("arm64-v8a", setOf("fp", "asimd")))
        assertFalse(NativeCoach.supports("arm64-v8a", emptySet()))
        assertFalse(NativeCoach.supports("armeabi-v7a", setOf("asimdhp", "asimddp")))
        assertFalse(NativeCoach.supports(null, emptySet()))
    }

    @Test
    fun `the faster build is only for processors that have what it needs`() {
        assertEquals("coach8", NativeCoach.library("arm64-v8a", setOf("asimdhp", "asimddp", "i8mm")))
        assertEquals("coach", NativeCoach.library("arm64-v8a", setOf("asimdhp", "asimddp")))
        assertEquals("coach", NativeCoach.library("x86_64", emptySet()))
    }

    @Test
    fun `a feature counts only when every core has it`() {
        val info = """
            processor : 0
            Features : fp asimd asimdhp
            processor : 1
            Features : fp asimd asimdhp asimddp
        """.trimIndent()
        assertEquals(setOf("fp", "asimd", "asimdhp"), NativeCoach.featuresIn(info.lineSequence()))
        assertEquals(emptySet<String>(), NativeCoach.featuresIn(emptySequence()))
    }
}
