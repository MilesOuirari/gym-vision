package com.gymassistant.ui

import android.content.Intent
import android.view.LayoutInflater
import android.view.View
import android.widget.TextView
import androidx.appcompat.app.AppCompatActivity
import com.google.android.material.bottomsheet.BottomSheetBehavior
import com.google.android.material.bottomsheet.BottomSheetDialog
import com.google.android.material.button.MaterialButton
import com.google.android.material.button.MaterialButtonToggleGroup
import com.gymassistant.R
import com.gymassistant.inference.ComputeUnit
import com.gymassistant.inference.ModelSize
import com.gymassistant.inference.PosePipeline
import com.gymassistant.soc.SocInfo
import java.util.Locale
import java.util.concurrent.Executors
import java.util.concurrent.TimeUnit

/**
 * The settings of the camera coach: start the set again, and which processor and model it runs on.
 * It reads the cores only while it is open.
 */
class EngineSheet(private val activity: AppCompatActivity, private val pipeline: PosePipeline, onRestart: () -> Unit) {

    private val view: View = LayoutInflater.from(activity).inflate(R.layout.sheet_engine, null)
    private val dialog = BottomSheetDialog(activity)
    private val status: TextView = view.findViewById(R.id.engineStatus)
    private val stats: TextView = view.findViewById(R.id.statsText)
    private val threads: MaterialButtonToggleGroup = view.findViewById(R.id.threadGroup)
    private val cores = SocInfo.cores()

    init {
        view.findViewById<View>(R.id.resetButton).setOnClickListener {
            onRestart()
            dialog.dismiss()
        }
        view.findViewById<View>(R.id.testButton).setOnClickListener {
            dialog.dismiss()
            activity.startActivity(Intent(activity, BenchmarkActivity::class.java))
        }
        setUpChoices()
        showState(pipeline.engineState)
        dialog.setContentView(view)
        dialog.behavior.state = BottomSheetBehavior.STATE_EXPANDED
        dialog.behavior.skipCollapsed = true
    }

    /** @param onClosed called once, when the sheet is gone */
    fun show(onClosed: () -> Unit) {
        val strip = view.findViewById<CoreStripView>(R.id.coreStrip)
        val sampler = Executors.newSingleThreadScheduledExecutor { Thread(it, "core-sampler") }
        if (cores.isNotEmpty()) {
            sampler.scheduleWithFixedDelay({
                val current = LongArray(cores.size) { SocInfo.currentKhz(cores[it].index) }
                activity.runOnUiThread { strip.update(cores, current) }
            }, 0, CORE_SAMPLE_MS, TimeUnit.MILLISECONDS)
        }
        dialog.setOnDismissListener {
            sampler.shutdownNow()
            onClosed()
        }
        dialog.show()
    }

    fun close() = dialog.dismiss()

    fun showFrame(frame: PosePipeline.Frame) {
        stats.text = String.format(Locale.US, "%.1f ms · %.0f fps", frame.inferenceMs, frame.framesPerSecond)
    }

    fun showState(state: PosePipeline.EngineState) {
        val target = state.target
        val model = state.model
        status.setTextColor(CoachStyle.color(activity, if (state.problem != null) R.color.warn else R.color.text_secondary))
        status.text = when {
            state.loading -> activity.getString(R.string.engine_loading, state.requested.title)
            state.problem != null -> state.problem
            target != null && model != null -> activity.getString(R.string.engine_on, model.label, target.label)
            else -> ""
        }
        if (state.loading) stats.text = ""
    }

    private fun setUpChoices() {
        val compute = view.findViewById<MaterialButtonToggleGroup>(R.id.computeGroup)
        val models = view.findViewById<MaterialButtonToggleGroup>(R.id.modelGroup)
        val config = pipeline.config
        val coreCount = cores.size.coerceAtLeast(1)

        compute.check(
            when (config.unit) {
                ComputeUnit.CPU -> R.id.computeCpu
                ComputeUnit.GPU -> R.id.computeGpu
                ComputeUnit.NPU -> R.id.computeNpu
            },
        )
        threads.check(
            when (config.cpuThreads) {
                1 -> R.id.threads1
                2 -> R.id.threads2
                4 -> R.id.threads4
                else -> R.id.threadsAll
            },
        )
        models.check(if (config.modelSize == ModelSize.LIGHTNING) R.id.modelLightning else R.id.modelThunder)
        view.findViewById<MaterialButton>(R.id.threadsAll).text = "${activity.getString(R.string.threads_all)} $coreCount"
        setThreadsEnabled(config.unit == ComputeUnit.CPU)

        compute.addOnButtonCheckedListener { _, id, checked ->
            if (!checked) return@addOnButtonCheckedListener
            val unit = when (id) {
                R.id.computeGpu -> ComputeUnit.GPU
                R.id.computeNpu -> ComputeUnit.NPU
                else -> ComputeUnit.CPU
            }
            pipeline.config = pipeline.config.copy(unit = unit)
            setThreadsEnabled(unit == ComputeUnit.CPU)
        }
        threads.addOnButtonCheckedListener { _, id, checked ->
            if (!checked) return@addOnButtonCheckedListener
            val count = when (id) {
                R.id.threads1 -> 1
                R.id.threads2 -> 2
                R.id.threads4 -> 4
                else -> coreCount
            }
            pipeline.config = pipeline.config.copy(cpuThreads = count)
        }
        models.addOnButtonCheckedListener { _, id, checked ->
            if (!checked) return@addOnButtonCheckedListener
            pipeline.config = pipeline.config.copy(modelSize = if (id == R.id.modelLightning) ModelSize.LIGHTNING else ModelSize.THUNDER)
        }
    }

    /** The thread count only applies to the CPU. */
    private fun setThreadsEnabled(enabled: Boolean) {
        for (index in 0 until threads.childCount) threads.getChildAt(index).isEnabled = enabled
    }

    private companion object {
        const val CORE_SAMPLE_MS = 500L
    }
}
