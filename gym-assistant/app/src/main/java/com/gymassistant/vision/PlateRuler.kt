package com.gymassistant.vision

import android.app.Activity
import android.content.Context
import android.opengl.GLES11Ext
import android.opengl.GLES20
import android.opengl.GLSurfaceView
import android.os.Handler
import android.os.Looper
import android.os.SystemClock
import android.util.Log
import android.view.View
import com.google.ar.core.ArCoreApk
import com.google.ar.core.Config
import com.google.ar.core.Coordinates2d
import com.google.ar.core.Frame
import com.google.ar.core.Plane
import com.google.ar.core.Session
import com.google.ar.core.TrackingState
import com.google.ar.core.exceptions.CameraNotAvailableException
import com.gymassistant.ui.JsonWriter
import java.nio.ByteBuffer
import java.nio.ByteOrder
import java.nio.FloatBuffer
import javax.microedition.khronos.egl.EGLConfig
import javax.microedition.khronos.opengles.GL10
import kotlin.concurrent.thread

/**
 * Measures how wide a plate is with ARCore: ARCore finds the table and how far away it is, the
 * plate fills the ring on the page, and the rest is geometry ([PlateGeometry]). Shows the camera
 * in [view], behind the page, and reports to it as JSON (RulerEvent in web/src/contracts/bridge.ts).
 *
 * Everything public is called on the main thread; drawing and measuring happen on the view's own.
 */
class PlateRuler(private val activity: Activity, private val onEvent: (String) -> Unit) : GLSurfaceView.Renderer {
    val view: GLSurfaceView = GLSurfaceView(activity).apply {
        preserveEGLContextOnPause = true
        setEGLContextClientVersion(2)
        setRenderer(this@PlateRuler)
        renderMode = GLSurfaceView.RENDERMODE_CONTINUOUSLY
        visibility = View.GONE
        onPause()
    }

    private val main = Handler(Looper.getMainLooper())
    @Volatile private var guide = Lens.Guide(0f, 0f, 1f)
    @Volatile private var rimCm = 2f

    /** The session the drawing thread may use; null while there is none or it is stopped. */
    @Volatile private var running: Session? = null
    private var session: Session? = null
    private var open = false
    private var askedToInstall = false
    private var tries = 0

    // --- Main thread --------------------------------------------------------------------------

    fun open(guide: Lens.Guide, rimCm: Float) {
        this.guide = guide
        this.rimCm = rimCm
        open = true
        askedToInstall = false
        tries = 0
        lastSaid = ""
        steady.clear()
        say("starting")
        start()
    }

    fun close() {
        open = false
        main.removeCallbacksAndMessages(null)
        stop()
        // Closing can take seconds, by ARCore's own account; it is paused already.
        session?.let { thread(name = "arcore-close") { it.close() } }
        session = null
        view.visibility = View.GONE
    }

    /** The app comes back to the front, perhaps from installing ARCore. */
    fun onResume() {
        if (open) start()
    }

    fun onPause() {
        main.removeCallbacksAndMessages(null)
        stop()
    }

    private fun stop() {
        if (running == null) return
        // The drawing thread first, so that it does not ask a stopped session for a frame.
        view.onPause()
        running = null
        session?.pause()
    }

    private fun start() {
        if (!open || running != null) return
        try {
            val availability = ArCoreApk.getInstance().checkAvailability(activity)
            if (availability.isTransient && tries++ < MAX_TRIES) {
                again()
                return
            }
            if (session == null) {
                if (ArCoreApk.getInstance().requestInstall(activity, !askedToInstall) == ArCoreApk.InstallStatus.INSTALL_REQUESTED) {
                    // The activity is paused for it; onResume carries on.
                    askedToInstall = true
                    return
                }
                session = Session(activity).also { it.configure(configOf(it)) }
            }
            view.visibility = View.VISIBLE
            session!!.resume()
            running = session
            view.onResume()
        } catch (e: CameraNotAvailableException) {
            // The app's other camera screen may still be letting go of it.
            if (tries++ < MAX_TRIES) again() else fail(e)
        } catch (e: Exception) {
            // Not a phone for ARCore, installation declined, out of date ...: the page has other ways.
            fail(e)
        } catch (e: LinkageError) {
            fail(e)
        }
    }

    private fun again() {
        main.postDelayed(::start, RETRY_MS)
    }

    private fun fail(e: Throwable) {
        Log.w(TAG, "ARCore cannot be used", e)
        view.visibility = View.GONE
        say("failed")
    }

