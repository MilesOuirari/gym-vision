package com.gymassistant.ui

import com.gymassistant.exercise.ExerciseType
import com.gymassistant.vision.Lens
import org.json.JSONArray
import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [35])
class NativeBridgeTest {

    private class FakeHost : NativeBridge.Host {
        val opened = ArrayList<ExerciseType>()
        val spoken = ArrayList<String>()
        val haptics = ArrayList<NativeBridge.Haptic>()
        var processorTests = 0
        override fun onMain(block: Runnable) = block.run()
        override fun deviceModel() = "Test Phone"
        override fun chipset() = "Snapdragon \"8\""
        override fun appVersion() = "1.2"
        val languages = ArrayList<String>()
        val spots = ArrayList<String>()
        override fun openCoach(exercise: ExerciseType, language: String, spot: String) { opened += exercise; languages += language; spots += spot }
        override fun openProcessorTest() { processorTests++ }
        override fun speak(text: String, language: String, now: Boolean) { spoken += if (language == "en" && now) text else "$language ${if (now) "now" else "then"} $text" }
        val coach = ArrayList<String>()
        override fun hush() { coach += "hush" }
        override fun keepAwake(on: Boolean) { coach += "awake $on" }
        override fun hasCoachModel() = true
        override fun openCoachModel() { coach += "open" }
        override fun askCoachModel(id: Int, prompt: String) { coach += "ask $id $prompt" }
        override fun closeCoachModel() { coach += "close" }
        val live = mutableListOf<String>()
        override fun liveFiles() = "{}"
        override fun fetchLive(title: String) { live += "fetch $title" }
        override fun pauseLive() { live += "pause" }
        override fun deleteLive() { live += "delete" }
        override fun openLive(instructions: String) { live += "open $instructions" }
        override fun replyLive(turn: Int, note: String) { live += "reply $turn $note" }
        override fun sayLive(turn: Int, text: String) { live += "say $turn $text" }
        override fun skipLive(turn: Int) { live += "skip $turn" }
        override fun tapLive() { live += "tap" }
        override fun closeLive() { live += "close" }
        val mind = mutableListOf<String>()
        override fun mindFiles() = "{}"
        override fun fetchMind(title: String) { mind += "fetch $title" }
        override fun pauseMind() { mind += "pause" }
        override fun deleteMind() { mind += "delete" }
        override fun openMind(lessons: List<List<String>>) { mind += "open $lessons" }
        override fun askMind(id: Int, slot: Int, text: String, grammar: String, most: Int) { mind += "ask $id $slot $text $grammar $most" }
        override fun stopMind() { mind += "stop" }
        override fun closeMind() { mind += "close" }
        override fun ears() = "device"
        override fun openEars(language: String) { coach += "listen $language" }
        override fun closeEars() { coach += "deaf" }
        override fun haptic(kind: NativeBridge.Haptic) { haptics += kind }
        val lens = ArrayList<String>()
        override fun hasLens() = true
        override fun openLens(mode: Lens.Mode, x: Float, y: Float, size: Float) { lens += "open $mode $size" }
        override fun shootLens(plateCm: Float, x: Float, y: Float, size: Float) { lens += "shoot $plateCm" }
        override fun pickLensPicture() { lens += "pick" }
        override fun measureLens(plateCm: Float, left: Float, top: Float, size: Float) { lens += "measure $plateCm" }
        override fun closeLens() { lens += "close" }
        override fun hasBodyCamera() = true
        override fun openBody(name: String, heightCm: Float, front: Boolean) { lens += "body $name $heightCm $front" }
        override fun pickBody(name: String, heightCm: Float) { lens += "body pick $name $heightCm" }
        override fun closeBody() { lens += "body close" }
        override fun deleteBody(file: String) { lens += "body delete $file" }
        override fun hasRuler() = false
        override fun openRuler(x: Float, y: Float, size: Float, rimCm: Float) { lens += "ruler $size $rimCm" }
        override fun closeRuler() { lens += "ruler close" }
        override fun openLink(link: NativeBridge.Link) { lens += link.url }
    }

