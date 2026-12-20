package com.gymassistant.exercise

import com.gymassistant.Simulation
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue

/** What the newer exercise tests ask of every set, in one place. */
internal object SetAssertions {

    fun RepResult.checkOf(id: String): CheckResult =
        checks.firstOrNull { it.check.id == id } ?: throw AssertionError("no $id in ${checks.map { it.check.id }}")

    fun Simulation.describe(): String = reps.joinToString("; ") { rep ->
        "#${rep.number} ${rep.score} " + rep.checks.joinToString(" ") { "${it.check.id}=${it.valueText}/${it.grade}" }
    }

    /**
     * A set done properly: the right count, no faults, 90 or more for every rep, nothing to fix,
     * and checks whose weights add up to the 100 points a rep can lose.
     */
    fun assertCleanSet(sim: Simulation, reps: Int) {
        assertEquals(sim.describe(), reps, sim.good)
        assertEquals(sim.describe(), 0, sim.bad)
        for (rep in sim.reps) {
            assertTrue(sim.describe(), rep.score >= 90)
            assertTrue(sim.describe(), rep.checks.none { it.grade == Grade.FIX })
            assertEquals(sim.describe(), 100, rep.checks.sumOf { it.check.weight })
        }
    }

    /** Every rep of the set has [faultId] held against it, the check [checkId] says "fix", and it cost points. */
    fun assertFlagged(sim: Simulation, reps: Int, faultId: String, checkId: String, below: Int = 90) {
        assertEquals(sim.describe(), reps, sim.bad)
        assertEquals(sim.describe(), 0, sim.good)
        for (rep in sim.reps) {
            assertTrue("$faultId in ${rep.faults.map { it.id }}", rep.faults.any { it.id == faultId })
            assertEquals(sim.describe(), Grade.FIX, rep.checkOf(checkId).grade)
            assertTrue(sim.describe(), rep.score < below)
        }
    }
}
