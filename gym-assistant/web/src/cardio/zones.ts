/**
 * Heart rate zones. The usual five, by share of the highest pulse (50, 60, 70, 80, 90 %). When the
 * resting pulse is known the same efforts are taken as shares of the reserve between resting and
 * highest pulse instead, matched as the ACSM guidelines match the two scales: that fits someone
 * with a low or high resting pulse better.
 */
import { maxPulse } from '../person/person'

export type Zone = 1 | 2 | 3 | 4 | 5
export const ZONES: readonly Zone[] = [1, 2, 3, 4, 5]
const OF_MAX = [0.5, 0.6, 0.7, 0.8, 0.9, 1]
const OF_RESERVE = [0.2, 0.35, 0.5, 0.65, 0.82, 1]

/** Beats per minute at the lower and upper edge of a zone. */
export function pulseIn(zone: Zone, age: number, resting: number | null): [number, number] {
  const top = maxPulse(age)
  const at = (i: number): number => Math.round(resting === null ? top * OF_MAX[i] : resting + (top - resting) * OF_RESERVE[i])
  return [at(zone - 1), zone === 5 ? top : at(zone) - 1]
}
/** The zone of a pulse; 1 also below it. */
export function zoneOf(pulse: number, age: number, resting: number | null): Zone {
  for (const z of [5, 4, 3, 2] as const) if (pulse >= pulseIn(z, age, resting)[0]) return z
  return 1
}

/** Beats per minute from the times of taps in the rhythm of the pulse, ms; null until there are enough even ones. */
export function pulseFromTaps(taps: readonly number[]): number | null {
  const gaps = taps.slice(1).map((t, i) => t - taps[i]).slice(-12).filter((g) => g > 270 && g < 2000)
  if (gaps.length < 5) return null
  const mid = [...gaps].sort((a, b) => a - b)[Math.floor(gaps.length / 2)]
  const even = gaps.filter((g) => Math.abs(g - mid) < mid * 0.25)
  if (even.length < gaps.length * 0.7) return null
  return Math.round(60_000 / (even.reduce((a, b) => a + b, 0) / even.length))
}
