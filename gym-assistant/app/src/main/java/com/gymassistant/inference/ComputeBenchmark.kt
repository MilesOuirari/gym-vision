package com.gymassistant.inference

import android.content.Context
import android.os.SystemClock
import com.gymassistant.pose.Joint
import com.gymassistant.pose.MoveNetDecoder
import com.gymassistant.soc.CpuAffinity
import com.gymassistant.soc.CpuCore
import com.gymassistant.soc.CpuTopology
import com.gymassistant.soc.ThreadUsage

/**
 * The compute self-test: runs the pose model on every CPU core by itself, on several cores
 * together, on the GPU and on the NPU. Each run is timed and its answer is checked against the
 * known joints of [TestFigure], so a processor only passes if it computes the right pose.
 */
class ComputeBenchmark(private val context: Context, private val size: ModelSize) {

    enum class Section(val title: String, val subtitle: String) {
        CPU_CORES("Each CPU core", "One thread pinned to one core at a time"),
        CPU_THREADS("CPU cores together", "The scheduler spreads threads across the cores"),
        GPU("GPU", "Adreno, through the LiteRT GPU delegate"),
        NPU("NPU", "Hexagon, through Qualcomm AI Engine Direct"),
    }

    data class Case(
        val id: String,
        val section: Section,
        val title: String,
        val detail: String,
        val model: ModelSpec,
        val target: ComputeTarget,
        /** The core to pin the test thread to, or null to let the scheduler decide. */
        val pinnedCpu: Int? = null,
    )

    sealed interface Result {
        data class Measured(val latency: LatencyStats, val verdict: PoseCheck.Verdict, val note: String? = null) : Result {
            val pass: Boolean get() = verdict.pass
        }

        /** The test could not run on this device; [reason] says why. */
        data class Unavailable(val reason: String) : Result
    }

    private val preprocessor = FramePreprocessor()
    private val figure by lazy { TestFigure.render(size.inputSize) }

    fun cases(cores: List<CpuCore>): List<Case> {
        val float = ModelSpec(size, Precision.FP16)
        val int8 = ModelSpec(size, Precision.INT8)
        val coreCount = cores.size.coerceAtLeast(1)
        return buildList {
            for (core in cores) {
                add(
                    Case(
                        id = "core${core.index}",
                        section = Section.CPU_CORES,
                        title = "Core ${core.index}",
                        detail = "up to ${CpuTopology.formatGhz(core.maxKhz)}",
                        model = float,
                        target = ComputeTarget.Cpu(1),
                        pinnedCpu = core.index,
                    ),
                )
            }
            for (threads in listOf(1, 2, 4, coreCount).filter { it <= coreCount }.distinct()) {
                add(
                    Case(
                        id = "threads$threads",
                        section = Section.CPU_THREADS,
                        title = if (threads == 1) "1 thread" else "$threads threads",
                        detail = float.label,
                        model = float,
                        target = ComputeTarget.Cpu(threads),
                    ),
                )
            }
            add(
                Case(
                    id = "threads${coreCount}_int8",
                    section = Section.CPU_THREADS,
                    title = if (coreCount == 1) "1 thread · int8" else "$coreCount threads · int8",
                    detail = int8.label,
                    model = int8,
                    target = ComputeTarget.Cpu(coreCount),
                ),
            )
            add(Case("gpu", Section.GPU, "Adreno GPU", float.label, float, ComputeTarget.Gpu))
            add(Case("npu_int8", Section.NPU, "Hexagon NPU · int8", int8.label, int8, ComputeTarget.Npu))
            add(Case("npu_float", Section.NPU, "Hexagon NPU · float", float.label, float, ComputeTarget.Npu))
        }
    }

    /** Runs one case to completion. Blocks; call it from a worker thread. */
    fun run(case: Case): Result {
        val cpu = case.pinnedCpu ?: return runWherever(case)

        // A pinned case gets a thread of its own that ends with the case, so that the pin can
        // never carry over to the threads of a later case.
        var result: Result = Result.Unavailable("The test was interrupted")
        val thread = Thread({
            result = if (CpuAffinity.pinTo(cpu)) {
                runWherever(case)
            } else {
                Result.Unavailable(
                    if (CpuAffinity.isAvailable) "Core is offline or reserved by the system" else "Core pinning is unavailable",
                )
            }
        }, "compute-test-core$cpu")
        thread.start()
        try {
            thread.join()
        } catch (e: InterruptedException) {
            thread.join()
            Thread.currentThread().interrupt()
        }
        return result
    }

