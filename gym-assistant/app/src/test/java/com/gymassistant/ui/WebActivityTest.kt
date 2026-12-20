package com.gymassistant.ui

import android.webkit.WebView
import android.widget.FrameLayout
import com.gymassistant.exercise.ExerciseType
import com.gymassistant.exercise.RepResult
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertTrue
import org.junit.Assume.assumeTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.Robolectric
import org.robolectric.RobolectricTestRunner
import org.robolectric.Shadows.shadowOf
import org.robolectric.annotation.Config

/** The WebView host, as far as it can be checked without a real WebView. */
@RunWith(RobolectricTestRunner::class)
@Config(sdk = [35])
class WebActivityTest {

    private fun webViewOf(activity: WebActivity): WebView? {
        val root = activity.findViewById<FrameLayout>(android.R.id.content).getChildAt(0) as FrameLayout
        return (0 until root.childCount).map(root::getChildAt).filterIsInstance<WebView>().firstOrNull()
    }

    @Test
    fun `the interface is loaded offline from the app's assets, with the bridge`() {
        val activity = Robolectric.buildActivity(WebActivity::class.java).setup().get()
        val web = webViewOf(activity)
        // Without a built interface (a fresh checkout built with -PskipWebBuild) it shows a message instead.
        assumeTrue("assets/web/index.html is not built", web != null)
        val shadow = shadowOf(web!!)
        assertEquals("https://appassets.androidplatform.net/assets/web/index.html", shadow.lastLoadedUrl)
        assertTrue(shadow.getJavascriptInterface(NativeBridge.NAME) is NativeBridge)
        with(web.settings) {
            assertTrue(javaScriptEnabled)
            assertTrue(domStorageEnabled)
            assertFalse(allowFileAccess)
            assertFalse(allowContentAccess)
            assertTrue(blockNetworkLoads)
            assertFalse(supportZoom())
        }
    }

    @Test
    fun `a finished set is handed to the page once`() {
        val controller = Robolectric.buildActivity(WebActivity::class.java).setup()
        val activity = controller.get()
        val web = webViewOf(activity)
        assumeTrue("assets/web/index.html is not built", web != null)
        web!!
        val shadow = shadowOf(web)
        WorkoutLog.clear(ExerciseType.SQUAT)
        shadow.webViewClient.onPageFinished(web, "https://appassets.androidplatform.net/assets/web/index.html")
        assertFalse(shadow.lastEvaluatedJavascript.orEmpty().contains("onNativeSet"))

        // Back from the camera coach with a set.
        controller.pause()
        WorkoutLog.add(ExerciseType.SQUAT, RepResult(1, true, emptyList(), 1f, 2000, score = 91))
        controller.resume()
        val script = shadow.lastEvaluatedJavascript
        assertNotNull(script)
        assertTrue(script, script!!.contains("window.onNativeSet("))
        assertTrue(script, script.contains("\\\"exercise\\\":\\\"SQUAT\\\""))
        WorkoutLog.clear(ExerciseType.SQUAT)
    }
}
