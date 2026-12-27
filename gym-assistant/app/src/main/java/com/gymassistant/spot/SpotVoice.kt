package com.gymassistant.spot

import com.gymassistant.exercise.ExerciseType
import com.gymassistant.exercise.Feedback
import com.gymassistant.exercise.Phrase
import com.gymassistant.exercise.Stage

/** The words of a spotter: the count, what to put right, how much further, and a push when the bar hangs. */
class SpotVoice {
    private var lastCallNo = 0
    private var briefed = false
    private var readySinceMs = -1L

    fun reset() {
        lastCallNo = 0
        briefed = false
        readySinceMs = -1
    }

    /** What to say in this frame of a watched lift, or null to leave it to the ordinary coach. */
    fun phraseFor(feedback: Feedback, timeMs: Long): Phrase? {
        val spot = feedback.spot ?: return null
        val new = spot.callNo != lastCallNo
        lastCallNo = spot.callNo
        val rep = feedback.completedRep
        if (rep != null) {
            briefed = true
            val call = words(spot.call, feedback.exercise, spot.loaded)
            return when {
                spot.call == Call.RACK_FORM -> Phrase(FORM_GOES, call!!)
                spot.call == Call.RACK -> Phrase(rep.number.toString(), call!!)
                // What is wrong comes first: a cheer after a bad repetition would teach the wrong thing.
                !rep.correct -> Phrase(listOfNotNull(rep.faults.first().spoken, call.takeIf { spot.call == Call.TWO_MORE || spot.call == Call.ONE_MORE }))
                else -> Phrase(listOfNotNull(feedback.goodReps.toString(), call))
            }
        }
        if (new && (spot.call == Call.PUSH || spot.call == Call.LET_DOWN)) return Phrase(listOf(words(spot.call, feedback.exercise, spot.loaded)!!), urgent = true)
        if (!briefed && feedback.stage == Stage.READY) {
            if (readySinceMs < 0) readySinceMs = timeMs
            if (timeMs - readySinceMs > 900) {
                briefed = true
                return Phrase(brief(feedback.exercise).substringAfter(" — ").replaceFirstChar { it.uppercase() })
            }
        } else if (feedback.stage != Stage.READY) readySinceMs = -1
        return null
    }

    companion object {
        const val FORM_GOES = "Your form is going"

        /** The speed only tells something when every lift is meant to be fast. */
        fun brief(type: ExerciseType) = if (type == ExerciseType.SHOULDER_PRESS) "Ready — up fast, down slowly" else "Ready — down slowly, up fast"

        fun words(call: Call, type: ExerciseType, loaded: Boolean = true): String? = when (call) {
            Call.GO_ON -> null
            Call.STRONG -> "Strong"
            Call.SLOWING -> "Push up fast"
            Call.TWO_MORE -> "Two more"
            Call.ONE_MORE -> "One more"
            Call.RACK, Call.RACK_FORM -> if (!loaded) "Set done" else when (type) {
                ExerciseType.DEADLIFT -> "Put it down"
                ExerciseType.SHOULDER_PRESS -> "Set it down"
                else -> "Rack it"
            }
            Call.PUSH -> "Push!"
            Call.LET_DOWN -> "Let it down safely"
        }

        /** Everything a spotter can say or show, for the translations. */
        val ALL: List<String> = Call.entries.flatMap { call -> SpotSetup.WATCHED.mapNotNull { words(call, it) } }.distinct() +
            SpotSetup.WATCHED.map(::brief).distinct() + SpotSetup.WATCHED.map { brief(it).substringAfter(" — ").replaceFirstChar(Char::uppercase) }.distinct() + FORM_GOES + "Set done"
    }
}
