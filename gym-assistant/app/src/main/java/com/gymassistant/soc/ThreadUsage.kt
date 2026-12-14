package com.gymassistant.soc

import java.io.File

/**
 * How much processor time each thread of this app has used, read from /proc.
 *
 * The compute test uses it to see how many threads really shared the work when the model was
 * asked to run on several cores at once.
 */
object ThreadUsage {

    /** Processor time per thread id, in scheduler ticks. Empty if /proc cannot be read. */
    class Snapshot(val ticks: Map<Int, Long>)

    fun snapshot(): Snapshot {
        val ticks = HashMap<Int, Long>()
        val tasks = runCatching { File("/proc/self/task").listFiles() }.getOrNull().orEmpty()
        for (task in tasks) {
            val id = task.name.toIntOrNull() ?: continue
            val line = runCatching { File(task, "stat").readText() }.getOrNull() ?: continue
            ticks[id] = parseTicks(line) ?: continue
        }
        return Snapshot(ticks)
    }

    /**
     * The number of threads that did a real share of the work between two snapshots: at least
     * [MIN_TICKS] of processor time and at least [MIN_SHARE] of what the busiest thread used.
     * 0 means it could not be measured.
     */
    fun busyThreads(before: Snapshot, after: Snapshot): Int {
        val used = after.ticks.map { (id, ticks) -> ticks - (before.ticks[id] ?: 0L) }
        val most = used.maxOrNull() ?: return 0
        if (most < MIN_TICKS) return 0
        return used.count { it >= MIN_TICKS && it >= most * MIN_SHARE }
    }

    /** User plus system time from one line of /proc/<pid>/task/<tid>/stat, or null if malformed. */
    fun parseTicks(stat: String): Long? {
        // The thread name sits in parentheses and may itself contain spaces and parentheses, so
        // count fields from the last ')': state is the first one after it, utime the 12th.
        val fields = stat.substringAfterLast(')', "").trim().split(' ')
        val user = fields.getOrNull(11)?.toLongOrNull() ?: return null
        val system = fields.getOrNull(12)?.toLongOrNull() ?: return null
        return user + system
    }

    private const val MIN_TICKS = 3L
    private const val MIN_SHARE = 0.2
}