    @Test
    fun `exercise names are looked up by the camera coach's names`() {
        assertEquals(ExerciseType.SQUAT, NativeBridge.exerciseNamed("SQUAT"))
        assertEquals(ExerciseType.PUSH_UP, NativeBridge.exerciseNamed("PUSH_UP"))
        assertEquals(ExerciseType.JUMPING_JACK, NativeBridge.exerciseNamed(" jumping_jack "))
        for (type in ExerciseType.entries) assertEquals(type, NativeBridge.exerciseNamed(type.name))
        assertNull(NativeBridge.exerciseNamed("Push-up"))
        assertNull(NativeBridge.exerciseNamed("BENCH_PRESS"))
        assertNull(NativeBridge.exerciseNamed(""))
        assertNull(NativeBridge.exerciseNamed(null))
    }

    @Test
    fun `startCoaching opens the coach for known exercises and ignores the rest`() {
        val host = FakeHost()
        val bridge = NativeBridge(host)
        bridge.startCoaching("LUNGE", "de", "{}")
        bridge.startCoaching("SQUAT", "xx", null)
        bridge.startCoaching("YOGA", "de", "")
        bridge.startCoaching(null, null, null)
        assertEquals(listOf(ExerciseType.LUNGE, ExerciseType.SQUAT), host.opened)
        assertEquals(listOf("de", "en"), host.languages)
        assertEquals(listOf("{}", ""), host.spots)
        bridge.openProcessorTest()
        assertEquals(1, host.processorTests)
    }

    @Test
    fun `the bigger model is fetched, taught and asked through the bridge`() {
        val host = FakeHost()
        val bridge = NativeBridge(host)
        assertEquals("{}", bridge.thinkState())
        bridge.thinkGet("Gemma")
        bridge.thinkPause()
        bridge.thinkOpen("""[["rules","asked \"so\"","line"],["speak"]]""")
        for (bad in listOf(null, "", "[]", "[[]]", "{}", """[["a"],["b"],["c"]]""")) bridge.thinkOpen(bad)
        bridge.thinkAsk(1, 0, " what now ", "root ::= \"x\"", 60)
        bridge.thinkAsk(2, 1, "facts", null, 9999)
        bridge.thinkAsk(0, 0, "x", "", 60)
        bridge.thinkAsk(3, 2, "x", "", 60)
        bridge.thinkAsk(3, 0, " ", "", 60)
        bridge.thinkAsk(3, 0, "x".repeat(6001), "", 60)
        bridge.thinkStop()
        bridge.thinkClose()
        bridge.thinkDelete()
        assertEquals(
            listOf("fetch Gemma", "pause", "open [[rules, asked \"so\", line], [speak]]", "ask 1 0 what now root ::= \"x\" 60", "ask 2 1 facts  400", "stop", "close", "delete"),
            host.mind,
        )
    }

    @Test
    fun `the live voice is fetched and talked to through the bridge`() {
        val host = FakeHost()
        val bridge = NativeBridge(host)
        assertEquals("{}", bridge.liveState())
        bridge.liveGet("Live-Stimme")
        bridge.livePause()
        bridge.liveOpen("You are the coach.")
        bridge.liveOpen(" ")
        bridge.liveOpen("x".repeat(4001))
        bridge.liveReply(2, null)
        bridge.liveSay(3, " Stop here. ")
        bridge.liveSay(3, " ")
        bridge.liveSkip(4)
        bridge.liveTap()
        bridge.liveClose()
        bridge.liveDelete()
        assertEquals(listOf("fetch Live-Stimme", "pause", "open You are the coach.", "reply 2 ", "say 3 Stop here.", "skip 4", "tap", "close", "delete"), host.live)
    }

    @Test
    fun `the guided workout talks, listens and thinks through the bridge`() {
        val host = FakeHost()
        val bridge = NativeBridge(host)
        bridge.speakIn(" Drei ", "de", "1")
        bridge.speakIn("Weiter", "de", "")
        bridge.speakIn("Hola", "es", "1")
        bridge.speakIn(null, "de", "1")
        assertEquals(listOf("de now Drei", "de then Weiter"), host.spoken)
        assertEquals("1", bridge.coachReady())
        assertEquals("device", bridge.micReady())
        bridge.keepAwake("1")
        bridge.coachOpen()
        bridge.coachAsk(3, "rest effort: too heavy\n")
        bridge.coachAsk(4, " ")
        bridge.coachAsk(5, "x".repeat(301))
        bridge.micOpen("ar")
        bridge.micOpen("xx")
        bridge.micClose()
        bridge.hush()
        bridge.coachClose()
        bridge.keepAwake("")
        assertEquals(listOf("awake true", "open", "ask 3 rest effort: too heavy\n", "listen ar", "deaf", "hush", "close", "awake false"), host.coach)
    }

