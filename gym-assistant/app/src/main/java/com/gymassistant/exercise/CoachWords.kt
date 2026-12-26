package com.gymassistant.exercise

/**
 * What the camera coach says and shows, in the languages of the app. The analyzers speak English;
 * their sentences are looked up here, so a sentence is written once, next to the rule it is about.
 * " — " parts a cue in two: the word to read from across the room, and the rest.
 */
object CoachWords {
    private val languages = listOf("en", "de", "fr", "ar")

    /** [text] in [language]; as it stands if there is no translation. */
    fun say(text: String, language: String): String {
        val column = languages.indexOf(language)
        if (column <= 0) return text
        SECONDS.matchEntire(text)?.let { return seconds(it.groupValues[1], language) }
        return table[text]?.get(column - 1) ?: text
    }

    /** The two halves of a cue: the head, and what follows it (or ""). */
    fun split(cue: String): Pair<String, String> {
        val at = cue.indexOf(DASH)
        return if (at < 0) cue to "" else cue.substring(0, at) to cue.substring(at + DASH.length).replaceFirstChar { it.uppercase() }
    }

    fun knows(text: String): Boolean = text in table

    private fun seconds(n: String, language: String) = when (language) {
        "de" -> "$n Sekunden"
        "fr" -> "$n secondes"
        else -> "$n ثانية"
    }

    /** Shared with the web interface, which shows the set report in the same words. */
    private const val FILE = "/coach_words.txt"
    private const val DASH = " — "
    private val SECONDS = Regex("(\\d+) seconds")

    private val table: Map<String, List<String>> by lazy {
        val file = checkNotNull(CoachWords::class.java.getResourceAsStream(FILE)) { "$FILE is missing" }
        val lines = file.bufferedReader().use { it.readLines() }
        lines.filter { it.isNotBlank() && !it.startsWith("#") }.associate { line ->
            val cells = line.split("|").map { it.trim() }
            check(cells.size == 4) { "Four languages expected: $line" }
            cells[0] to cells.drop(1)
        }
    }
}
