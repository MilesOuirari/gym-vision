package com.gymassistant.soc

import java.util.Locale

data class CpuCore(
    val index: Int,
    /** Highest frequency the core can run at, in kHz; 0 if the system will not say. */
    val maxKhz: Long,
)

/** Cores that share a maximum frequency: on a Snapdragon, one tier of the CPU (prime, performance, efficiency). */
data class CpuCluster(val maxKhz: Long, val cores: List<Int>)

object CpuTopology {
    /** Groups cores into tiers, fastest first. */
    fun clusters(cores: List<CpuCore>): List<CpuCluster> =
        cores.groupBy { it.maxKhz }
            .map { (maxKhz, members) -> CpuCluster(maxKhz, members.map { it.index }.sorted()) }
            .sortedByDescending { it.maxKhz }

    /** How many cores are nearly as fast as the fastest: the small ones would only hold the others up. */
    fun strong(cores: List<CpuCore>): Int {
        val top = cores.maxOfOrNull { it.maxKhz } ?: 0
        return if (top <= 0) (cores.size / 2).coerceAtLeast(1) else cores.count { it.maxKhz >= top * 0.7 }
    }

    /** For example "2 × 4.32 GHz + 6 × 3.53 GHz". */
    fun describe(cores: List<CpuCore>): String {
        if (cores.isEmpty()) return "unknown"
        if (cores.all { it.maxKhz <= 0 }) return "${cores.size} cores"
        return clusters(cores).joinToString(" + ") { "${it.cores.size} × ${formatGhz(it.maxKhz)}" }
    }

    fun formatGhz(khz: Long): String =
        if (khz <= 0) "? GHz" else String.format(Locale.US, "%.2f GHz", khz / 1_000_000.0)

    /** Parses a kernel CPU list such as "0-3,6-7" into core indices. */
    fun parseCpuList(text: String): List<Int> = buildList {
        for (part in text.trim().split(',')) {
            if (part.isBlank()) continue
            val bounds = part.trim().split('-')
            val first = bounds.first().toIntOrNull() ?: continue
            val last = bounds.last().toIntOrNull() ?: continue
            for (cpu in first..last) add(cpu)
        }
    }
}

object Snapdragon {
    private val NAMES = mapOf(
        "SM8850" to "Snapdragon 8 Elite Gen 5",
        "SM8750" to "Snapdragon 8 Elite",
        "SM8735" to "Snapdragon 8s Gen 4",
        "SM8650" to "Snapdragon 8 Gen 3",
        "SM8635" to "Snapdragon 8s Gen 3",
        "SM8550" to "Snapdragon 8 Gen 2",
        "SM8475" to "Snapdragon 8+ Gen 1",
        "SM8450" to "Snapdragon 8 Gen 1",
        "SM8350" to "Snapdragon 888",
        "SM8250" to "Snapdragon 865",
        "SM8150" to "Snapdragon 855",
        "SM7675" to "Snapdragon 7+ Gen 3",
        "SM7550" to "Snapdragon 7 Gen 3",
        "SM7475" to "Snapdragon 7+ Gen 2",
        "SM7450" to "Snapdragon 7 Gen 1",
        "SM7325" to "Snapdragon 778G",
        "SM6450" to "Snapdragon 6 Gen 1",
    )

    /** The marketing name for a part number such as "SM8650-AB", or null if it is not in the table. */
    fun nameFor(socModel: String): String? {
        val key = socModel.trim().uppercase(Locale.US)
        return NAMES.entries.firstOrNull { key.startsWith(it.key) }?.value
    }
}
