import type { LensMatch } from '../contracts/bridge'

/** What the scanner shows: a name only changes after the camera has kept to the new one for a moment. */
export interface Finding {
  shown: { matches: LensMatch[]; sure: boolean } | null
  /** The finding that wants to replace it (null: "nothing here"), and since when. */
  next: string | null
  since: number
}

export const NOTHING: Finding = { shown: null, next: null, since: 0 }

/** How long a new name has to hold: a sure one less, "nothing here" the longest. */
const HOLD = { sure: 250, maybe: 700, nothing: 1100 } as const

export function settle(f: Finding, seen: { known: boolean; sure: boolean; matches: LensMatch[] }, now: number): Finding {
  const top = seen.known && seen.matches.length > 0 ? seen.matches[0].id : null
  const current = f.shown?.matches[0].id ?? null
  if (top === current) {
    // Same machine: the alternatives may move on, and once sure it stays sure.
    const shown = top === null ? null : { matches: seen.matches, sure: f.shown!.sure || seen.sure }
    return { shown, next: top, since: now }
  }
  if (top !== f.next) return { ...f, next: top, since: now }
  const hold = top === null ? HOLD.nothing : seen.sure ? HOLD.sure : HOLD.maybe
  if (now - f.since < hold) return f
  return { shown: top === null ? null : { matches: seen.matches, sure: seen.sure }, next: top, since: now }
}
