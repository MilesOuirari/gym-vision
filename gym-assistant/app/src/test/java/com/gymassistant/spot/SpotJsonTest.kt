package com.gymassistant.spot

import com.gymassistant.exercise.ExerciseType
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config

/** Needs Android's JSON reader. */
@RunWith(RobolectricTestRunner::class)
@Config(sdk = [35])
class SpotJsonTest {
    @Test
    fun `the setup is read from the interface, and nonsense is not`() {
        val all = SpotJson.read(
            """{"heightCm":181,"reserve":3,"pounds":false,"sets":{"SQUAT":{"chosen":1,"past":[{"speeds":[0.8,0.78,0.7,0.6,0.5,0.4],"left":1},{"speeds":[0.8,0.79],"left":0},{"speeds":"x"},3],
            "lifts":[{"id":"back_squat","name":"Barbell squat","load":60,"step":2.5,"least":20,"reps":8,"best":84},{"id":"","name":"Body weight","load":-4,"reps":99}]},"PLANK":{}}}""",
        )
        val squat = all.getValue(ExerciseType.SQUAT)
        assertEquals(setOf(ExerciseType.SQUAT), all.keys)
        assertEquals(181f, squat.heightCm)
        assertEquals(3, squat.reserve)
        assertEquals(Reserve.limitFrom(listOf(0.8f, 0.78f, 0.7f, 0.6f, 0.5f, 0.4f), 1)!!, squat.limit, 0.001f)
        assertEquals(0.045f, squat.limitSpread, 0.001f)
        assertEquals(0f, squat.lift!!.load)
        assertEquals(30, squat.goal)
        assertNull(squat.expected)
        assertEquals(12f, squat.copy(chosen = 0).expected!!, 0.01f)
        assertEquals(1.5f, squat.copy(chosen = 0).withLoad(80f).expected!!, 0.01f)
        for (bad in listOf(null, "", "x", "{}", "[1]", """{"sets":{"SQUAT":3}}""")) assertTrue(SpotJson.read(bad).isEmpty())
        assertEquals(0f, SpotJson.read("""{"heightCm":9999,"sets":{"DEADLIFT":{}}}""").getValue(ExerciseType.DEADLIFT).heightCm)
    }
}
