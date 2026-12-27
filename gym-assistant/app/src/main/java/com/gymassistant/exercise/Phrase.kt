package com.gymassistant.exercise

/** Something to say aloud: sentences of the coach, each translated by itself, one after the other. */
data class Phrase(val parts: List<String>, /** Said faster and higher, like somebody who means now. */ val urgent: Boolean = false) {
    constructor(vararg parts: String) : this(parts.toList())

    fun inLanguage(language: String): String = parts.joinToString(". ") { CoachWords.say(it, language) }
}
