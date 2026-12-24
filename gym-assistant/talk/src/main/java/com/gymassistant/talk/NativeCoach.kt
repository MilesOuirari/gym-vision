package com.gymassistant.talk

import android.os.Build
import java.io.File
import java.io.IOException

/** The native library behind the three models, in the build that suits this phone's processor. */
internal object NativeCoach {

    /** Throws UnsatisfiedLinkError where it cannot run. */
    fun load() = System.loadLibrary(library(Build.SUPPORTED_ABIS.firstOrNull(), features))

    /** The library is built for processors with dot product instructions; others would crash on it. */
    val runs: Boolean by lazy { supports(Build.SUPPORTED_ABIS.firstOrNull(), features) }

    fun supports(abi: String?, features: Set<String>): Boolean = when (abi) {
        "arm64-v8a" -> "asimddp" in features && "asimdhp" in features
        "x86_64" -> true
        else -> false
    }

    fun library(abi: String?, features: Set<String>): String = if (abi == "arm64-v8a" && "i8mm" in features) "coach8" else "coach"

    private val features: Set<String> by lazy {
        try { File("/proc/cpuinfo").useLines { lines -> featuresIn(lines) } } catch (e: IOException) { emptySet() }
    }

    /** What every core can do: cores of one phone may differ. */
    fun featuresIn(cpuInfo: Sequence<String>): Set<String> =
        cpuInfo.filter { it.startsWith("Features") }
            .map { it.substringAfter(':').trim().split(' ').toSet() }
            .reduceOrNull { all, core -> all intersect core }
            .orEmpty()
}
