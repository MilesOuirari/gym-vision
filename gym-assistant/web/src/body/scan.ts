/**
 * Photos of one's own body and what they say about a change. On the phone only.
 *
 * What the pictures can and cannot do was measured on virtual people of known weight, seen by the
 * phone's own outline model (tools/body/README.md): after a turn in front of a plain wall the
 * change of weight was never more than 3 kg off, typically 1; from single photos up to about 5. So
 * a change is given as a range, and nothing is said while the range still includes "no change".
 */
import { persisted, useStore } from '../app/store'
import type { BodyView } from '../contracts/bridge'
import { diet, weights } from '../diet/store'
import { trend, type Weight } from '../diet/programme'
import { bridge } from '../native/bridge'
import { person } from '../person/person'

export interface Shot { file: string; ratio: number; /** Head, feet, middle. */ box: number[] }
export interface Scan {
  /** Also the name of its files. */
  at: number
  shots: Partial<Record<BodyView, Shot>>
  /** Mean widths over a whole turn, cm at 100 heights, and how badly its frames agreed. */
  turn: { body: number[]; restless: number } | null
  /** Widths in single photos. */
  flat: Partial<Record<BodyView, number[]>>
}

/** From here up the background or loose clothes disturbed the outline too much. */
export const RESTLESS = 1.3
const VIEWS: readonly BodyView[] = ['front', 'side', 'back', 'angle']
const FILE = /^\d{10,16}-(front|side|back|angle)\.jpg$/
const widths = (v: unknown): number[] | null => (Array.isArray(v) && v.length === 100 && v.every((n) => typeof n === 'number' && Number.isFinite(n) && n >= 0) ? v : null)

export function validScans(v: unknown): Scan[] {
  if (!Array.isArray(v)) return []
  const out: Scan[] = []
  for (const o of v as Partial<Scan>[]) {
    if (!o || typeof o.at !== 'number' || !Number.isFinite(o.at)) continue
    const shots: Scan['shots'] = {}, flat: Scan['flat'] = {}
    for (const w of VIEWS) {
      const s = o.shots?.[w]
      if (s && FILE.test(s.file)) shots[w] = { file: s.file, ratio: s.ratio > 0.2 && s.ratio < 5 ? s.ratio : 0.75, box: Array.isArray(s.box) && s.box.length === 3 ? s.box : [] }
      const f = widths(o.flat?.[w])
      if (f) flat[w] = f
    }
    const body = widths(o.turn?.body)
    if (Object.keys(shots).length) out.push({ at: o.at, shots, flat, turn: body && typeof o.turn!.restless === 'number' ? { body, restless: o.turn!.restless } : null })
  }
  return out.sort((a, b) => a.at - b.at)
}
export const scans = persisted<Scan[]>('gym.body.v1', [], validScans)
export const useScans = (): Scan[] => useStore(scans)

export const keepScan = (s: Scan): void => scans.set((l) => [...l.filter((x) => x.at !== s.at), s].sort((a, b) => a.at - b.at))
export function dropScan(s: Scan): void {
  for (const x of Object.values(s.shots)) bridge.deleteBody(x.file)
  scans.set((l) => l.filter((x) => x.at !== s.at))
}
export function dropAll(): void { bridge.deleteBody(null); scans.set([]) }

/** Pictures of the body are not for the young, nor for whom looking at them can harm. */
export const mayPhoto = (): boolean => (person()?.basics.age ?? 30) >= 18 && !diet.get()?.health.includes('eating_disorder')

const sum = (n: number, f: (i: number) => number, from: number): number => { let s = 0; for (let i = from; i < n; i++) s += f(i); return s }
const WAIST = [59, 65] as const, TRUNK = [53, 69] as const
/** Round a body as wide as this from the front and from the side (Ramanujan's ellipse). */
const round = (a: number, b: number): number => { const h = ((a - b) / (a + b)) ** 2; return (Math.PI / 2) * (a + b) * (1 + (3 * h) / (10 + Math.sqrt(4 - 3 * h))) }

interface Size { waist: number; trunk: number }
export function sizeOfTurn(body: readonly number[]): Size {
  return { waist: (Math.PI * sum(WAIST[1], (i) => body[i], WAIST[0])) / (WAIST[1] - WAIST[0]), trunk: sum(TRUNK[1], (i) => body[i] ** 2, TRUNK[0]) }
}
export function sizeOfPhotos(front: readonly number[], side: readonly number[]): Size {
  const mean = (w: readonly number[]): number => sum(WAIST[1], (i) => w[i], WAIST[0]) / (WAIST[1] - WAIST[0])
  return { waist: round(mean(front), mean(side)), trunk: sum(TRUNK[1], (i) => front[i] * side[i], TRUNK[0]) }
}

/** How far off the change can be, and how weight follows the size of the trunk; measured, see above. */
const BY = { turn: { kg: 3, cm: 3, power: 0.75 }, photos: { kg: 5, cm: 4.5, power: 0.55 } } as const
export type Compared =
  | { ok: true; how: 'turn' | 'photos'; /** Negative: less. */ kg: number; cm: number; offKg: number; offCm: number; /** The range leaves "no change" out. */ clearKg: boolean; clearCm: boolean }
  | { ok: false; why: 'restless' | 'mixed' | 'pictures' }

/** Between two sets of pictures. `kg`: the weight at the time of the first. */
export function compare(a: Scan, b: Scan, kg: number): Compared {
  const calm = (s: Scan): boolean => !!s.turn && s.turn.restless >= 0 && s.turn.restless < RESTLESS
  const flat = (s: Scan): boolean => !!s.flat.front && !!s.flat.side
  let how: 'turn' | 'photos', from: Size, to: Size
  if (calm(a) && calm(b)) { how = 'turn'; from = sizeOfTurn(a.turn!.body); to = sizeOfTurn(b.turn!.body) }
  else if (flat(a) && flat(b)) { how = 'photos'; from = sizeOfPhotos(a.flat.front!, a.flat.side!); to = sizeOfPhotos(b.flat.front!, b.flat.side!) }
  else return { ok: false, why: (a.turn && !calm(a)) || (b.turn && !calm(b)) ? 'restless' : (a.turn || flat(a)) && (b.turn || flat(b)) ? 'mixed' : 'pictures' }
  if (!(from.trunk > 0 && to.trunk > 0)) return { ok: false, why: 'pictures' }
  const by = BY[how]
  const diff = kg * ((to.trunk / from.trunk) ** by.power - 1), cm = to.waist - from.waist
  // Nobody changes this much between two pictures; something else was measured.
  if (Math.abs(diff) > kg * 0.4) return { ok: false, why: 'restless' }
  return { ok: true, how, kg: diff, cm, offKg: by.kg, offCm: by.cm, clearKg: Math.abs(diff) > by.kg, clearCm: Math.abs(cm) > by.cm }
}

/** The smoothed weight on a day, from weighings within ten days; null when there are none. */
export function weightAt(at: number, ws: readonly Weight[] = weights.get()): number | null {
  const near = trend(ws).map((w) => ({ kg: w.kg, off: Math.abs(w.at + 43_200_000 - at) })).sort((x, y) => x.off - y.off)[0]
  return near && near.off <= 10 * 86_400_000 ? near.kg : null
}
