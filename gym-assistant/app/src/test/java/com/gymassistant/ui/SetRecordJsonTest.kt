package com.gymassistant.ui

import com.gymassistant.exercise.CheckSpec
import com.gymassistant.exercise.ExerciseType
import com.gymassistant.exercise.Fault
import com.gymassistant.exercise.Grade
import com.gymassistant.exercise.Pick
import com.gymassistant.exercise.RepResult
import com.gymassistant.pose.Joint
import com.gymassistant.spot.Call
import com.gymassistant.spot.Left
import com.gymassistant.spot.Lift
import com.gymassistant.spot.Spot
import com.gymassistant.spot.SpotSetup
import org.json.JSONArray
import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config

/** The set as the web interface receives it: web/src/contracts/bridge.ts, SetRecord. */
@RunWith(RobolectricTestRunner::class)
@Config(sdk = [35])
class SetRecordJsonTest {

    private val depth = CheckSpec(
        id = "squat_depth", label = "Depth", unit = "°", pick = Pick.HIGHEST,
        target = 90f, limit = 75f, worst = 45f, weight = 40, faultIds = setOf("squat_shallow"),
        praise = "thighs reach parallel", advice = "Sit deeper",
    )
    private val knees = CheckSpec(
        id = "squat_knees", label = "Knees \"out\"", unit = "", pick = Pick.FLAG,
        target = 0f, limit = 0f, worst = 1f, weight = 20, faultIds = setOf("squat_knees_in"),
        praise = "knees track the toes", advice = "Push the knees out",
    )
    private val tempo = CheckSpec(
        id = "squat_tempo", label = "Tempo", unit = "s", pick = Pick.TIMING,
        target = 1.5f, limit = 1f, worst = 0.5f, weight = 10, advisory = true,
        praise = "controlled", advice = "Slow down", decimals = 1,
    )
    private val shallow = Fault("squat_shallow", "Go deeper", "Deeper", setOf(Joint.LEFT_HIP, Joint.LEFT_KNEE))
    private val kneesIn = Fault("squat_knees_in", "Knees out", "Knees", setOf(Joint.RIGHT_KNEE, Joint.LEFT_KNEE))

    private fun reps(): List<RepResult> {
        val good = listOf(depth.judge(95f, false), knees.judge(null, false), tempo.judge(2f, false))
        val bad = listOf(depth.judge(60f, true), knees.judge(null, true))
        return listOf(
            RepResult(1, true, emptyList(), 1f, 2400, score = 100, checks = good, loweringMs = 1200, liftingMs = 1000),
            RepResult(2, false, listOf(shallow, kneesIn), 0.6f, 2100, score = 58, checks = bad, loweringMs = 900, liftingMs = 1100),
        )
    }

    private fun motion(frames: Int, tempoJoint: Joint? = null) = RepMotion(
        frames = List(frames) { i -> MotionFrame(i * 33L, FloatArray(Joint.COUNT * 3) { k -> (k % 3) * 0.25f + i * 0.001f }) },
        checkJoints = if (tempoJoint == null) emptyMap() else mapOf("squat_tempo" to setOf(tempoJoint)),
    )

    private fun record(): JSONObject {
        val json = SetRecordJson.of(ExerciseType.SQUAT, reps(), listOf(motion(150, Joint.LEFT_HIP), motion(12)), 1_766_000_000_000L)
        return JSONObject(json)
    }

    @Test
    fun `an empty set is the empty string`() {
        assertEquals("", SetRecordJson.of(ExerciseType.SQUAT, emptyList(), emptyList(), 0))
    }

    @Test
    fun `what the spotter saw goes along with the set`() {
        assertFalse(record().has("spot"))
        val spot = Spot(listOf(0.7f, null, 0.42f), scaled = true, limit = 0.28f, left = Left(1, 2, 4), call = Call.RACK)
        val setup = SpotSetup(listOf(Lift("back_squat", "Barbell", 82.5f, 2.5f, 20f, reps = 8)), heightCm = 180f, reserve = 3, limit = 0.28f)
        val seen = JSONObject(SetRecordJson.of(ExerciseType.SQUAT, reps(), listOf(motion(5), motion(5)), 1, spot, setup)).getJSONObject("spot")
        assertEquals(setOf("lift", "load", "goal", "reserve", "scaled", "limit", "own", "failed", "speeds", "left"), seen.keys().asSequence().toSet())
        assertEquals("back_squat", seen.getString("lift"))
        assertEquals(82.5, seen.getDouble("load"), 0.001)
        assertEquals(8 to 3, seen.getInt("goal") to seen.getInt("reserve"))
        assertTrue(seen.getBoolean("scaled") && seen.getBoolean("own") && !seen.getBoolean("failed"))
        assertEquals(0.42, seen.getJSONArray("speeds").getDouble(2), 0.001)
        assertTrue(seen.getJSONArray("speeds").isNull(1))
        assertEquals("[1,2,4]", seen.getJSONArray("left").toString())
        val bare = JSONObject(SetRecordJson.of(ExerciseType.SQUAT, reps(), listOf(motion(5), motion(5)), 1, spot.copy(left = null))).getJSONObject("spot")
        assertEquals(0, bare.getJSONArray("left").length())
        assertEquals("", bare.getString("lift"))
    }

