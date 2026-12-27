package com.gymassistant.ui

import android.util.Log
import android.webkit.JavascriptInterface
import com.gymassistant.exercise.ExerciseType
import com.gymassistant.talk.Thinker
import com.gymassistant.vision.BodyCamera
import com.gymassistant.vision.Lens
import org.json.JSONArray
import org.json.JSONException
import java.util.Locale
import java.util.concurrent.Callable
import java.util.concurrent.FutureTask
import java.util.concurrent.TimeUnit

/**
 * `window.GymNative` of the web interface: the contract in web/src/contracts/bridge.ts.
 *
 * The WebView calls these methods on a background thread of its own, so everything that touches
 * the screen or app state that belongs to the main thread is moved there through [Host.onMain].
 */
class NativeBridge(private val host: Host) {

    /** What the bridge needs from the screen that shows the web interface. */
    interface Host {
        /** Runs [block] on the main thread. */
        fun onMain(block: Runnable)
        fun deviceModel(): String
        fun chipset(): String
        fun appVersion(): String
        /** [language] is the interface's: "en", "de", "fr" or "ar". */
        /** @param spot what the spotter should know, as SpotJson reads it, or "" */
        fun openCoach(exercise: ExerciseType, language: String, spot: String)
        fun openProcessorTest()
        /** [now] cuts off what is being said. */
        fun speak(text: String, language: String, now: Boolean)
        fun hush()
        fun keepAwake(on: Boolean)
        fun hasCoachModel(): Boolean
        fun openCoachModel()
        fun askCoachModel(id: Int, prompt: String)
        fun closeCoachModel()
        fun ears(): String
        fun openEars(language: String)
        fun closeEars()
        /** What there is of the live voice, as JSON. */
        fun liveFiles(): String
        fun fetchLive(title: String)
        fun pauseLive()
        fun deleteLive()
        fun openLive(instructions: String)
        fun replyLive(turn: Int, note: String)
        fun sayLive(turn: Int, text: String)
        fun skipLive(turn: Int)
        fun tapLive()
        fun closeLive()
        /** What there is of the bigger language model, as JSON. */
        fun mindFiles(): String
        fun fetchMind(title: String)
        fun pauseMind()
        fun deleteMind()
        /** Each lesson: what the system says, then by turns the person and the model. */
        fun openMind(lessons: List<List<String>>)
        fun askMind(id: Int, slot: Int, text: String, grammar: String, most: Int)
        fun stopMind()
        fun closeMind()
        fun haptic(kind: Haptic)
        fun hasLens(): Boolean
        fun openLens(mode: Lens.Mode, x: Float, y: Float, size: Float)
        fun shootLens(plateCm: Float, x: Float, y: Float, size: Float)
        fun pickLensPicture()
        fun measureLens(plateCm: Float, left: Float, top: Float, size: Float)
        fun closeLens()
        fun hasBodyCamera(): Boolean
        fun openBody(name: String, heightCm: Float, front: Boolean)
        /** Lets the person choose a photo or a video of themselves. */
        fun pickBody(name: String, heightCm: Float)
        fun closeBody()
        /** Deletes one picture; "" for all of them. */
        fun deleteBody(file: String)
        fun hasRuler(): Boolean
        fun openRuler(x: Float, y: Float, size: Float, rimCm: Float)
        fun closeRuler()
        fun openLink(link: Link)
    }

    enum class Haptic { TICK, SUCCESS, WARNING }

    /** The only pages outside the app that the interface can open, in the browser: those Google's ARCore notice links to. */
    enum class Link(val url: String) {
        ARCORE("https://play.google.com/store/apps/details?id=com.google.ar.core"),
        PRIVACY("https://policies.google.com/privacy"),
    }

    @JavascriptInterface
    fun deviceInfo(): String {
        val json = JsonWriter()
        json.obj {
            field("model", host.deviceModel())
            field("chipset", host.chipset())
            field("appVersion", host.appVersion())
        }
        return json.toString()
    }