    private fun configOf(session: Session) = Config(session).apply {
        planeFindingMode = Config.PlaneFindingMode.HORIZONTAL
        lightEstimationMode = Config.LightEstimationMode.DISABLED
        // Plates are looked at from 30 to 60 cm.
        focusMode = Config.FocusMode.AUTO
        updateMode = Config.UpdateMode.LATEST_CAMERA_IMAGE
    }

    // --- Drawing thread -----------------------------------------------------------------------

    private val background = CameraBackground()
    private val steady = SteadyWidth()
    private var width = 1
    private var height = 1
    private var nextMs = 0L

    override fun onSurfaceCreated(gl: GL10?, config: EGLConfig?) = background.create()

    override fun onSurfaceChanged(gl: GL10?, width: Int, height: Int) {
        this.width = width
        this.height = height
        GLES20.glViewport(0, 0, width, height)
    }

    override fun onDrawFrame(gl: GL10?) {
        GLES20.glClearColor(0f, 0f, 0f, 1f)
        GLES20.glClear(GLES20.GL_COLOR_BUFFER_BIT)
        val session = running ?: return
        try {
            session.setCameraTextureName(background.texture)
            @Suppress("DEPRECATION")
            session.setDisplayGeometry(activity.windowManager.defaultDisplay.rotation, width, height)
            val frame = session.update()
            if (frame.timestamp == 0L) return
            background.draw(frame)
            val now = SystemClock.elapsedRealtime()
            if (now >= nextMs) {
                nextMs = now + LOOK_MS
                measure(frame, now)
            }
        } catch (e: Exception) {
            // The session can be paused between two frames; the next one is fine or there is none.
            Log.w(TAG, "A frame was lost", e)
        }
    }

    private fun measure(frame: Frame, now: Long) {
        val camera = frame.camera
        if (camera.trackingState != TrackingState.TRACKING) {
            steady.clear()
            return say("move")
        }
        val pose = FloatArray(16).also { camera.displayOrientedPose.toMatrix(it, 0) }
        val projection = FloatArray(16).also { camera.getProjectionMatrix(it, 0, 0.05f, 20f) }
        val eye = Eye(pose, projection)
        val guide = guide
        val table = PlateGeometry.tableY(surfaces(frame, guide), eye.position.y)
        if (table == null) {
            steady.clear()
            return say("move")
        }
        if (PlateGeometry.tilt(eye) > MAX_TILT) {
            steady.clear()
            return say("flat")
        }
        val cm = PlateGeometry.widthCm(eye, guide.x, guide.y, guide.size, width, height, table, rimCm)
        if (cm == null || cm !in 5f..60f) {
            steady.clear()
            return say("move")
        }
        val (middle, settled) = steady.add(cm, now)
        say("ready", middle, settled)
    }

    /** What is level at points around the ring, where the table shows beside the plate. */
    private fun surfaces(frame: Frame, guide: Lens.Guide): List<PlateGeometry.Surface> = AROUND.flatMap { (dx, dy) ->
        val x = guide.x + guide.size * (0.5f + dx)
        val y = guide.y + guide.size * (0.5f + dy)
        if (x < 0f || y < 0f || x >= width || y >= height) return@flatMap emptyList()
        frame.hitTest(x, y).mapNotNull { hit ->
            val plane = hit.trackable as? Plane ?: return@mapNotNull null
            if (plane.type != Plane.Type.HORIZONTAL_UPWARD_FACING || plane.trackingState != TrackingState.TRACKING) return@mapNotNull null
            val whole = generateSequence(plane) { it.subsumedBy }.last()
            PlateGeometry.Surface(whole.hashCode(), hit.hitPose.ty(), plane.isPoseInPolygon(hit.hitPose))
        }
    }

    // --- Any thread ---------------------------------------------------------------------------

    @Volatile private var lastSaid = ""

    private fun say(state: String, cm: Float = 0f, steady: Boolean = false) {
        if (state != "ready" && state == lastSaid) return
        lastSaid = state
        val json = JsonWriter()
        json.obj {
            field("type", "ruler")
            field("state", state)
            field("cm", cm)
            field("steady", steady)
        }
        onEvent(json.toString())
    }

