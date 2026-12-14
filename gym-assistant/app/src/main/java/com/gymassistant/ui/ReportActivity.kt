package com.gymassistant.ui

import android.content.res.ColorStateList
import android.graphics.Typeface
import android.os.Bundle
import android.view.Gravity
import android.view.View
import android.view.ViewGroup.LayoutParams.MATCH_PARENT
import android.view.ViewGroup.LayoutParams.WRAP_CONTENT
import android.widget.LinearLayout
import android.widget.TextView
import androidx.activity.enableEdgeToEdge
import androidx.appcompat.app.AppCompatActivity
import androidx.core.content.ContextCompat
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat
import com.gymassistant.R
import com.gymassistant.exercise.ExerciseType
import com.gymassistant.exercise.Grade
import com.gymassistant.exercise.SetReport
import java.util.Locale

/**
 * The report on the set just done: its score, every repetition's score, what each check
 * measured in each repetition, what already works and what to change next.
 */
class ReportActivity : AppCompatActivity() {

    private lateinit var sections: LinearLayout
    private val density get() = resources.displayMetrics.density

    override fun onCreate(savedInstanceState: Bundle?) {
        enableEdgeToEdge()
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_report)

        val root = findViewById<View>(R.id.root)
        ViewCompat.setOnApplyWindowInsetsListener(root) { view, insets ->
            val bars = insets.getInsets(
                WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout(),
            )
            view.setPadding(bars.left, bars.top, bars.right, bars.bottom)
            WindowInsetsCompat.CONSUMED
        }
        findViewById<View>(R.id.backButton).setOnClickListener { finish() }
        sections = findViewById(R.id.sections)

        show(SetReport(WorkoutLog.exercise, WorkoutLog.reps.toList()))
    }

    private fun show(report: SetReport) {
        findViewById<TextView>(R.id.title).text = getString(R.string.report_title, report.exercise.title)
        val score = findViewById<TextView>(R.id.score)
        val verdict = findViewById<TextView>(R.id.verdict)
        val facts = findViewById<TextView>(R.id.facts)

        sections.removeAllViews()
        if (report.reps.isEmpty()) {
            score.text = "–"
            verdict.text = report.verdict
            facts.text = getString(R.string.report_empty)
            return
        }

        score.text = report.score.toString()
        score.setTextColor(ScoreColors.text(this, report.score))
        verdict.text = report.verdict
        facts.text = buildList {
            val exercise = report.exercise
            add(exercise.count(report.reps.size))
            add("${report.goodReps} without a fault")
            // A punch is timed in hundredths; a lift in tenths.
            val format = if (exercise == ExerciseType.BOXING) "%.2f s %s" else "%.1f s %s"
            if (report.loweringSeconds > 0f) add(String.format(Locale.US, format, report.loweringSeconds, exercise.loweringWord))
            if (report.liftingSeconds > 0f) add(String.format(Locale.US, format, report.liftingSeconds, exercise.liftingWord))
        }.joinToString(" · ")

        heading(R.string.report_scores)
        sections.addView(
            RepTilesView(this).apply {
                wrap = true
                setReps(report.reps)
            },
            margins(top = 8),
        )

        heading(R.string.report_each_rep)
        for (row in report.rows) addCheckCard(row)

        if (report.works.isNotEmpty()) {
            heading(R.string.report_works)
            val card = card()
            for (row in report.works) {
                card.addView(line("✓", color(R.color.good), "${row.check.label}: ${row.check.praise}"))
            }
        }
        if (report.nextSteps.isNotEmpty()) {
            heading(R.string.report_next)
            val card = card()
            for ((index, step) in report.nextSteps.withIndex()) {
                card.addView(line("${index + 1}", color(R.color.info), step))
            }
        }
        if (report.notes.isNotEmpty()) {
            heading(R.string.report_notes)
            val card = card()
            for (note in report.notes) card.addView(line("•", color(R.color.text_secondary), note))
        }
    }

    /** One check: its name and verdict, what that means, and its value in every repetition. */
    private fun addCheckCard(row: SetReport.Row) {
        val card = card()
        val (pillColor, pillTextColor) = ScoreColors.of(this, row.grade)

        val top = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
        }
        top.addView(
            text(row.check.label, 16f, R.color.text_primary).apply { typeface = Typeface.create("sans-serif-medium", Typeface.NORMAL) },
            LinearLayout.LayoutParams(0, WRAP_CONTENT, 1f),
        )
        top.addView(
            text(row.grade.word, 12f, R.color.text_primary).apply {
                setTextColor(pillTextColor)
                typeface = Typeface.DEFAULT_BOLD
                setBackgroundResource(R.drawable.badge)
                backgroundTintList = ColorStateList.valueOf(pillColor)
                setPadding(dp(10), dp(3), dp(10), dp(3))
            },
        )
        card.addView(top)

        val detail = when (row.grade) {
            Grade.ON_TARGET -> row.check.praise.replaceFirstChar { it.uppercase() } + "."
            else -> row.conclusion.replaceFirstChar { it.uppercase() } + ". " + row.check.advice + "."
        }
        card.addView(text(detail, 13f, R.color.text_secondary), margins(top = 2))

        val tiles = row.values.mapIndexed { index, value ->
            val (background, foreground) = ScoreColors.of(this, row.grades[index])
            RepTilesView.Tile(value, "rep ${index + 1}", background, foreground)
        }
        card.addView(
            RepTilesView(this).apply {
                wrap = true
                setTiles(tiles, widthDp = 54)
            },
            margins(top = 10),
        )
    }

    private fun heading(textId: Int) {
        val view = TextView(this, null, 0, R.style.SectionLabel).apply { setText(textId) }
        sections.addView(view, LinearLayout.LayoutParams(WRAP_CONTENT, WRAP_CONTENT).apply { topMargin = dp(20) })
    }

    private fun card(): LinearLayout {
        val card = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setBackgroundResource(R.drawable.card)
            setPadding(dp(14), dp(12), dp(14), dp(14))
        }
        sections.addView(card, margins(top = 8))
        return card
    }

    /** A line of text with a coloured mark in front of it. */
    private fun line(mark: String, markColor: Int, body: String): View {
        val line = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            setPadding(0, dp(3), 0, dp(3))
        }
        line.addView(
            text(mark, 15f, R.color.text_primary).apply {
                setTextColor(markColor)
                typeface = Typeface.DEFAULT_BOLD
            },
            LinearLayout.LayoutParams(dp(24), WRAP_CONTENT),
        )
        line.addView(text(body, 15f, R.color.text_primary), LinearLayout.LayoutParams(0, WRAP_CONTENT, 1f))
        return line
    }

    private fun text(value: String, sizeSp: Float, colorId: Int) = TextView(this).apply {
        text = value
        textSize = sizeSp
        setTextColor(color(colorId))
    }

    private fun margins(top: Int) = LinearLayout.LayoutParams(MATCH_PARENT, WRAP_CONTENT).apply { topMargin = dp(top) }

    private fun dp(value: Int) = (value * density + 0.5f).toInt()

    private fun color(id: Int) = ContextCompat.getColor(this, id)
}
