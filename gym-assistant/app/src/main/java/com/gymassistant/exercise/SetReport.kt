package com.gymassistant.exercise

import kotlin.math.roundToInt

/**
 * What a set of repetitions showed, check by check: the numbers of every rep, what already
 * works, and what to change next time.
 */
class SetReport(val exercise: ExerciseType, val reps: List<RepResult>) {

    /** One check across all the repetitions of the set. */
    class Row(
        val check: CheckSpec,
        /** The value in each repetition, in order; "–" where it could not be measured. */
        val values: List<String>,
        /** The grade in each repetition; null where it could not be measured. */
        val grades: List<Grade?>,
        /** The worst grade any repetition got. */
        val grade: Grade,
        val conclusion: String,
        val pointsLost: Float,
    )

    /** Mean of the repetition scores, or 0 for an empty set. */
    val score: Int = if (reps.isEmpty()) 0 else reps.map { it.score }.average().roundToInt()

    val goodReps: Int = reps.count { it.correct }

    /** Average seconds on the way down and on the way up; 0 where it was not timed. */
    val loweringSeconds: Float = averageSeconds(reps.map { it.loweringMs })
    val liftingSeconds: Float = averageSeconds(reps.map { it.liftingMs })

    val rows: List<Row> = buildRows()

    /** Checks that were on target in every repetition. */
    val works: List<Row> = rows.filter { it.grade == Grade.ON_TARGET }

    /** The most costly problems first, at most three, each with what to do about it. */
    val nextSteps: List<String> = rows
        .filter { it.grade != Grade.ON_TARGET }
        .sortedByDescending { it.pointsLost }
        .take(MAX_NEXT_STEPS)
        .map { row ->
            // Only the repetitions that missed the target say what there is to change.
            val missed = row.values
                .filterIndexed { index, _ -> row.grades[index] != null && row.grades[index] != Grade.ON_TARGET }
                .filter { it != "yes" && it != "no" }
                .distinct()
            val aim = row.check.aim
            val now = if (missed.isEmpty() || aim == null) "" else " Now ${missed.joinToString(", ")}; aim for $aim."
            "${row.check.advice}.$now"
        }

    /** Observations that are not faults, such as slowing down toward the end. */
    val notes: List<String> = buildNotes()

    val verdict: String = when {
        reps.isEmpty() -> "No repetitions yet."
        rows.none { it.grade != Grade.ON_TARGET } -> "Clean set: every check on target in every rep."
        score >= 90 -> "Solid, repeatable technique with small things to tidy up."
        score >= 75 -> "A good set with a few things to tighten up."
        else -> "Several things to fix before adding weight or reps."
    }

    private fun buildRows(): List<Row> {
        // Keep the checks in the order the exercise lists them, across all reps.
        val order = LinkedHashMap<String, CheckSpec>()
        for (rep in reps) for (result in rep.checks) order.putIfAbsent(result.check.id, result.check)

        return order.values.map { check ->
            val perRep = reps.map { rep -> rep.checks.firstOrNull { it.check.id == check.id } }
            val measured = perRep.filterNotNull()
            val grade = measured.maxOf { it.grade }
            val affected = perRep.withIndex().filter { it.value?.grade == grade }.map { it.index + 1 }
            val where = when {
                affected.size == reps.size && reps.size > 1 -> "every rep"
                affected.size == 1 -> "rep ${affected.first()}"
                else -> "reps ${affected.joinToString(", ")}"
            }
            val conclusion = when (grade) {
                Grade.ON_TARGET -> "on target, ${check.praise}"
                Grade.BORDERLINE -> "borderline in $where"
                Grade.FIX -> "fix in $where"
            }
            Row(
                check = check,
                values = perRep.map { it?.valueText ?: NOT_MEASURED },
                grades = perRep.map { it?.grade },
                grade = grade,
                conclusion = conclusion,
                pointsLost = measured.sumOf { it.pointsLost.toDouble() }.toFloat(),
            )
        }
    }

    private fun averageSeconds(times: List<Long>): Float {
        val timed = times.filter { it > 0 }
        return if (timed.isEmpty()) 0f else (timed.average() / 1000.0).toFloat()
    }

    private fun buildNotes(): List<String> = buildList {
        // What slows down as a set wears on: the push against the load, or a punch's strike.
        val fast = exercise.isQuick
        val times = reps.map { if (fast) it.loweringMs else it.liftingMs }.filter { it > 0 }
        if (times.size >= 3 && times.size == reps.size) {
            // A quick movement is over in a few camera frames, so compare halves of the set, not single reps.
            val first = if (fast) times.take(times.size / 2).average().toFloat() else times.first().toFloat()
            val last = if (fast) times.takeLast(times.size / 2).average().toFloat() else times.last().toFloat()
            if (last >= first * FATIGUE_SLOWDOWN && (!fast || times.size >= 6)) {
                val percent = ((last / first - 1f) * 100f).roundToInt()
                add(
                    if (fast) {
                        "The ${exercise.loweringWord} took $percent% longer in the second half of the set: a sign of fatigue."
                    } else {
                        "The way up took $percent% longer by rep ${reps.size} than in rep 1: a sign of fatigue."
                    },
                )
            }
        }
        val best = reps.maxByOrNull { it.score }
        val worst = reps.minByOrNull { it.score }
        if (best != null && worst != null && best.score - worst.score >= 10) {
            add("Best rep: ${best.number} (${best.score}). Weakest: ${worst.number} (${worst.score}).")
        }
    }

    companion object {
        const val NOT_MEASURED = "–"
        private const val MAX_NEXT_STEPS = 3
        private const val FATIGUE_SLOWDOWN = 1.2f
    }
}
