package com.gymassistant.body

import com.gymassistant.pose.BackLineReader
import com.gymassistant.pose.CropRegion
import com.gymassistant.pose.Joint
import com.gymassistant.pose.Keypoint
import com.gymassistant.pose.Pose
import java.io.DataInputStream
import java.util.zip.GZIPInputStream
import kotlin.math.PI
import kotlin.math.cos
import kotlin.math.ln
import kotlin.math.pow
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

/**
 * Two virtual people of known weight and waist, each twice, heavier and lighter: standing in front
 * of the camera, arms out, turning once around, as the app's two real models saw them (the joints
 * from MoveNet Thunder, the outline from the MediaPipe pose model). Made with the Anny body model.
 */
class BodyTurnTest {
    private class Frame(val ms: Long, val crop: CropRegion, val pose: Pose, val outline: FloatArray)
    private class Person(val cm: Float, val kg: Float, val waist: Float, val frames: List<Frame>)

    private val people: List<Person> = DataInputStream(GZIPInputStream(javaClass.getResourceAsStream("/body_turns.bin.gz")!!).buffered()).use { data ->
        List(data.readInt()) {
            val cm = data.readFloat(); val kg = data.readFloat(); val waist = data.readFloat(); data.readFloat()
            Person(cm, kg, waist, List(data.readInt()) {
                val ms = data.readLong()
                val crop = CropRegion(data.readFloat(), data.readFloat(), data.readFloat())
                val pose = Pose(List(Joint.COUNT) { Keypoint(data.readFloat(), data.readFloat(), data.readFloat()) }, 960, 1280, ms)
                val cells = ByteArray(BackLineReader.MAP_SIZE * BackLineReader.MAP_SIZE).also { data.readFully(it) }
                Frame(ms, crop, pose, FloatArray(cells.size) { i -> ((cells[i].toInt() and 0xFF) / 255f).coerceIn(0.002f, 0.998f).let { ln(it / (1 - it)) } })
            })
        }
    }

    private class Seen(val steps: Set<BodyGuide.Step>, val shots: Set<BodyGuide.Shot>, val result: BodyTurn.Measured?)

    private fun watch(person: Person): Seen {
        val guide = BodyGuide()
        val widths = ArrayList<Pair<Long, FloatArray>>()
        val steps = LinkedHashSet<BodyGuide.Step>()
        val shots = LinkedHashSet<BodyGuide.Shot>()
        for (frame in person.frames) {
            val read = BodyOutline.read(frame.outline, person.cm)
            fun share(y: Float) = (frame.crop.top + y * frame.crop.size) / 1280f
            val told = guide.see(frame.pose, read?.let { share(it.top) }, read?.let { share(it.bottom) })
            steps += told.step
            told.shot?.let { shots += it }
            if (told.widthsAt && read != null) widths += frame.ms to read.body
        }
        return Seen(steps, shots, BodyTurn.measure(widths.mapNotNull { (ms, w) -> guide.watch.angle(ms)?.let { BodyTurn.Seen(it, w) } }))
    }

    private fun waist(m: BodyTurn.Measured) = (59 until 65).map { m.mean[it] }.average() * PI
    private fun trunk(m: BodyTurn.Measured) = (53 until 69).sumOf { (m.mean[it] * m.mean[it]).toDouble() }

    @Test
    fun `leads through the photo, the arms and the turn`() {
        for (person in people) {
            val seen = watch(person)
            assertTrue("${seen.steps}", seen.steps.containsAll(listOf(BodyGuide.Step.FRONT, BodyGuide.Step.ARMS, BodyGuide.Step.TURN, BodyGuide.Step.DONE)))
            assertEquals(BodyGuide.Shot.entries.toSet(), seen.shots)
        }
    }

    @Test
    fun `measures how much slimmer the waist became and about how much weight went`() {
        for ((before, after) in people.chunked(2)) {
            val a = watch(before).result
            val b = watch(after).result
            assertNotNull(a); assertNotNull(b)
            println("waist ${waist(a!!)} was ${before.waist}, ${waist(b!!)} was ${after.waist}; restless ${a.restless} ${b.restless}; trunk ${(trunk(b) / trunk(a)).pow(0.75) * before.kg} was ${after.kg}")
            assertEquals((after.waist - before.waist).toDouble(), waist(b) - waist(a), 2.0)
            assertEquals(after.kg.toDouble(), before.kg * (trunk(b) / trunk(a)).pow(0.75), 3.0)
            assertTrue("${a.restless} ${b.restless}", a.restless < 1.3f && b.restless < 1.3f)
        }
    }

    @Test
    fun `an uneven turn and an arm in the way do not change the mean, a cluttered outline shows`() {
        fun seen(noise: (Int) -> Float) = List(60) { i ->
            val degrees = 45f + 270f * (i / 59f).pow(1.6f)
            BodyTurn.Seen(degrees, FloatArray(Widths.LEVELS) { (30 + 5 * cos(Math.toRadians(2.0 * degrees)).toFloat()) + noise(i) })
        }
        assertEquals(30f, BodyTurn.measure(seen { if (it in 20..24) 12f else 0f })!!.mean[60], 0.1f)
        val clutter = BodyTurn.measure(seen { if (it % 3 == 0) 4f else if (it % 3 == 1) -3f else 0f })
        assertTrue(clutter == null || clutter.restless > 1.3f)
        assertNull(BodyTurn.measure(seen { 0f }.take(5)))
    }

    @Test
    fun `half a turn is not a turn`() {
        val watch = TurnWatch()
        for (i in 0..40) watch.see(i * 200L, kotlin.math.abs(cos(Math.toRadians(i * 4.5))).toFloat())
        assertEquals(TurnWatch.Phase.BACK, watch.phase)
        assertFalse(watch.done)
        assertNull(watch.angle(0))
    }

    @Test
    fun `nobody there, too close and cut off are said`() {
        val frame = people[0].frames[3]
        fun hint(top: Float?, bottom: Float?) = BodyGuide().see(frame.pose, top, bottom).hint
        assertEquals(BodyGuide.Hint.BACK, hint(null, null))
        assertEquals(BodyGuide.Hint.BACK, hint(0f, 0.9f))
        assertEquals(BodyGuide.Hint.CLOSER, hint(0.4f, 0.8f))
        val nobody = Pose(frame.pose.keypoints.map { it.copy(score = 0f) }, 960, 1280, 0)
        assertEquals(BodyGuide.Hint.NOBODY, BodyGuide().see(nobody, null, null).hint)
        val aside = Pose(frame.pose.keypoints.map { it.copy(x = it.x + 300) }, 960, 1280, 0)
        assertEquals(BodyGuide.Hint.CENTRE, BodyGuide().see(aside, 0.1f, 0.9f).hint)
    }
}
