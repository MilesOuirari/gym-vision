package com.gymassistant.ui

import android.content.Context
import android.content.res.Configuration
import java.util.Locale

/**
 * The language of the camera coach: the one chosen in the web interface, which hands it over when it
 * opens the coach. Kept on the phone, so that the coach still knows it if Android restarts it alone.
 */
object CoachLanguage {
    private val KNOWN = setOf("en", "de", "fr", "ar")
    private const val FILE = "coach"
    private const val KEY = "language"

    fun set(context: Context, language: String?) {
        val known = language?.takeIf { it in KNOWN } ?: return
        context.getSharedPreferences(FILE, Context.MODE_PRIVATE).edit().putString(KEY, known).apply()
    }

    fun of(context: Context): String =
        context.getSharedPreferences(FILE, Context.MODE_PRIVATE).getString(KEY, null)
            ?: Locale.getDefault().language.takeIf { it in KNOWN }
            ?: "en"

    /** [base] with its texts and its reading direction in that language. */
    fun wrap(base: Context): Context {
        val language = of(base)
        // Figures as in the rest of the app: 1, 2, 3 in Arabic too.
        val locale = Locale.forLanguageTag(if (language == "ar") "ar-u-nu-latn" else language)
        return base.createConfigurationContext(Configuration(base.resources.configuration).apply { setLocale(locale) })
    }
}
