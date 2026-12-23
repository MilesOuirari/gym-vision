package com.gymassistant.ui

import android.speech.SpeechRecognizer
import com.gymassistant.talk.LanguageModel
import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [35])
class CoachEventsTest {

    @Test
    fun `an answer carries its id, actions and sureness`() {
        val json = JSONObject(CoachMind.answerJson(7, LanguageModel.Answer("pain knee; swap other", 0.93f), 210))
        assertEquals("answer", json.getString("type"))
        assertEquals(7, json.getInt("id"))
        assertEquals("pain knee; swap other", json.getString("text"))
        assertEquals(0.93, json.getDouble("sureness"), 0.01)
        assertEquals(210, json.getInt("ms"))
        assertEquals("", JSONObject(CoachMind.answerJson(8, null, 5)).getString("text"))
    }

    @Test
    fun `what was heard survives quotes and other scripts`() {
        val json = JSONObject(CoachEars.heardJson("j'ai \"mal\" au genou ركبتي", true))
        assertEquals("j'ai \"mal\" au genou ركبتي", json.getString("text"))
        assertTrue(json.getBoolean("final"))
    }

    @Test
    fun `silence is not a fault`() {
        assertEquals("stopped", CoachEars.stateFor(SpeechRecognizer.ERROR_NO_MATCH))
        assertEquals("stopped", CoachEars.stateFor(SpeechRecognizer.ERROR_SPEECH_TIMEOUT))
        assertEquals("denied", CoachEars.stateFor(SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS))
        assertEquals("failed", CoachEars.stateFor(SpeechRecognizer.ERROR_AUDIO))
    }
}