    @Test
    fun `the lens takes only sensible calls`() {
        val host = FakeHost()
        val bridge = NativeBridge(host)
        assertEquals("1", bridge.lensReady())
        bridge.lensOpen("machine", 20f, 100f, 300f)
        bridge.lensOpen("meal", 20f, 100f, 300f)
        bridge.lensOpen("selfie", 20f, 100f, 300f)
        bridge.lensOpen("meal", Float.NaN, 100f, 300f)
        bridge.lensOpen("meal", 20f, 100f, 0f)
        bridge.lensShoot(26f, 20f, 100f, 300f)
        bridge.lensShoot(900f, 20f, 100f, 300f)
        bridge.lensPick()
        bridge.lensMeasure(18f, 0.1f, 0.2f, 0.8f)
        bridge.lensMeasure(18f, 0.1f, 0.2f, Float.NaN)
        bridge.lensClose()
        assertEquals(listOf("open MACHINE 300.0", "open MEAL 300.0", "shoot 26.0", "pick", "measure 18.0", "close"), host.lens)
    }

    @Test
    fun `pictures of the body take only sensible calls and names`() {
        val host = FakeHost()
        val bridge = NativeBridge(host)
        assertEquals("1", bridge.bodyReady())
        bridge.bodyOpen("1767000000000", 180f, "1")
        bridge.bodyOpen("../secret", 180f, "1")
        bridge.bodyOpen("1767000000000", 20f, "")
        bridge.bodyPick("1767000000000", 165f)
        bridge.bodyDelete("1767000000000-side.jpg")
        bridge.bodyDelete("../../databases/x")
        bridge.bodyDelete(null)
        bridge.bodyDelete("")
        bridge.bodyClose()
        assertEquals(listOf("body 1767000000000 180.0 true", "body pick 1767000000000 165.0", "body delete 1767000000000-side.jpg", "body delete ", "body close"), host.lens)
    }

    @Test
    fun `the ruler and the links take only sensible calls`() {
        val host = FakeHost()
        val bridge = NativeBridge(host)
        assertEquals("", bridge.rulerReady())
        bridge.rulerOpen(20f, 100f, 300f, 2f)
        bridge.rulerOpen(20f, 100f, 300f, 99f)
        bridge.rulerOpen(20f, Float.NaN, 300f, 2f)
        bridge.rulerClose()
        bridge.openLink("privacy")
        bridge.openLink("https://example.com")
        bridge.openLink(null)
        assertEquals(listOf("ruler 300.0 2.0", "ruler close", "https://policies.google.com/privacy"), host.lens)
    }

    @Test
    fun `the other calls answer in the contract's shapes`() {
        val host = FakeHost()
        val bridge = NativeBridge(host)
        val info = JSONObject(bridge.deviceInfo())
        assertEquals("Test Phone", info.getString("model"))
        assertEquals("Snapdragon \"8\"", info.getString("chipset"))
        assertEquals("1.2", info.getString("appVersion"))

        val names = JSONArray(bridge.coachedExercises())
        assertEquals(ExerciseType.entries.map { it.name }, (0 until names.length()).map(names::getString))

        bridge.speak("  Nice set  ")
        bridge.speak("   ")
        assertEquals(listOf("Nice set"), host.spoken)

        bridge.haptic("tick")
        bridge.haptic("SUCCESS")
        bridge.haptic("warning")
        bridge.haptic("boom")
        assertEquals(listOf(NativeBridge.Haptic.TICK, NativeBridge.Haptic.SUCCESS, NativeBridge.Haptic.WARNING), host.haptics)

        WorkoutLog.clear(ExerciseType.SQUAT)
        assertEquals("", bridge.lastSet())
        WorkoutLog.add(ExerciseType.SQUAT, com.gymassistant.exercise.RepResult(1, true, emptyList(), 1f, 2000, score = 97))
        val set = JSONObject(bridge.lastSet())
        assertEquals("SQUAT", set.getString("exercise"))
        assertEquals(97, set.getInt("score"))
        assertTrue(set.getJSONArray("reps").length() == 1)
        WorkoutLog.clear(ExerciseType.SQUAT)
    }
}
