package com.gymassistant.exercise

import java.io.File
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class CoachWordsTest {

    /** Every sentence the analyzers can show or say, read from their source. */
    private fun sentences(): Set<String> {
        val dir = File("src/main/java/com/gymassistant/exercise")
        assertTrue(dir.absolutePath, dir.isDirectory)
        val patterns = listOf(
            Regex("""\b(?:message|spoken)\s*=\s*(?:if \(broken\) fault!!\.message else )?"([^"]+)""""),
            Regex("""(?:readyMessage|outwardMessage|returnMessage)[^"\n]*"([^"]+)""""),
            Regex("""\b(?:label|praise|advice)\s*=\s*"([^"$]+)""""),
            Regex("""(?:NotReady|outOfPosition|idle)\([^"\n]*"([^"]+)""""),
        )
        return dir.listFiles { f -> f.extension == "kt" && f.name != "CoachWords.kt" }!!.flatMapTo(HashSet()) { file ->
            val text = file.readText()
            patterns.flatMap { p -> p.findAll(text).map { it.groupValues[1] } }
        } + ExerciseType.entries.flatMap { listOf(it.title, it.cameraHint) }
    }

    @Test
    fun `every sentence of the coach is known in every language`() {
        val all = sentences()
        assertTrue("only ${all.size} found", all.size > 290)
        assertEquals(emptyList<String>(), all.filterNot(CoachWords::knows))
        val verdicts = Regex("-> \"([^\"$]+\\.)\"").findAll(File("src/main/java/com/gymassistant/exercise/SetReport.kt").readText()).map { it.groupValues[1] }
        assertEquals(listOf("No repetitions yet."), verdicts.filterNot(CoachWords::knows).toList())
        for (word in listOf("pull", "lift", "squat")) assertTrue(CoachWords.knows(BackWatch.advice(word)))
        for (language in listOf("de", "fr", "ar")) for (text in all) {
            val said = CoachWords.say(text, language)
            assertTrue("$language: $text", said.isNotBlank())
            assertEquals("$language keeps the two halves of: $text -> $said", " — " in text, " — " in said)
        }
    }

    @Test
    fun `Arabic is Arabic, and English is left alone`() {
        for (text in sentences()) {
            assertEquals(text, CoachWords.say(text, "en"))
            assertNotEquals(text, CoachWords.say(text, "ar"))
            assertTrue(CoachWords.say(text, "ar").none { it in 'a'..'z' })
        }
    }

    @Test
    fun `cues split into a head and a tail, numbers and seconds are said in every language`() {
        assertEquals("Good depth" to "Drive up", CoachWords.split("Good depth — drive up"))
        assertEquals("Keep your feet down" to "", CoachWords.split("Keep your feet down"))
        assertEquals("7", CoachWords.say("7", "fr"))
        assertEquals("20 Sekunden", CoachWords.say("20 seconds", "de"))
    }
}