    companion object {
        private const val TAG = "PlateRuler"
        private const val RETRY_MS = 250L
        private const val MAX_TRIES = 12
        private const val LOOK_MS = 60L

        /** Degrees from straight down; beyond it a round plate no longer fills a round ring. */
        private const val MAX_TILT = 15f

        /** From the middle of the ring, in shares of its width: the corners of its square and a little above and below. */
        private val AROUND = listOf(
            -0.48f to -0.48f, 0.48f to -0.48f, -0.48f to 0.48f, 0.48f to 0.48f,
            0f to 0.6f, 0f to -0.58f, -0.3f to 0.56f, 0.3f to 0.56f,
        )

        /**
         * Whether this phone can run ARCore, installed or not yet. The first answer can still be
         * on its way (it may come from Google Play), which counts as yes: [open] waits for it.
         */
        fun isPossible(context: Context): Boolean = try {
            val availability = ArCoreApk.getInstance().checkAvailability(context)
            availability.isSupported || availability.isTransient
        } catch (e: Exception) {
            false
        } catch (e: LinkageError) {
            false
        }
    }
}

/** Draws the camera's picture over the whole view. */
private class CameraBackground {
    var texture = 0
        private set
    private var program = 0
    private val corners = buffer(floatArrayOf(-1f, -1f, 1f, -1f, -1f, 1f, 1f, 1f))
    private val inPicture = buffer(FloatArray(8))

    fun create() {
        texture = IntArray(1).also { GLES20.glGenTextures(1, it, 0) }[0]
        GLES20.glBindTexture(GLES11Ext.GL_TEXTURE_EXTERNAL_OES, texture)
        for ((name, value) in listOf(
            GLES20.GL_TEXTURE_WRAP_S to GLES20.GL_CLAMP_TO_EDGE,
            GLES20.GL_TEXTURE_WRAP_T to GLES20.GL_CLAMP_TO_EDGE,
            GLES20.GL_TEXTURE_MIN_FILTER to GLES20.GL_LINEAR,
            GLES20.GL_TEXTURE_MAG_FILTER to GLES20.GL_LINEAR,
        )) GLES20.glTexParameteri(GLES11Ext.GL_TEXTURE_EXTERNAL_OES, name, value)
        program = GLES20.glCreateProgram()
        GLES20.glAttachShader(program, shader(GLES20.GL_VERTEX_SHADER, "attribute vec4 at; attribute vec2 from; varying vec2 uv; void main() { gl_Position = at; uv = from; }"))
        GLES20.glAttachShader(
            program,
            shader(
                GLES20.GL_FRAGMENT_SHADER,
                "#extension GL_OES_EGL_image_external : require\nprecision mediump float; varying vec2 uv; uniform samplerExternalOES camera; void main() { gl_FragColor = texture2D(camera, uv); }",
            ),
        )
        GLES20.glLinkProgram(program)
    }

    fun draw(frame: Frame) {
        corners.rewind()
        inPicture.rewind()
        frame.transformCoordinates2d(Coordinates2d.OPENGL_NORMALIZED_DEVICE_COORDINATES, corners, Coordinates2d.TEXTURE_NORMALIZED, inPicture)
        corners.rewind()
        inPicture.rewind()
        GLES20.glDisable(GLES20.GL_DEPTH_TEST)
        GLES20.glUseProgram(program)
        GLES20.glActiveTexture(GLES20.GL_TEXTURE0)
        GLES20.glBindTexture(GLES11Ext.GL_TEXTURE_EXTERNAL_OES, texture)
        val at = GLES20.glGetAttribLocation(program, "at")
        val from = GLES20.glGetAttribLocation(program, "from")
        GLES20.glVertexAttribPointer(at, 2, GLES20.GL_FLOAT, false, 0, corners)
        GLES20.glVertexAttribPointer(from, 2, GLES20.GL_FLOAT, false, 0, inPicture)
        GLES20.glEnableVertexAttribArray(at)
        GLES20.glEnableVertexAttribArray(from)
        GLES20.glDrawArrays(GLES20.GL_TRIANGLE_STRIP, 0, 4)
        GLES20.glDisableVertexAttribArray(at)
        GLES20.glDisableVertexAttribArray(from)
    }

    private fun shader(type: Int, source: String): Int {
        val shader = GLES20.glCreateShader(type)
        GLES20.glShaderSource(shader, source)
        GLES20.glCompileShader(shader)
        val done = IntArray(1)
        GLES20.glGetShaderiv(shader, GLES20.GL_COMPILE_STATUS, done, 0)
        if (done[0] == 0) Log.e("PlateRuler", "Shader: ${GLES20.glGetShaderInfoLog(shader)}")
        return shader
    }

    private fun buffer(values: FloatArray): FloatBuffer =
        ByteBuffer.allocateDirect(values.size * 4).order(ByteOrder.nativeOrder()).asFloatBuffer().put(values).apply { rewind() }
}
