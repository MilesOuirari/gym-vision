package com.gymassistant.live

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Test

class SpellTest {
    @Test fun `writes numbers as words`() {
        assertEquals("Pulling, forty-four minutes: four sets of twelve.", Spell.out("Pulling, 44 minutes: 4 sets of 12."))
        assertEquals("Squat: sixty-two point five kilos.", Spell.out("Squat: 62.5 kilos."))
        assertEquals("one hundred, one hundred five, two thousand three hundred forty.", Spell.out("100, 105, 2340."))
        assertEquals("ten to twenty reps. zero", Spell.out("10–20 reps. 0"))
    }

    @Test fun `leaves everything else alone`() {
        for (s in listOf("Okay. Knee hurts: I’ll spare it.", "single-leg push-up", "", "B12 and LFM3")) assertEquals(s, Spell.out(s))
        for (n in 0..9999) assertFalse(Spell.out("a $n b").any { it.isDigit() })
    }
}
