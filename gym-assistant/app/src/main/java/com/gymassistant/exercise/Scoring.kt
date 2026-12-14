package com.gymassistant.exercise

import com.gymassistant.pose.Joint
import java.util.Locale
import kotlin.math.abs
import kotlin.math.roundToInt

/** How one aspect of a repetition measured up. */
enum class Grade(val word: String) {
    ON_TARGET("on target"),
    BORDERLINE("borderline"),
    FIX("fix"),
}

/** Which value of a repetition a check judges. */
enum class Pick {
    /** The single highest / lowest value reached, for how far the movement went. */
    HIGHEST,
    LOWEST,

    /** The highest / lowest value that was held for a moment, so one jittery frame does not count. */
    HIGHEST_HELD,
    LOWEST_HELD,

    /** No number: the check only records whether its fault happened. */
    FLAG,

    /** A duration of the repetition, in seconds. */
    TIMING,
}

/**
 * One thing a repetition is judged on, with the numbers that decide the verdict.
 *
 * A value is on target up to [target], borderline from there to [limit], and to be fixed
 * beyond [limit]; the full [weight] is lost at [worst]. Whether "beyond" means above or below
 * follows from which side of [target] [worst] lies.
 */
class CheckSpec(
    val id: String,
    /** A word or two, for tables and the live list. */
    val label: String,
    val unit: String,
    val pick: Pick,
    val target: Float,
    val limit: Float,
    val worst: Float,
    /** Points out of 100 that a repetition can lose on this check. */
    val weight: Int,
    /** The faults that make this check a "fix". With none, the value alone decides. */
    val faultIds: Set<String> = emptySet(),
    /** Advisory checks never count as more than borderline. */
    val advisory: Boolean = false,
    /** Said when the check is on target, e.g. "thighs reach parallel". */
    val praise: String,
    /** What to do about it, e.g. "Sit deeper, until your thighs are parallel to the floor". */
    val advice: String,
    val decimals: Int = 0,
) {
    private val higherIsBetter: Boolean get() = target > worst

    /** How [value] by itself rates, before considering whether the fault was held. */
    fun zone(value: Float): Grade = when {
        !isBeyond(value, target) -> Grade.ON_TARGET
        isBeyond(value, limit) -> Grade.FIX
        else -> Grade.BORDERLINE
    }

    /**
     * @param value the picked value of the repetition; ignored for [Pick.FLAG]
     * @param faultHeld whether one of [faultIds] was held against the repetition
     */
    fun judge(value: Float?, faultHeld: Boolean): CheckResult {
        if (pick == Pick.FLAG || value == null) {
            val grade = if (faultHeld) Grade.FIX else Grade.ON_TARGET
            return CheckResult(this, null, grade, if (faultHeld) weight.toFloat() else 0f)
        }
        val zone = zone(value)
        val grade = when {
            faultIds.isNotEmpty() -> when {
                faultHeld -> Grade.FIX
                zone == Grade.ON_TARGET -> Grade.ON_TARGET
                // Past the limit for an instant, but not long enough to be a fault.
                else -> Grade.BORDERLINE
            }
            advisory && zone == Grade.FIX -> Grade.BORDERLINE
            else -> zone
        }
        val lost = when (grade) {
            Grade.ON_TARGET -> 0f
            Grade.BORDERLINE -> 0.5f * weight * if (zone == Grade.FIX) 1f else fraction(value, target, limit)
            Grade.FIX -> weight * (0.5f + 0.5f * fraction(value, limit, worst))
        }
        return CheckResult(this, value, grade, lost)
    }

    fun format(value: Float): String {
        val number = if (decimals == 0) value.roundToInt().toString() else String.format(Locale.US, "%.${decimals}f", value)
        return if (unit == "°" || unit == "%") number + unit else "$number $unit".trim()
    }

    /** What to aim for, e.g. "45° or less"; null for a check without a number. */
    val aim: String?
        get() = if (pick == Pick.FLAG) null else format(target) + if (higherIsBetter) " or more" else " or less"

    private fun isBeyond(value: Float, threshold: Float): Boolean =
        if (higherIsBetter) value < threshold else value > threshold

    /** How far [value] has gone from [from] toward [to], 0..1. */
    private fun fraction(value: Float, from: Float, to: Float): Float {
        if (abs(to - from) < 1e-6f) return 1f
        return ((value - from) / (to - from)).coerceIn(0f, 1f)
    }
}

/** A number read off the body in one frame, feeding [check]. */
data class Reading(
    val check: CheckSpec,
    val value: Float,
    /** Where on the body the number belongs, for the marker on the picture. */
    val joint: Joint? = null,
) {
    val zone: Grade get() = check.zone(value)
    val text: String get() = check.format(value)
}

/** The verdict of one check on one repetition. */
data class CheckResult(
    val check: CheckSpec,
    /** Null for a check that has no number. */
    val value: Float?,
    val grade: Grade,
    val pointsLost: Float,
) {
    val valueText: String
        get() = when {
            value != null -> check.format(value)
            grade == Grade.FIX -> "no"
            else -> "yes"
        }
}

/** Collects the readings of the repetition in progress and judges them when it ends. */
class RepScorer {
    private val specs = LinkedHashMap<String, CheckSpec>()
    private val samples = HashMap<String, ArrayList<Float>>()

    fun clear() {
        specs.clear()
        samples.clear()
    }

    /**
     * @param sustained whether the movement is far enough along for form faults to mean
     *   anything; readings of the "held" kind are only collected then
     */
    fun collect(readings: List<Reading>, sustained: Boolean) {
        for (reading in readings) {
            val pick = reading.check.pick
            if (!sustained && (pick == Pick.HIGHEST_HELD || pick == Pick.LOWEST_HELD)) continue
            specs[reading.check.id] = reading.check
            samples.getOrPut(reading.check.id) { ArrayList() }.add(reading.value)
        }
    }

    /**
     * @param extra checks that are not read frame by frame, with their value (or null)
     * @param faultIds the faults held against the repetition
     */
    fun judge(extra: List<Pair<CheckSpec, Float?>>, faultIds: Set<String>): List<CheckResult> {
        val results = ArrayList<CheckResult>()
        for ((id, spec) in specs) {
            val values = samples[id]?.sorted() ?: continue
            if (values.isEmpty()) continue
            val value = when (spec.pick) {
                Pick.HIGHEST -> values.last()
                Pick.LOWEST -> values.first()
                Pick.HIGHEST_HELD -> values[((values.size - 1) * HELD_QUANTILE).roundToInt()]
                Pick.LOWEST_HELD -> values[((values.size - 1) * (1f - HELD_QUANTILE)).roundToInt()]
                Pick.FLAG, Pick.TIMING -> continue
            }
            results += spec.judge(value, spec.faultIds.any { it in faultIds })
        }
        for ((spec, value) in extra) {
            results += spec.judge(value, spec.faultIds.any { it in faultIds })
        }
        return results
    }

    companion object {
        private const val HELD_QUANTILE = 0.9f

        fun score(checks: List<CheckResult>): Int =
            (100f - checks.sumOf { it.pointsLost.toDouble() }.toFloat()).roundToInt().coerceIn(0, 100)
    }
}