    @JavascriptInterface
    fun startCoaching(exercise: String?, language: String?, spot: String?) {
        val type = exerciseNamed(exercise)
        if (type == null) {
            Log.w(TAG, "startCoaching: unknown exercise \"$exercise\" ignored")
            return
        }
        host.onMain { host.openCoach(type, language?.takeIf { it in LANGUAGES } ?: "en", spot.orEmpty().take(MAX_SPOT_CHARS)) }
    }

    @JavascriptInterface
    fun openProcessorTest() {
        host.onMain { host.openProcessorTest() }
    }

    /** The set lives on the main thread, so it is read there; "" when there is none. */
    @JavascriptInterface
    fun lastSet(): String = askMain("lastSet") { SetRecordJson.ofWorkoutLog() }

    private fun askMain(what: String, answer: () -> String): String {
        val task = FutureTask(Callable(answer))
        host.onMain(task)
        return try {
            task.get(MAIN_TIMEOUT_S, TimeUnit.SECONDS)
        } catch (e: Exception) {
            Log.e(TAG, "$what failed", e)
            ""
        }
    }

    @JavascriptInterface
    fun coachedExercises(): String = coachedExercisesJson()

    @JavascriptInterface
    fun speak(text: String?) {
        val line = text?.trim().orEmpty().take(MAX_SPOKEN_CHARS)
        if (line.isEmpty()) return
        host.onMain { host.speak(line, "en", true) }
    }

    /** Speaks in one of the app's languages; [now] "1" cuts off what is being said, "" waits for it. */
    @JavascriptInterface
    fun speakIn(text: String?, lang: String?, now: String?) {
        val line = text?.trim().orEmpty().take(MAX_SPOKEN_CHARS)
        if (line.isEmpty() || lang !in LANGUAGES) return
        host.onMain { host.speak(line, lang!!, now == "1") }
    }

    @JavascriptInterface
    fun hush() = host.onMain { host.hush() }

    /** Keeps the screen on during a guided workout: "1" or "". */
    @JavascriptInterface
    fun keepAwake(on: String?) = host.onMain { host.keepAwake(on == "1") }

    /** Whether the coach's language model is in this app and can run here: "1" or "". */
    @JavascriptInterface
    fun coachReady(): String = if (host.hasCoachModel()) "1" else ""

    @JavascriptInterface
    fun coachOpen() = host.onMain { host.openCoachModel() }

    @JavascriptInterface
    fun coachAsk(id: Int, prompt: String?) {
        val line = prompt.orEmpty()
        if (line.isBlank() || line.length > MAX_PROMPT_CHARS) return
        host.onMain { host.askCoachModel(id, line) }
    }

    @JavascriptInterface
    fun coachClose() = host.onMain { host.closeCoachModel() }

    /** How speech becomes text here: "device", "service" or "". */
    @JavascriptInterface
    fun micReady(): String = askMain("micReady") { host.ears() }

    @JavascriptInterface
    fun micOpen(lang: String?) {
        if (lang !in LANGUAGES) return
        host.onMain { host.openEars(lang!!) }
    }

    @JavascriptInterface
    fun micClose() = host.onMain { host.closeEars() }

    // The live voice: a model of its own, fetched when somebody asks for it.

    @JavascriptInterface
    fun liveState(): String = askMain("liveState") { host.liveFiles() }

    /** [title] is what the phone's notification says meanwhile. */
    @JavascriptInterface
    fun liveGet(title: String?) = host.onMain { host.fetchLive(title.orEmpty().take(80)) }

    @JavascriptInterface
    fun livePause() = host.onMain { host.pauseLive() }

    @JavascriptInterface
    fun liveDelete() = host.onMain { host.deleteLive() }

    @JavascriptInterface
    fun liveOpen(instructions: String?) {
        if (instructions.isNullOrBlank() || instructions.length > MAX_INSTRUCTION_CHARS) return
        host.onMain { host.openLive(instructions) }
    }

    @JavascriptInterface
    fun liveReply(turn: Int, note: String?) = host.onMain { host.replyLive(turn, note.orEmpty().take(MAX_NOTE_CHARS)) }