    @Test
    fun `every field of SetRecord is there with the right type`() {
        val set = record()
        val expected = listOf(
            "exercise", "exerciseTitle", "finishedAt", "score", "goodReps", "verdict", "loweringSeconds",
            "liftingSeconds", "loweringWord", "liftingWord", "repWord", "works", "nextSteps", "notes", "checks", "reps",
        )
        assertEquals(expected.toSet(), set.keys().asSequence().toSet())
        assertEquals("SQUAT", set.getString("exercise"))
        assertEquals("Squat", set.getString("exerciseTitle"))
        assertEquals(1_766_000_000_000L, set.getLong("finishedAt"))
        assertEquals(79, set.getInt("score"))
        assertEquals(1, set.getInt("goodReps"))
        assertTrue(set.get("verdict") is String)
        assertEquals(1.05, set.getDouble("loweringSeconds"), 1e-4)
        assertEquals(1.05, set.getDouble("liftingSeconds"), 1e-4)
        assertEquals("down", set.getString("loweringWord"))
        assertEquals("up", set.getString("liftingWord"))
        assertEquals("rep", set.getString("repWord"))
        for (key in listOf("works", "nextSteps", "notes")) {
            val list = set.getJSONArray(key)
            for (i in 0 until list.length()) assertTrue(list.get(i) is String)
        }
        assertTrue(set.getJSONArray("works").length() >= 1)
        assertTrue(set.getJSONArray("nextSteps").length() >= 1)
    }

    @Test
    fun `checks carry grades in the contract's words and the joints of their faults`() {
        val checks = record().getJSONArray("checks")
        assertEquals(3, checks.length())
        val byId = (0 until checks.length()).associate { checks.getJSONObject(it).let { c -> c.getString("id") to c } }
        for (check in byId.values) {
            assertEquals(
                setOf("id", "title", "aim", "grade", "conclusion", "values", "grades", "joints"),
                check.keys().asSequence().toSet(),
            )
            assertTrue(check.getString("grade") in setOf("on_target", "borderline", "fix"))
            assertEquals(2, check.getJSONArray("values").length())
            assertEquals(2, check.getJSONArray("grades").length())
        }

        val depthRow = byId.getValue("squat_depth")
        assertEquals("Depth", depthRow.getString("title"))
        assertEquals("90° or more", depthRow.getString("aim"))
        assertEquals("fix", depthRow.getString("grade"))
        assertEquals(listOf("95°", "60°"), depthRow.getJSONArray("values").strings())
        assertEquals(listOf("on_target", "fix"), depthRow.getJSONArray("grades").strings())
        assertEquals(listOf("left_hip", "left_knee"), depthRow.getJSONArray("joints").strings())

        val kneeRow = byId.getValue("squat_knees")
        assertEquals("Knees \"out\"", kneeRow.getString("title"))
        assertTrue(kneeRow.isNull("aim"))
        assertEquals(listOf("yes", "no"), kneeRow.getJSONArray("values").strings())
        assertEquals(listOf("left_knee", "right_knee"), kneeRow.getJSONArray("joints").strings())

        // Measured in rep 1 only: the other rep's grade is null. No fault: its reading's joint.
        val tempoRow = byId.getValue("squat_tempo")
        assertEquals(listOf("2.0 s", SetRecordJsonTestValues.NOT_MEASURED), tempoRow.getJSONArray("values").strings())
        assertEquals("on_target", tempoRow.getJSONArray("grades").getString(0))
        assertTrue(tempoRow.getJSONArray("grades").isNull(1))
        assertEquals(listOf("left_hip"), tempoRow.getJSONArray("joints").strings())
    }

