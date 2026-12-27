package com.gymassistant.ui

import com.gymassistant.exercise.ExerciseType
import com.gymassistant.exercise.Grade
import com.gymassistant.exercise.RepResult
import com.gymassistant.exercise.SetReport
import com.gymassistant.pose.Joint
import com.gymassistant.spot.Spot
import com.gymassistant.spot.SpotSetup
import java.util.Locale

/**
 * Writes a set as the `SetRecord` JSON of the web interface's contract
 * (web/src/contracts/bridge.ts). Plain Kotlin, no Android classes.
 *
 * Frames are in the upright camera image, unmirrored, as [MotionFrame] describes; their `tMs`
 * counts from the first frame of the repetition.
 */
object SetRecordJson {

    /** The current set of [WorkoutLog], or "" when it has no repetitions. */
    fun ofWorkoutLog(): String =
        of(WorkoutLog.exercise, WorkoutLog.reps.toList(), WorkoutLog.motions.toList(), WorkoutLog.finishedAtMs, WorkoutLog.spot, WorkoutLog.spotSetup)

    /**
     * @param motions the movement of each repetition, in the order of [reps]; missing ones count as none
     * @param finishedAtMs ms since 1970 when the set ended
     */
    fun of(exercise: ExerciseType, reps: List<RepResult>, motions: List<RepMotion>, finishedAtMs: Long, spot: Spot? = null, setup: SpotSetup? = null): String {
        if (reps.isEmpty()) return ""
        val report = SetReport(exercise, reps)
        val motionOf = { index: Int -> motions.getOrNull(index) ?: RepMotion.EMPTY }

        val json = JsonWriter()
        json.obj {
            field("exercise", exercise.name)
            field("exerciseTitle", exercise.title)
            field("finishedAt", finishedAtMs)
            field("score", report.score)
            field("goodReps", report.goodReps)
            field("verdict", report.verdict)
            field("loweringSeconds", report.loweringSeconds)
            field("liftingSeconds", report.liftingSeconds)
            field("loweringWord", exercise.loweringWord)
            field("liftingWord", exercise.liftingWord)
            field("repWord", exercise.repWord)
            stringArray("works", report.works.map { "${it.check.label}: ${it.check.praise}" })
            stringArray("nextSteps", report.nextSteps)
            stringArray("notes", report.notes)
            array("checks") {
                for (row in report.rows) obj {
                    field("id", row.check.id)
                    field("title", row.check.label)
                    field("aim", row.check.aim)
                    field("grade", gradeName(row.grade))
                    field("conclusion", row.conclusion)
                    stringArray("values", row.values)
                    array("grades") { for (grade in row.grades) value(grade?.let(::gradeName)) }
                    stringArray("joints", checkJoints(row.check.id, row.check.faultIds, reps, motions).map(::jointName))
                }
            }
            if (spot != null) obj("spot") {
                field("lift", setup?.lift?.id.orEmpty())
                field("load", setup?.lift?.load ?: 0f)
                field("goal", setup?.goal ?: 0)
                field("reserve", setup?.reserve ?: 2)
                field("scaled", spot.scaled)
                field("limit", spot.limit)
                field("own", (setup?.limit ?: 0f) > 0f)
                field("failed", spot.failed)
                array("speeds") { for (speed in spot.speeds) if (speed == null) value(null as String?) else value(speed) }
                array("left") { spot.left?.let { value(it.low.toLong()); value(it.likely.toLong()); value(it.high.toLong()) } }
            }
            array("reps") {
                for ((index, rep) in reps.withIndex()) obj {
                    field("number", rep.number)
                    field("score", rep.score)
                    field("correct", rep.correct)
                    field("durationMs", rep.durationMs)
                    array("faults") {
                        for (fault in rep.faults) obj {
                            field("id", fault.id)
                            field("message", fault.message)
                            stringArray("joints", fault.joints.sortedBy { it.ordinal }.map(::jointName))
                        }
                    }
                    array("frames") {
                        for (frame in RepFrameRecorder.evenlySpaced(motionOf(index).frames, RepFrameRecorder.MAX_FRAMES)) obj {
                            field("tMs", frame.tMs)
                            array("points") {
                                for (j in 0 until Joint.COUNT) array {
                                    value(frame.points[j * 3])
                                    value(frame.points[j * 3 + 1])
                                    value(frame.points[j * 3 + 2])
                                }
                            }
                        }
                    }
                }
            }
        }
        return json.toString()
    }

    /** 'on_target' | 'borderline' | 'fix'. */
    fun gradeName(grade: Grade): String = grade.name.lowercase(Locale.ROOT)

