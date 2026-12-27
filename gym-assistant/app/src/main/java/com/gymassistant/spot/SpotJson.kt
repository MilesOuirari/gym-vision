package com.gymassistant.spot

import com.gymassistant.exercise.ExerciseType
import kotlin.math.sqrt
import org.json.JSONException
import org.json.JSONObject

/** Reads what the interface hands over before a set: SpotBook in web/src/contracts/bridge.ts. */
object SpotJson {
    /** Numbers out of range are left out rather than believed. */
    fun read(json: String?): Map<ExerciseType, SpotSetup> {
        if (json.isNullOrBlank() || json.length > 20_000) return emptyMap()
        return try {
            val all = JSONObject(json)
            val height = all.optDouble("heightCm", 0.0).toFloat().takeIf { it in 100f..230f } ?: 0f
            val reserve = all.optInt("reserve", 2).coerceIn(0, 6)
            val pounds = all.optBoolean("pounds", false)
            val sets = all.optJSONObject("sets") ?: return emptyMap()
            SpotSetup.WATCHED.mapNotNull { type ->
                val o = sets.optJSONObject(type.name) ?: return@mapNotNull null
                val list = o.optJSONArray("lifts")
                val lifts = (0 until minOf(list?.length() ?: 0, 8)).mapNotNull { i -> list?.optJSONObject(i)?.let(::lift) }
                val (limit, spread) = ownLimit(o)
                type to SpotSetup(
                    lifts = lifts,
                    chosen = o.optInt("chosen", 0).coerceIn(0, maxOf(lifts.size - 1, 0)),
                    heightCm = height,
                    reserve = reserve,
                    limit = limit,
                    limitSpread = spread,
                    pounds = pounds,
                )
            }.toMap()
        } catch (_: JSONException) {
            emptyMap()
        }
    }

    /** The speed at which this person has nothing left, from finished sets after which they said how many there were. */
    private fun ownLimit(o: JSONObject): Pair<Float, Float> {
        val past = o.optJSONArray("past") ?: return 0f to 0f
        val limits = (0 until minOf(past.length(), 12)).mapNotNull { i ->
            val set = past.optJSONObject(i) ?: return@mapNotNull null
            val speeds = set.optJSONArray("speeds") ?: return@mapNotNull null
            val left = set.optInt("left", -1).takeIf { it >= 0 } ?: return@mapNotNull null
            Reserve.limitFrom((0 until minOf(speeds.length(), 40)).map { k -> speeds.optDouble(k).toFloat().takeIf { it in 0.03f..2.5f } }, left)
        }.sorted()
        if (limits.isEmpty()) return 0f to 0f
        return limits[limits.size / 2] to maxOf(ONE_SET / sqrt(limits.size.toFloat()), 0.02f)
    }

    /** How far the limit read from a single set is off, in m/s (ReserveTest). */
    private const val ONE_SET = 0.045f

    private fun lift(o: JSONObject): Lift? {
        val name = o.optString("name").take(60)
        if (name.isBlank()) return null
        fun number(key: String, most: Float) = o.optDouble(key, 0.0).toFloat().takeIf { it in 0f..most } ?: 0f
        return Lift(
            id = o.optString("id").take(60),
            name = name,
            load = number("load", 500f),
            step = number("step", 25f).takeIf { it > 0f } ?: 2.5f,
            least = number("least", 100f),
            reps = o.optInt("reps", 8).coerceIn(1, 30),
            best = number("best", 800f),
        )
    }
}
