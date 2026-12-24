package com.gymassistant.live

import com.gymassistant.live.TurnFinder.Event
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class TurnFinderTest {
    private fun TurnFinder.run(level: Float, frames: Int) = (1..frames).mapNotNull { step(level) }
    /** Speech goes up and down with every syllable. */
    private fun TurnFinder.talk(level: Float, frames: Int) = (0 until frames).mapNotNull { step(if (it % 10 < 7) level else level * 0.2f) }

    @Test fun `finds a sentence in a quiet room`() {
        val f = TurnFinder()
        assertEquals(emptyList<Event>(), f.run(0.001f, 100))
        assertEquals(listOf(Event.BEGAN), f.talk(0.08f, 100))
        assertEquals(listOf(Event.QUIET, Event.ENDED), f.run(0.001f, 60))
        assertFalse(f.talking)
    }

    @Test fun `a pause for breath does not end it`() {
        val f = TurnFinder()
        f.run(0.001f, 50)
        f.talk(0.08f, 60)
        assertEquals(listOf(Event.QUIET), f.run(0.001f, 25))
        assertEquals(listOf(Event.AGAIN), f.talk(0.08f, 60))
        assertEquals(listOf(Event.QUIET, Event.ENDED), f.run(0.001f, 60))
    }

    @Test fun `a click or a dropped weight is not a sentence`() {
        val f = TurnFinder()
        f.run(0.001f, 50)
        assertEquals(emptyList<Event>(), f.run(0.5f, 4) + f.run(0.001f, 50))
    }

    @Test fun `works over the music of a gym`() {
        val f = TurnFinder()
        assertEquals(emptyList<Event>(), f.run(0.03f, 200))
        assertEquals(listOf(Event.BEGAN), f.talk(0.2f, 80))
        assertEquals(listOf(Event.QUIET, Event.ENDED), f.run(0.03f, 60))
    }

    @Test fun `music that starts later is not listened to for ever`() {
        val f = TurnFinder()
        f.run(0.001f, 100)
        val events = f.run(0.03f, 4000)
        assertEquals(Event.ENDED, events.last())
        assertFalse(f.talking)
        assertEquals(emptyList<Event>(), f.run(0.03f, 500))
    }

    @Test fun `its own echo does not interrupt the coach, a voice does`() {
        val f = TurnFinder()
        f.run(0.001f, 50)
        f.coachSpeaks()
        for (i in 0 until 500) { val out = if (i % 12 < 8) 0.15f else 0.05f; assertFalse(f.interrupts(out * 0.2f, out)) }
        assertTrue((0 until 40).any { f.interrupts(0.12f, 0.15f) })
        assertTrue(f.talking)
    }

    @Test fun `waits longer on a phone that is slower than speech`() {
        val lead = Lead()
        assertEquals(0.5f, lead.seconds(), 0.001f)
        lead.measured(speech = 6f, took = 3f)
        assertEquals(0.2f, lead.seconds(), 0.001f)
        val slow = Lead().apply { measured(speech = 6f, took = 8f) }
        assertTrue(slow.seconds() > 2f)
        assertTrue(slow.seconds() <= 4f)
    }
}