    private fun runWherever(case: Case): Result {
        if (case.target != ComputeTarget.Npu) return runOnce(case, NpuScope.NETWORK)

        // The NPU is first given the network alone, then the whole model; the first arrangement
        // that computes the right pose is the result.
        var firstFailure: Result? = null
        val failures = ArrayList<String>()
        for (scope in NpuScope.entries) {
            val result = runOnce(case, scope)
            if (result is Result.Measured && result.pass) {
                return result.copy(note = listOfNotNull(scope.description, result.note).joinToString(" · "))
            }
            if (firstFailure == null) firstFailure = result
            failures += when (result) {
                is Result.Measured -> "${scope.description}: ${describe(result.verdict)}"
                is Result.Unavailable -> "${scope.description}: ${result.reason}"
            }
        }
        return when (val failure = firstFailure) {
            is Result.Measured -> failure.copy(note = failures.joinToString(" · "))
            else -> Result.Unavailable(failures.distinct().joinToString(" · "))
        }
    }

    private fun runOnce(case: Case, npuScope: NpuScope): Result {
        val engine = try {
            PoseEngine.create(context, case.model, case.target, npuScope)
        } catch (e: EngineUnavailableException) {
            return Result.Unavailable(e.message ?: "Not available")
        }
        try {
            return measure(engine, case)
        } catch (t: Throwable) {
            return Result.Unavailable("Failed while running: ${t.message ?: t.javaClass.simpleName}")
        } finally {
            engine.close()
        }
    }

    private fun measure(engine: PoseEngine, case: Case): Result {
        val output = FloatArray(MoveNetDecoder.OUTPUT_SIZE)
        preprocessor.fill(figure, engine.input)

        // The first runs include one-off setup (kernel compilation, cache warm-up), and a core
        // that was idle needs a moment to reach full clock speed; leave both out of the timing.
        val warmUpStart = SystemClock.elapsedRealtime()
        var warmUps = 0
        while (warmUps < MAX_WARM_UPS) {
            val elapsed = SystemClock.elapsedRealtime() - warmUpStart
            if (warmUps >= MIN_WARM_UPS && elapsed >= WARM_UP_MS) break
            engine.run(output)
            warmUps++
        }

        val watchThreads = case.section == Section.CPU_THREADS
        val usageBefore = if (watchThreads) ThreadUsage.snapshot() else null
        val samples = LongArray(MAX_RUNS)
        var runs = 0
        var strayed = false
        val start = SystemClock.elapsedRealtime()
        while (runs < MAX_RUNS) {
            val elapsed = SystemClock.elapsedRealtime() - start
            if (runs >= MIN_RUNS && elapsed >= MEASURE_MS) break
            samples[runs++] = engine.run(output)
            if (case.pinnedCpu != null && CpuAffinity.currentCpu() != case.pinnedCpu) strayed = true
        }
        val busyThreads = usageBefore?.let { ThreadUsage.busyThreads(it, ThreadUsage.snapshot()) } ?: 0

        val verdict = PoseCheck.verify(output, TestFigure.JOINTS)
        val note = when {
            strayed -> "thread left the core during the test"
            busyThreads == 1 -> "the work ran on 1 thread"
            busyThreads > 1 -> "the work ran on $busyThreads threads"
            else -> null
        }
        return Result.Measured(LatencyStats.of(samples.copyOf(runs)), verdict, note)
    }

    companion object {
        /** What is wrong with an answer that failed the check, in a few words. */
        fun describe(verdict: PoseCheck.Verdict): String = when {
            !verdict.meanError.isFinite() -> "the output is not a number"
            else -> "joints off by ${(verdict.meanError * 100).toInt()}% of the image, " +
                "${verdict.misplacedJoints} of ${Joint.COUNT} misplaced, ${verdict.confidentJoints} seen"
        }

        private const val MIN_WARM_UPS = 2
        private const val MAX_WARM_UPS = 200
        private const val WARM_UP_MS = 400L
        private const val MIN_RUNS = 5
        private const val MAX_RUNS = 400
        private const val MEASURE_MS = 700L
    }
}
