package com.gymassistant.exercise

/**
 * Decides what the assistant says out loud. Someone exercising is two or three metres from the
 * phone and not reading it, so the spoken channel carries the verdict on each repetition.
 */
class VoiceCoach {
    private var lastSpokenHoldSeconds = 0L
    private var lastFaultId: String? = null
    private var lastFaultSpokenMs = Long.MIN_VALUE / 2
    private var positioningSinceMs = -1L
    private var lastPositioningSpokenMs = Long.MIN_VALUE / 2

    fun reset() {
        lastSpokenHoldSeconds = 0
        lastFaultId = null
        lastFaultSpokenMs = Long.MIN_VALUE / 2
        positioningSinceMs = -1
        lastPositioningSpokenMs = Long.MIN_VALUE / 2
    }

    /** Returns the phrase to speak for this frame, or null to stay quiet. */
    fun phraseFor(feedback: Feedback, timeMs: Long): String? {
        if (feedback.stage != Stage.POSITIONING) positioningSinceMs = -1

        feedback.completedRep?.let { rep ->
            return if (rep.correct) feedback.goodReps.toString() else rep.faults.first().spoken
        }

        when (feedback.stage) {
            Stage.HOLDING -> {
                val fault = feedback.activeFaults.firstOrNull()
                if (fault != null) {
                    val repeated = fault.id == lastFaultId && timeMs - lastFaultSpokenMs < FAULT_REPEAT_MS
                    if (!repeated) {
                        lastFaultId = fault.id
                        lastFaultSpokenMs = timeMs
                        return fault.spoken
                    }
                }
                val seconds = feedback.holdMs / 1000
                if (seconds < lastSpokenHoldSeconds) lastSpokenHoldSeconds = 0
                val mark = seconds - seconds % HOLD_ANNOUNCE_SECONDS
                if (mark > lastSpokenHoldSeconds) {
                    lastSpokenHoldSeconds = mark
                    return "$mark seconds"
                }
            }
            Stage.POSITIONING -> {
                if (positioningSinceMs < 0) positioningSinceMs = timeMs
                val stuck = timeMs - positioningSinceMs >= POSITIONING_DELAY_MS
                if (stuck && timeMs - lastPositioningSpokenMs >= POSITIONING_REPEAT_MS) {
                    lastPositioningSpokenMs = timeMs
                    return feedback.message
                }
            }
            else -> Unit
        }
        return null
    }

    private companion object {
        const val HOLD_ANNOUNCE_SECONDS = 10L
        const val FAULT_REPEAT_MS = 5000L
        const val POSITIONING_DELAY_MS = 3000L
        const val POSITIONING_REPEAT_MS = 15000L
    }
}