    @JavascriptInterface
    fun liveSay(turn: Int, text: String?) {
        val line = text?.trim().orEmpty().take(MAX_NOTE_CHARS)
        if (line.isNotEmpty()) host.onMain { host.sayLive(turn, line) }
    }

    @JavascriptInterface
    fun liveSkip(turn: Int) = host.onMain { host.skipLive(turn) }

    @JavascriptInterface
    fun liveTap() = host.onMain { host.tapLive() }

    @JavascriptInterface
    fun liveClose() = host.onMain { host.closeLive() }

    // The bigger language model: understands a question, and puts facts into words.

    @JavascriptInterface
    fun thinkState(): String = askMain("thinkState") { host.mindFiles() }

    @JavascriptInterface
    fun thinkGet(title: String?) = host.onMain { host.fetchMind(title.orEmpty().take(80)) }

    @JavascriptInterface
    fun thinkPause() = host.onMain { host.pauseMind() }

    @JavascriptInterface
    fun thinkDelete() = host.onMain { host.deleteMind() }

    /** [json]: a list of lessons, each a list of texts. */
    @JavascriptInterface
    fun thinkOpen(json: String?) {
        val lessons = lessons(json) ?: run { Log.w(TAG, "thinkOpen: no lessons"); return }
        host.onMain { host.openMind(lessons) }
    }

    @JavascriptInterface
    fun thinkAsk(id: Int, slot: Int, text: String?, grammar: String?, most: Int) {
        val line = text?.trim().orEmpty()
        val rules = grammar.orEmpty()
        if (id <= 0 || slot !in 0 until Thinker.SLOTS || line.isEmpty() || line.length > MAX_FACT_CHARS || rules.length > MAX_GRAMMAR_CHARS) return
        host.onMain { host.askMind(id, slot, line, rules, most.coerceIn(1, 400)) }
    }

    @JavascriptInterface
    fun thinkStop() = host.onMain { host.stopMind() }

    @JavascriptInterface
    fun thinkClose() = host.onMain { host.closeMind() }

    @JavascriptInterface
    fun haptic(kind: String?) {
        val haptic = hapticNamed(kind) ?: run {
            Log.w(TAG, "haptic: unknown kind \"$kind\" ignored")
            return
        }
        host.onMain { host.haptic(haptic) }
    }

    /** Whether this app can look at machines and meals: "1" or "". */
    @JavascriptInterface
    fun lensReady(): String = if (host.hasLens()) "1" else ""

    /** Shows the camera behind the page. x, y and size: the square guide in CSS pixels. */
    @JavascriptInterface
    fun lensOpen(mode: String?, x: Float, y: Float, size: Float) {
        val wanted = Lens.Mode.entries.firstOrNull { it.name.equals(mode, ignoreCase = true) }
        if (wanted == null || !sound(x, y) || !(size > 0f)) {
            Log.w(TAG, "lensOpen($mode, $x, $y, $size) ignored")
            return
        }
        host.onMain { host.openLens(wanted, x, y, size) }
    }

    /** Takes the picture of a meal; the plate, [plateCm] wide, fills the guide. */
    @JavascriptInterface
    fun lensShoot(plateCm: Float, x: Float, y: Float, size: Float) {
        if (plateCm !in PLATES_CM || !sound(x, y) || !(size > 0f)) return
        host.onMain { host.shootLens(plateCm, x, y, size) }
    }

    /** Lets the person choose a picture they already have. */
    @JavascriptInterface
    fun lensPick() = host.onMain { host.pickLensPicture() }

    /** Estimates the picture in view again. The plate's square in shares of the picture's width. */
    @JavascriptInterface
    fun lensMeasure(plateCm: Float, left: Float, top: Float, size: Float) {
        if (plateCm !in PLATES_CM || !sound(left, top) || !(size > 0.01f && size < 20f)) return
        host.onMain { host.measureLens(plateCm, left, top, size) }
    }

    @JavascriptInterface
    fun lensClose() = host.onMain { host.closeLens() }

    /** Whether there is a camera for photos of the body: "1" or "". */
    @JavascriptInterface
    fun bodyReady(): String = if (host.hasBodyCamera()) "1" else ""