    /** The contract's name of a joint, e.g. "left_shoulder". */
    fun jointName(joint: Joint): String = joint.name.lowercase(Locale.ROOT)

    /**
     * The joints a check is about: those of the faults linked to it, whether held against a rep or
     * only seen during one; failing that, where its readings were taken.
     */
    fun checkJoints(checkId: String, faultIds: Set<String>, reps: List<RepResult>, motions: List<RepMotion>): List<Joint> {
        val joints = HashSet<Joint>()
        for (rep in reps) for (fault in rep.faults) if (fault.id in faultIds) joints += fault.joints
        for (motion in motions) for ((id, faultJoints) in motion.faultJoints) if (id in faultIds) joints += faultJoints
        if (joints.isEmpty()) for (motion in motions) motion.checkJoints[checkId]?.let(joints::addAll)
        return joints.sortedBy { it.ordinal }
    }

    /** [text] as a JavaScript / JSON string literal, safe to splice into evaluateJavascript. */
    fun quote(text: String): String = StringBuilder(text.length + 16).also { JsonWriter.appendQuoted(it, text) }.toString()
}

/** A minimal streaming JSON writer: enough for [SetRecordJson], with no dependencies. */
class JsonWriter {
    private val out = StringBuilder(4096)
    private val first = ArrayList<Boolean>()

    private fun separate() {
        if (first.isEmpty()) return
        if (first.last()) first[first.size - 1] = false else out.append(',')
    }

    private fun key(name: String) {
        separate()
        appendQuoted(out, name)
        out.append(':')
        // The value that follows must not add another separator.
        first.add(true)
    }

    private fun afterKeyedValue() {
        first.removeAt(first.size - 1)
    }

    fun obj(body: JsonWriter.() -> Unit) {
        separate()
        out.append('{')
        first.add(true)
        body()
        first.removeAt(first.size - 1)
        out.append('}')
    }

    fun array(body: JsonWriter.() -> Unit) {
        separate()
        out.append('[')
        first.add(true)
        body()
        first.removeAt(first.size - 1)
        out.append(']')
    }

    fun obj(name: String, body: JsonWriter.() -> Unit) {
        key(name)
        obj(body)
        afterKeyedValue()
    }

    fun array(name: String, body: JsonWriter.() -> Unit) {
        key(name)
        array(body)
        afterKeyedValue()
    }

    fun stringArray(name: String, values: List<String>) = array(name) { values.forEach { value(it) } }

    fun value(text: String?) {
        separate()
        if (text == null) out.append("null") else appendQuoted(out, text)
    }

    fun value(number: Long) {
        separate()
        out.append(number)
    }

    fun value(number: Float) {
        separate()
        out.append(formatNumber(number))
    }

    fun value(flag: Boolean) {
        separate()
        out.append(flag)
    }

    fun field(name: String, text: String?) { key(name); value(text); afterKeyedValue() }
    fun field(name: String, number: Int) { key(name); value(number.toLong()); afterKeyedValue() }
    fun field(name: String, number: Long) { key(name); value(number); afterKeyedValue() }
    fun field(name: String, number: Float) { key(name); value(number); afterKeyedValue() }
    fun field(name: String, flag: Boolean) { key(name); value(flag); afterKeyedValue() }

    override fun toString(): String = out.toString()

    companion object {
        /** Finite numbers with at most 4 decimals ("0.5", "12", "0.1235"); NaN and infinities become 0. */
        fun formatNumber(number: Float): String {
            if (!number.isFinite()) return "0"
            val rounded = Math.round(number.toDouble() * 10_000.0) / 10_000.0
            if (rounded == Math.rint(rounded) && kotlin.math.abs(rounded) < 1e15) return rounded.toLong().toString()
            return String.format(Locale.ROOT, "%.4f", rounded).trimEnd('0').trimEnd('.')
        }

        fun appendQuoted(out: StringBuilder, text: String) {
            out.append('"')
            for (c in text) {
                when (c) {
                    '"' -> out.append("\\\"")
                    '\\' -> out.append("\\\\")
                    '\n' -> out.append("\\n")
                    '\r' -> out.append("\\r")
                    '\t' -> out.append("\\t")
                    '<' -> out.append("\\u003c")
                    '\u2028' -> out.append("\\u2028")
                    '\u2029' -> out.append("\\u2029")
                    else -> if (c < ' ') out.append(String.format(Locale.ROOT, "\\u%04x", c.code)) else out.append(c)
                }
            }
            out.append('"')
        }
    }
}
