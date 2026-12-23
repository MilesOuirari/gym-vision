/** Shared by the floor and rowing movements written together with this file. */
import { BODY, lerpN, type DemoPose, type V3 } from '../machines/demo'
import { ankleOver, straightBody } from '../machines/shared/cables'
import { DEG } from '../three/vec'

/** Length of a straight body from the ankles to the middle of the shoulders. */
const ALONG = BODY.thigh + BODY.shin - 0.003 + BODY.spineLow + BODY.spineHigh[0]

/**
 * A row under an edge or bar: face up, one straight line that turns about the heels. The head is
 * toward −z. The shoulders travel from height `low` to `high` and end `past` metres beyond the grip.
 */
export function heelRow({ grip, half, low, high, past }: { grip: V3; half: number; low: number; high: number; past: number }): (k: number) => DemoPose {
  const sole = (lean: number, heel: V3): { up: V3; forward: V3; ankle: V3 } => {
    const a = (90 + lean * 0.6) * DEG
    const up: V3 = [0, Math.sin(a), -Math.cos(a)], forward: V3 = [0.1, Math.cos(a), Math.sin(a)]
    return { up, forward, ankle: ankleOver(heel, up, forward, 'heel') }
  }
  const leanAt = (shoulder: number): number => -90 + Math.asin((shoulder - 0.075) / ALONG) / DEG
  const lean0 = leanAt(low), lean1 = leanAt(high)
  const top = straightBody(lean1, sole(lean1, [0, 0, 0]).ankle).shoulders
  const heel: V3 = [0.09, 0, grip[2] - past - top[2]]
  return (k) => {
    const lean = lerpN(lean0, lean1, k)
    const s = sole(lean, heel)
    return {
      hips: straightBody(lean, s.ankle).hips,
      pelvis: { pitch: lean },
      head: { pitch: lerpN(8, 14, k) },
      girdle: { back: lerpN(-0.02, 0.03, k) },
      legs: { foot: heel, at: 'heel', up: s.up, forward: s.forward, knee: [0, 1, 0.2] },
      arms: { hand: [half, grip[1], grip[2]], axis: [1, 0, 0], palm: [0, 0, 1], elbow: [0.75, -0.75, 0.45], curl: 'fist' },
    }
  }
}
