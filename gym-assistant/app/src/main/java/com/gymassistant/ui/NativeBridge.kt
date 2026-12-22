package com.gymassistant.ui

import android.util.Log
import android.webkit.JavascriptInterface
import com.gymassistant.exercise.ExerciseType
import com.gymassistant.vision.Lens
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
        fun openCoach(exercise: ExerciseType)
        fun openProcessorTest()
        fun speak(text: String)
        fun haptic(kind: Haptic)
        fun hasLens(): Boolean
        fun openLens(mode: Lens.Mode, x: Float, y: Float, size: Float)
        fun shootLens(plateCm: Float, x: Float, y: Float, size: Float)
        fun pickLensPicture()
        fun measureLens(plateCm: Float, left: Float, top: Float, size: Float)
        fun closeLens()
    }

    enum class Haptic { TICK, SUCCESS, WARNING }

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
    fun startCoaching(exercise: String?) {
        val type = exerciseNamed(exercise)
        if (type == null) {
            Log.w(TAG, "startCoaching: unknown exercise \"$exercise\" ignored")
            return
        }
        host.onMain { host.openCoach(type) }
    }

    @JavascriptInterface
    fun openProcessorTest() {
        host.onMain { host.openProcessorTest() }
    }

    /** The set lives on the main thread, so it is read there; "" when there is none. */
    @JavascriptInterface
    fun lastSet(): String {
        val task = FutureTask(Callable { SetRecordJson.ofWorkoutLog() })
        host.onMain(task)
        return try {
            task.get(LAST_SET_TIMEOUT_S, TimeUnit.SECONDS)
        } catch (e: Exception) {
            Log.e(TAG, "lastSet failed", e)
            ""
        }
    }

    @JavascriptInterface
    fun coachedExercises(): String = coachedExercisesJson()

    @JavascriptInterface
    fun speak(text: String?) {
        val line = text?.trim().orEmpty().take(MAX_SPOKEN_CHARS)
        if (line.isEmpty()) return
        host.onMain { host.speak(line) }
    }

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

    private fun sound(a: Float, b: Float) = a.isFinite() && b.isFinite()

    companion object {
        private val PLATES_CM = 8f..45f

        /** The name the bridge is registered under, `window.GymNative`. */
        const val NAME = "GymNative"
        private const val TAG = "GymBridge"
        private const val LAST_SET_TIMEOUT_S = 5L
        private const val MAX_SPOKEN_CHARS = 400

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
