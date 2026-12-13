package com.gymassistant.soc

/** Pins the calling thread to chosen CPU cores, through a small native library. */
object CpuAffinity {
    /** False if the native library is missing; every call then reports failure. */
    val isAvailable: Boolean = try {
        System.loadLibrary("cpu_affinity")
        true
    } catch (t: Throwable) {
        false
    }

    /** The calling thread's allowed cores as a bit mask (bit n = core n), or 0 if unknown. */
    fun currentMask(): Long = if (isAvailable) nativeGetAffinity() else 0L

    /** Restricts the calling thread to one core. Fails for cores that are offline or off-limits. */
    fun pinTo(cpu: Int): Boolean = cpu in 0..63 && setMask(1L shl cpu)

    fun setMask(mask: Long): Boolean = isAvailable && mask != 0L && nativeSetAffinity(mask) == 0

    /** The core the calling thread is executing on at this instant, or -1. */
    fun currentCpu(): Int = if (isAvailable) nativeCurrentCpu() else -1

    @JvmStatic
    private external fun nativeSetAffinity(mask: Long): Int

    @JvmStatic
    private external fun nativeGetAffinity(): Long

    @JvmStatic
    private external fun nativeCurrentCpu(): Int
}
