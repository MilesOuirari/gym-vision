package com.gymassistant.talk

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class LanguageModelTest {

    @Test
    fun `only processors with dot products are used`() {
        assertTrue(LanguageModel.supports("arm64-v8a", setOf("fp", "asimdhp", "asimddp")))
        assertFalse(LanguageModel.supports("arm64-v8a", setOf("fp", "asimd")))
        assertFalse(LanguageModel.supports("arm64-v8a", emptySet()))
        assertFalse(LanguageModel.supports("armeabi-v7a", setOf("asimdhp", "asimddp")))
        assertFalse(LanguageModel.supports(null, emptySet()))
    }

    @Test
    fun `a feature counts only when every core has it`() {
        val info = """
            processor : 0
            Features : fp asimd asimdhp
            processor : 1
            Features : fp asimd asimdhp asimddp
        """.trimIndent()
        assertEquals(setOf("fp", "asimd", "asimdhp"), LanguageModel.featuresIn(info.lineSequence()))
        assertEquals(emptySet<String>(), LanguageModel.featuresIn(emptySequence()))
    }
}