    @Test
    fun `reps carry their faults and at most 60 frames of 17 named-order points`() {
        val reps = record().getJSONArray("reps")
        assertEquals(2, reps.length())
        val first = reps.getJSONObject(0)
        assertEquals(setOf("number", "score", "correct", "durationMs", "faults", "frames"), first.keys().asSequence().toSet())
        assertEquals(1, first.getInt("number"))
        assertEquals(100, first.getInt("score"))
        assertEquals(true, first.getBoolean("correct"))
        assertEquals(2400L, first.getLong("durationMs"))
        assertEquals(0, first.getJSONArray("faults").length())

        val frames = first.getJSONArray("frames")
        assertEquals(RepFrameRecorder.MAX_FRAMES, frames.length())
        assertEquals(0L, frames.getJSONObject(0).getLong("tMs"))
        assertEquals(149 * 33L, frames.getJSONObject(frames.length() - 1).getLong("tMs"))
        for (i in 0 until frames.length()) {
            val frame = frames.getJSONObject(i)
            assertEquals(setOf("tMs", "points"), frame.keys().asSequence().toSet())
            val points = frame.getJSONArray("points")
            assertEquals(17, points.length())
            for (j in 0 until 17) {
                val point = points.getJSONArray(j)
                assertEquals(3, point.length())
                for (k in 0 until 3) assertTrue(point.get(k) is Number)
            }
        }
        assertEquals(0.5, frames.getJSONObject(0).getJSONArray("points").getJSONArray(4).getDouble(2), 1e-6)

        val second = reps.getJSONObject(1)
        assertFalse(second.getBoolean("correct"))
        assertEquals(12, second.getJSONArray("frames").length())
        val faults = second.getJSONArray("faults")
        assertEquals(2, faults.length())
        val fault = faults.getJSONObject(0)
        assertEquals(setOf("id", "message", "joints"), fault.keys().asSequence().toSet())
        assertEquals("squat_shallow", fault.getString("id"))
        assertEquals("Go deeper", fault.getString("message"))
        assertEquals(listOf("left_hip", "left_knee"), fault.getJSONArray("joints").strings())
    }

    @Test
    fun `joint names are the contract's, in its order`() {
        val contract = listOf(
            "nose", "left_eye", "right_eye", "left_ear", "right_ear", "left_shoulder", "right_shoulder",
            "left_elbow", "right_elbow", "left_wrist", "right_wrist", "left_hip", "right_hip",
            "left_knee", "right_knee", "left_ankle", "right_ankle",
        )
        assertEquals(contract, Joint.entries.map(SetRecordJson::jointName))
        assertEquals(listOf("on_target", "borderline", "fix"), Grade.entries.map(SetRecordJson::gradeName))
    }

    @Test
    fun `missing motion means no frames, and the log's own set exports`() {
        val json = JSONObject(SetRecordJson.of(ExerciseType.BOXING, reps(), emptyList(), 5))
        assertEquals("punch", json.getString("repWord"))
        assertEquals(0, json.getJSONArray("reps").getJSONObject(0).getJSONArray("frames").length())

        WorkoutLog.clear(ExerciseType.SQUAT)
        assertEquals("", SetRecordJson.ofWorkoutLog())
        val before = WorkoutLog.setId
        reps().forEach { WorkoutLog.add(ExerciseType.SQUAT, it, motion(5), nowMs = 42) }
        assertEquals(before, WorkoutLog.setId)
        assertEquals(2, WorkoutLog.motions.size)
        val logged = JSONObject(SetRecordJson.ofWorkoutLog())
        assertEquals(42L, logged.getLong("finishedAt"))
        assertEquals(5, logged.getJSONArray("reps").getJSONObject(1).getJSONArray("frames").length())
        // Rep 1 again starts a new set.
        WorkoutLog.add(ExerciseType.SQUAT, reps().first())
        assertEquals(before + 1, WorkoutLog.setId)
        assertEquals(listOf(RepMotion.EMPTY), WorkoutLog.motions)
    }

    @Test
    fun `quoting survives anything a string can hold`() {
        val text = "a\"b\\c\nd\te</script>\u2028\u0001é"
        val quoted = SetRecordJson.quote(text)
        assertFalse(quoted.contains("</"))
        assertEquals(text, JSONArray("[$quoted]").getString(0))
        assertEquals("0", JsonWriter.formatNumber(Float.NaN))
        assertEquals("12", JsonWriter.formatNumber(12f))
        assertEquals("0.25", JsonWriter.formatNumber(0.25f))
    }

    private fun JSONArray.strings(): List<String> = (0 until length()).map { getString(it) }
}

private object SetRecordJsonTestValues {
    const val NOT_MEASURED = com.gymassistant.exercise.SetReport.NOT_MEASURED
}
