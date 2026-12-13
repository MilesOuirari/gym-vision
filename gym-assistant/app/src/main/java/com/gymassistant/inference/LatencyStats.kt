package com.gymassistant.inference

/** Summary of a set of inference timings, in milliseconds. */
data class LatencyStats(val runs: Int, val medianMs: Float, val minMs: Float, val p90Ms: Float) {
    /** Inferences per second at the median latency. */
    val perSecond: Float get() = if (medianMs > 0f) 1000f / medianMs else 0f

    companion object {
        fun of(samplesNs: LongArray): LatencyStats {
            require(samplesNs.isNotEmpty()) { "No samples" }
            val sorted = samplesNs.sortedArray()
            fun ms(ns: Long) = ns / 1_000_000f
            val middle = sorted.size / 2
            val median = if (sorted.size % 2 == 1) ms(sorted[middle]) else (ms(sorted[middle - 1]) + ms(sorted[middle])) / 2f
            val p90Index = ((sorted.size - 1) * 0.9f + 0.5f).toInt().coerceIn(0, sorted.size - 1)
            return LatencyStats(sorted.size, median, ms(sorted.first()), ms(sorted[p90Index]))
        }
    }
}
