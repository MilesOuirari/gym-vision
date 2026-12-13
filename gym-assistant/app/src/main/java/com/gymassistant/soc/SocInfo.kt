package com.gymassistant.soc

import android.opengl.EGL14
import android.opengl.EGLConfig
import android.opengl.GLES20
import android.os.Build
import java.io.File

/** Reads what the device says about its processor. */
object SocInfo {
    private const val CPU_DIR = "/sys/devices/system/cpu"

    val deviceName: String
        get() = listOf(Build.MANUFACTURER, Build.MODEL).joinToString(" ") { it.trim() }
            .replaceFirstChar { it.uppercase() }

    /** The chip's part number, such as "SM8650", or the board name on Android versions that hide it. */
    val socModel: String
        get() = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) Build.SOC_MODEL else Build.HARDWARE

    val socManufacturer: String
        get() = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) Build.SOC_MANUFACTURER else ""

    val isQualcomm: Boolean
        get() {
            val maker = socManufacturer.lowercase()
            return maker.contains("qti") || maker.contains("qualcomm") || Build.HARDWARE.lowercase() == "qcom"
        }

    /** For example "Snapdragon 8 Gen 3 (SM8650)". */
    val socDescription: String
        get() {
            val model = socModel
            val name = Snapdragon.nameFor(model)
            return when {
                name != null -> "$name ($model)"
                socManufacturer.isNotBlank() -> "$socManufacturer $model"
                else -> model
            }
        }

    /** Every core the kernel lists, with its top frequency. */
    fun cores(): List<CpuCore> {
        val listed = readText("$CPU_DIR/possible")?.let { CpuTopology.parseCpuList(it) }.orEmpty()
        val indices = listed.ifEmpty { (0 until Runtime.getRuntime().availableProcessors()).toList() }
        return indices.map { CpuCore(it, readLong("$CPU_DIR/cpu$it/cpufreq/cpuinfo_max_freq") ?: 0L) }
    }

    /** The frequency core [cpu] is running at right now, in kHz, or -1 if it cannot be read. */
    fun currentKhz(cpu: Int): Long = readLong("$CPU_DIR/cpu$cpu/cpufreq/scaling_cur_freq") ?: -1L

    /** The GPU's name as its OpenGL driver reports it, such as "Adreno (TM) 750", or null. */
    fun gpuRenderer(): String? {
        val display = EGL14.eglGetDisplay(EGL14.EGL_DEFAULT_DISPLAY)
        if (display == EGL14.EGL_NO_DISPLAY) return null
        val version = IntArray(2)
        if (!EGL14.eglInitialize(display, version, 0, version, 1)) return null
        try {
            val configAttributes = intArrayOf(
                EGL14.EGL_RENDERABLE_TYPE, EGL14.EGL_OPENGL_ES2_BIT,
                EGL14.EGL_SURFACE_TYPE, EGL14.EGL_PBUFFER_BIT,
                EGL14.EGL_NONE,
            )
            val configs = arrayOfNulls<EGLConfig>(1)
            val count = IntArray(1)
            if (!EGL14.eglChooseConfig(display, configAttributes, 0, configs, 0, 1, count, 0) || count[0] == 0) {
                return null
            }
            val context = EGL14.eglCreateContext(
                display, configs[0], EGL14.EGL_NO_CONTEXT,
                intArrayOf(EGL14.EGL_CONTEXT_CLIENT_VERSION, 2, EGL14.EGL_NONE), 0,
            )
            if (context == EGL14.EGL_NO_CONTEXT) return null
            val surface = EGL14.eglCreatePbufferSurface(
                display, configs[0], intArrayOf(EGL14.EGL_WIDTH, 1, EGL14.EGL_HEIGHT, 1, EGL14.EGL_NONE), 0,
            )
            try {
                if (surface == EGL14.EGL_NO_SURFACE || !EGL14.eglMakeCurrent(display, surface, surface, context)) {
                    return null
                }
                return GLES20.glGetString(GLES20.GL_RENDERER)
            } finally {
                EGL14.eglMakeCurrent(display, EGL14.EGL_NO_SURFACE, EGL14.EGL_NO_SURFACE, EGL14.EGL_NO_CONTEXT)
                if (surface != EGL14.EGL_NO_SURFACE) EGL14.eglDestroySurface(display, surface)
                EGL14.eglDestroyContext(display, context)
            }
        } catch (t: Throwable) {
            return null
        } finally {
            EGL14.eglTerminate(display)
        }
    }

    private fun readText(path: String): String? = try {
        File(path).readText().trim()
    } catch (e: Exception) {
        null
    }

    private fun readLong(path: String): Long? = readText(path)?.toLongOrNull()
}
