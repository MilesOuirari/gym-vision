package com.gymassistant.live

/**
 * Numbers as English words. The live voice misreads digits ("85 kilos" came out as "87"), and
 * reads the same number correctly when it is written out.
 */
object Spell {
    private val SMALL = ("zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen " +
        "fifteen sixteen seventeen eighteen nineteen").split(' ')
    private val TENS = "- - twenty thirty forty fifty sixty seventy eighty ninety".split(' ')
    private val RANGE = Regex("""(?<=\d)\s*[–-]\s*(?=\d)""")
    private val NUMBER = Regex("""(?<![\w.])(\d{1,6})(?:\.(\d{1,2}))?(?![\w])""")

    fun out(text: String): String = NUMBER.replace(RANGE.replace(text, " to ")) { m ->
        val (whole, part) = m.destructured
        words(whole.toInt()) + if (part.isEmpty()) "" else part.map { SMALL[it - '0'] }.joinToString(" ", " point ")
    }

    fun words(n: Int): String = when {
        n < 20 -> SMALL[n]
        n < 100 -> TENS[n / 10] + if (n % 10 == 0) "" else "-" + SMALL[n % 10]
        n < 1000 -> SMALL[n / 100] + " hundred" + if (n % 100 == 0) "" else " " + words(n % 100)
        else -> words(n / 1000) + " thousand" + if (n % 1000 == 0) "" else " " + words(n % 1000)
    }
}
