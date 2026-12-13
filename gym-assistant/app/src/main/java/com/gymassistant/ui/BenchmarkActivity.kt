package com.gymassistant.ui

import android.os.Bundle
import android.view.LayoutInflater
import android.view.View
import android.view.WindowManager
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.TextView
import androidx.activity.enableEdgeToEdge
import androidx.appcompat.app.AppCompatActivity
import androidx.core.content.ContextCompat
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat
import com.google.android.material.button.MaterialButton
import com.google.android.material.button.MaterialButtonToggleGroup
import com.google.android.material.progressindicator.LinearProgressIndicator
import com.gymassistant.R
import com.gymassistant.inference.ComputeBenchmark
import com.gymassistant.inference.ComputeBenchmark.Result
import com.gymassistant.inference.ComputeBenchmark.Section
import com.gymassistant.inference.ModelSize
import com.gymassistant.inference.NpuSupport
import com.gymassistant.inference.PoseCheck
import com.gymassistant.inference.TestFigure
import com.gymassistant.soc.CpuCore
import com.gymassistant.soc.CpuTopology
import com.gymassistant.soc.SocInfo
import java.util.Locale
import java.util.concurrent.Executors
import kotlin.math.roundToInt

/** Tests every CPU core, the GPU and the NPU with the pose model, and shows how each did. */
class BenchmarkActivity : AppCompatActivity() {

    private class Row(view: View) {
        val status: TextView = view.findViewById(R.id.status)
        val value: TextView = view.findViewById(R.id.value)
        val bar: LinearProgressIndicator = view.findViewById(R.id.bar)
        val note: TextView = view.findViewById(R.id.note)
    }

    private lateinit var results: LinearLayout
    private lateinit var summary: TextView
    private lateinit var runButton: MaterialButton
    private lateinit var modelGroup: MaterialButtonToggleGroup
    private lateinit var deviceDetails: TextView

    private val worker = Executors.newSingleThreadExecutor { Thread(it, "compute-test") }
    private var cores: List<CpuCore> = emptyList()
    private val rows = HashMap<String, Row>()
    private val outcomes = LinkedHashMap<ComputeBenchmark.Case, Result>()

    /** Identifies the current run, so a stopped run's late results are ignored. */
    @Volatile private var runId = 0
    private var running = false