    /** Leads through a photo and one turn, on the camera behind the page. [name]: digits, for the files. */
    @JavascriptInterface
    fun bodyOpen(name: String?, heightCm: Float, front: String?) {
        if (name == null || !name.matches(BodyCamera.NAME) || heightCm !in HEIGHTS_CM) return
        host.onMain { host.openBody(name, heightCm, front == "1") }
    }

    @JavascriptInterface
    fun bodyPick(name: String?, heightCm: Float) {
        if (name == null || !name.matches(BodyCamera.NAME) || heightCm !in HEIGHTS_CM) return
        host.onMain { host.pickBody(name, heightCm) }
    }

    @JavascriptInterface
    fun bodyClose() = host.onMain { host.closeBody() }

    /** Deletes a picture by its name, or "" all of them. */
    @JavascriptInterface
    fun bodyDelete(file: String?) {
        if (file == null || (file.isNotEmpty() && !file.matches(BodyCamera.FILE))) return
        host.onMain { host.deleteBody(file) }
    }

    /** Whether this phone can measure with ARCore: "1" or "". */
    @JavascriptInterface
    fun rulerReady(): String = askMain("rulerReady") { if (host.hasRuler()) "1" else "" }

    /** Measures the plate that fills the guide (CSS pixels); its rim is [rimCm] above the table. */
    @JavascriptInterface
    fun rulerOpen(x: Float, y: Float, size: Float, rimCm: Float) {
        if (!sound(x, y) || !(size > 0f) || rimCm !in 0f..20f) return
        host.onMain { host.openRuler(x, y, size, rimCm) }
    }

    @JavascriptInterface
    fun rulerClose() = host.onMain { host.closeRuler() }

    @JavascriptInterface
    fun openLink(name: String?) {
        val link = Link.entries.firstOrNull { it.name.equals(name, ignoreCase = true) } ?: return
        host.onMain { host.openLink(link) }
    }

    private fun sound(a: Float, b: Float) = a.isFinite() && b.isFinite()

    companion object {
        private val PLATES_CM = 8f..45f
        private val HEIGHTS_CM = 120f..230f

        /** The name the bridge is registered under, `window.GymNative`. */
        const val NAME = "GymNative"
        private const val TAG = "GymBridge"
        private const val MAIN_TIMEOUT_S = 5L
        private const val MAX_SPOKEN_CHARS = 400
        private const val MAX_SPOT_CHARS = 20_000
        private const val MAX_PROMPT_CHARS = 300
        private const val MAX_INSTRUCTION_CHARS = 4000
        private const val MAX_NOTE_CHARS = 600
        private const val MAX_FACT_CHARS = 6000
        private const val MAX_GRAMMAR_CHARS = 200_000
        internal fun lessons(json: String?): List<List<String>>? = try {
            val all = JSONArray(json.orEmpty())
            List(all.length()) { i -> all.getJSONArray(i).let { one -> List(one.length()) { one.getString(it) } } }
                .takeIf { it.size in 1..Thinker.SLOTS && it.all { turns -> turns.isNotEmpty() } }
        } catch (e: JSONException) {
            null
        }

        private val LANGUAGES = setOf("en", "de", "fr", "ar")

        /** The exercise of a NativeExercise name such as "SQUAT" or "push_up"; null for anything else. */
        fun exerciseNamed(name: String?): ExerciseType? {
            val key = name?.trim()?.uppercase(Locale.ROOT) ?: return null
            return ExerciseType.entries.firstOrNull { it.name == key }
        }

        /** JSON array of every exercise the camera coach knows, by name. */
        fun coachedExercisesJson(): String {
            val json = JsonWriter()
            json.array { for (type in ExerciseType.entries) value(type.name) }
            return json.toString()
        }

        fun hapticNamed(kind: String?): Haptic? = when (kind?.trim()?.lowercase(Locale.ROOT)) {
            "tick" -> Haptic.TICK
            "success" -> Haptic.SUCCESS
            "warning" -> Haptic.WARNING
            else -> null
        }
    }
}