    override fun onCreate(savedInstanceState: Bundle?) {
        enableEdgeToEdge()
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_benchmark)
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)

        val root = findViewById<View>(R.id.root)
        ViewCompat.setOnApplyWindowInsetsListener(root) { view, insets ->
            val bars = insets.getInsets(
                WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout(),
            )
            view.setPadding(bars.left, bars.top, bars.right, bars.bottom)
            WindowInsetsCompat.CONSUMED
        }

        results = findViewById(R.id.results)
        summary = findViewById(R.id.summary)
        runButton = findViewById(R.id.runButton)
        modelGroup = findViewById(R.id.modelGroup)
        deviceDetails = findViewById(R.id.deviceDetails)

        cores = SocInfo.cores()
        findViewById<TextView>(R.id.deviceName).text = SocInfo.deviceName
        findViewById<ImageView>(R.id.figureImage).setImageBitmap(TestFigure.render(256))
        showDeviceDetails(gpu = "…", npu = "…")
        worker.execute {
            val gpu = SocInfo.gpuRenderer() ?: "unknown"
            val npu = describeNpu()
            runOnUiThread { showDeviceDetails(gpu, npu) }
        }

        modelGroup.check(R.id.modelThunder)
        findViewById<View>(R.id.backButton).setOnClickListener { finish() }
        runButton.setOnClickListener { if (running) stop() else start() }
    }

    override fun onDestroy() {
        runId++
        worker.shutdown()
        super.onDestroy()
    }

    private fun showDeviceDetails(gpu: String, npu: String) {
        deviceDetails.text = buildString {
            append("Chip  ").append(SocInfo.socDescription).append('\n')
            append("CPU  ").append(cores.size).append(" cores · ").append(CpuTopology.describe(cores)).append('\n')
            append("GPU  ").append(gpu).append('\n')
            append("NPU  ").append(npu)
        }
    }

    private fun describeNpu(): String {
        val capabilities = NpuSupport.query()
            ?: return if (SocInfo.isQualcomm) "Qualcomm runtime could not be loaded" else "not a Qualcomm chip"
        fun mark(supported: Boolean) = if (supported) "yes" else "no"
        return "Hexagon · int8 ${mark(capabilities.quantized)} · float ${mark(capabilities.float16)}"
    }

    private fun start() {
        val size = if (modelGroup.checkedButtonId == R.id.modelLightning) ModelSize.LIGHTNING else ModelSize.THUNDER
        val benchmark = ComputeBenchmark(applicationContext, size)
        val cases = benchmark.cases(cores)

        outcomes.clear()
        buildRows(cases)
        summary.visibility = View.GONE
        setRunning(true)

        val id = ++runId
        worker.execute {
            for (case in cases) {
                if (id != runId) return@execute
                runOnUiThread { if (id == runId) rows[case.id]?.status?.text = "…" }
                val result = benchmark.run(case)
                runOnUiThread { if (id == runId) onResult(case, result) }
                // A short breather so one test's heat does not slow the next.
                Thread.sleep(PAUSE_BETWEEN_CASES_MS)
            }
            runOnUiThread {
                if (id == runId) {
                    setRunning(false)
                    showSummary()
                }
            }
        }
    }

    private fun stop() {
        runId++
        setRunning(false)
    }

    private fun setRunning(value: Boolean) {
        running = value
        runButton.setText(if (value) R.string.stop_test else R.string.run_test)
        for (index in 0 until modelGroup.childCount) modelGroup.getChildAt(index).isEnabled = !value
    }

    private fun buildRows(cases: List<ComputeBenchmark.Case>) {
        results.removeAllViews()
        rows.clear()
        val inflater = LayoutInflater.from(this)
        var section: Section? = null
        for (case in cases) {
            if (case.section != section) {
                section = case.section
                results.addView(sectionHeader(case.section))
            }
            val view = inflater.inflate(R.layout.item_bench_row, results, false)
            view.findViewById<TextView>(R.id.title).text = case.title
            view.findViewById<TextView>(R.id.detail).text = case.detail
            rows[case.id] = Row(view)
            results.addView(view)
        }
    }

    private fun sectionHeader(section: Section): View {
        val density = resources.displayMetrics.density
        return LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(0, (20 * density).toInt(), 0, (4 * density).toInt())
            addView(
                TextView(context).apply {
                    text = section.title
                    textSize = 18f
                    setTextColor(color(R.color.text_primary))
                    typeface = android.graphics.Typeface.create("sans-serif-medium", android.graphics.Typeface.NORMAL)
                },
            )
            addView(
                TextView(context).apply {
                    text = section.subtitle
                    textSize = 13f
                    setTextColor(color(R.color.text_secondary))
                },
            )
        }
    }

    private fun onResult(case: ComputeBenchmark.Case, result: Result) {
        outcomes[case] = result
        val row = rows[case.id] ?: return
        when (result) {
            is Result.Measured -> {
                row.status.text = if (result.pass) "PASS" else "FAIL"
                row.status.setTextColor(color(if (result.pass) R.color.good else R.color.fault))
                row.value.text = String.format(
                    Locale.US, "%.1f ms · %.0f/s", result.latency.medianMs, result.latency.perSecond,
                )
                val notes = listOfNotNull(
                    if (result.pass) null else describeFailure(result.verdict),
                    result.note,
                )
                showNote(row, notes.joinToString(" · ").ifEmpty { null })
            }
            is Result.Unavailable -> {
                row.status.text = "N/A"
                row.status.setTextColor(color(R.color.text_secondary))
                row.value.text = ""
                showNote(row, result.reason)
            }
        }
        rescaleBars()
    }

    private fun describeFailure(verdict: PoseCheck.Verdict): String =
        if (verdict.meanError.isFinite()) {
            "wrong answer: joints off by ${(verdict.meanError * 100).roundToInt()}% of the image"
        } else {
            "wrong answer: the output is not a number"
        }

    private fun showNote(row: Row, text: String?) {
        row.note.text = text.orEmpty()
        row.note.visibility = if (text == null) View.GONE else View.VISIBLE
    }

    /** Bars compare speed, so they are drawn relative to the fastest result so far. */
    private fun rescaleBars() {
        val fastest = outcomes.values.filterIsInstance<Result.Measured>().maxOfOrNull { it.latency.perSecond } ?: return
        for ((case, result) in outcomes) {
            val row = rows[case.id] ?: continue
            if (result is Result.Measured) {
                row.bar.setIndicatorColor(color(if (result.pass) R.color.info else R.color.fault))
                row.bar.setProgressCompat((result.latency.perSecond / fastest * 1000).roundToInt(), false)
            }
        }
    }

    private fun showSummary() {
        val measured = outcomes.filterValues { it is Result.Measured }.mapValues { it.value as Result.Measured }
        val coreCases = outcomes.keys.filter { it.section == Section.CPU_CORES }
        val coresPassed = coreCases.count { (outcomes[it] as? Result.Measured)?.pass == true }

        fun verdict(section: Section): String {
            val inSection = outcomes.filterKeys { it.section == section }.values
            return when {
                inSection.any { it is Result.Measured && it.pass } -> "working"
                inSection.any { it is Result.Measured } -> "wrong results"
                else -> "not available"
            }
        }

        val lines = ArrayList<String>()
        lines += "CPU: $coresPassed of ${coreCases.size} cores passed"
        lines += "GPU: ${verdict(Section.GPU)}"
        lines += "NPU: ${verdict(Section.NPU)}"

        val fastest = measured.filterValues { it.pass }.minByOrNull { it.value.latency.medianMs }
        val slowestCore = coreCases.mapNotNull { (outcomes[it] as? Result.Measured)?.takeIf { m -> m.pass } }
            .maxByOrNull { it.latency.medianMs }
        if (fastest != null) {
            var line = String.format(
                Locale.US, "Fastest: %s at %.1f ms", fastest.key.title, fastest.value.latency.medianMs,
            )
            if (slowestCore != null && slowestCore.latency.medianMs > fastest.value.latency.medianMs) {
                line += String.format(
                    Locale.US, ", %.1f× the slowest single core",
                    slowestCore.latency.medianMs / fastest.value.latency.medianMs,
                )
            }
            lines += line
        }
        summary.text = lines.joinToString("\n")
        summary.visibility = View.VISIBLE
    }

    private fun color(id: Int) = ContextCompat.getColor(this, id)

    private companion object {
        const val PAUSE_BETWEEN_CASES_MS = 150L
    }
}
