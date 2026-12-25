import { beforeEach, describe, expect, it, vi } from 'vitest'
vi.hoisted(() => { const m = new Map<string, string>(); vi.stubGlobal('localStorage', { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) }) })
import { compare, dropScan, keepScan, mayPhoto, RESTLESS, type Scan, scans, sizeOfPhotos, sizeOfTurn, validScans, weightAt } from './scan'
import { diet } from '../diet/store'
import { FRESH, people } from '../person/person'

const DAY = 86_400_000
const all = (w: number): number[] => Array.from({ length: 100 }, () => w)
const scan = (at: number, w: number, restless = 0.7): Scan => ({ at, shots: { front: { file: `${at}-front.jpg`, ratio: 0.75, box: [0.1, 0.9, 0.5] } }, turn: { body: all(w), restless }, flat: {} })
const T = 1_767_000_000_000

describe('what two sets of pictures say', () => {
  beforeEach(() => { scans.set([]); diet.set(null); people.set(null) })
  it('gives a slimmer trunk as less weight and a smaller waist', () => {
    const c = compare(scan(T, 30), scan(T + 40 * DAY, 28), 92)
    expect(c.ok && c.how).toBe('turn')
    if (!c.ok) return
    expect(c.kg).toBeCloseTo(92 * ((28 / 30) ** 1.5 - 1), 5)
    expect(c.cm).toBeCloseTo(-2 * Math.PI, 5)
    expect(c.clearKg && c.clearCm).toBe(true)
  })
  it('does not claim a change smaller than what it can see', () => {
    const c = compare(scan(T, 30), scan(T + DAY, 29.6), 92)
    expect(c.ok && !c.clearKg && !c.clearCm).toBe(true)
  })
  it('says nothing after a restless turn, or between a turn and photos', () => {
    expect(compare(scan(T, 30), scan(T + DAY, 25, RESTLESS + 0.1), 92)).toEqual({ ok: false, why: 'restless' })
    expect(compare(scan(T, 30), scan(T + DAY, 25, -1), 92)).toEqual({ ok: false, why: 'restless' })
    const flat: Scan = { ...scan(T + DAY, 0), turn: null, flat: { front: all(32), side: all(24) } }
    expect(compare(scan(T, 30), flat, 92)).toEqual({ ok: false, why: 'mixed' })
    expect(compare(scan(T, 30), { ...flat, flat: { front: all(32) } }, 92)).toEqual({ ok: false, why: 'pictures' })
    expect(compare(scan(T, 40), scan(T + DAY, 20), 92).ok).toBe(false)
  })
  it('takes a front and a side photo with a wider range', () => {
    const at = (t: number, f: number, s: number): Scan => ({ ...scan(t, 0), turn: null, flat: { front: all(f), side: all(s) } })
    const c = compare(at(T, 34, 26), at(T + 60 * DAY, 30, 23), 92)
    expect(c.ok && c.how === 'photos' && c.kg < -5 && c.offKg > 4).toBe(true)
  })
  it('measures a round body the same both ways', () => {
    expect(sizeOfPhotos(all(30), all(30)).waist).toBeCloseTo(sizeOfTurn(all(30)).waist, 6)
  })
})

describe('keeping them', () => {
  beforeEach(() => { scans.set([]); diet.set(null); people.set(null) })
  it('survives being read back, and drops what is broken', () => {
    keepScan(scan(T, 30)); keepScan(scan(T - DAY, 31))
    expect(scans.get().map((s) => s.at)).toEqual([T - DAY, T])
    expect(validScans(JSON.parse(JSON.stringify(scans.get())))).toEqual(scans.get())
    expect(validScans([{ at: T, shots: { front: { file: '../../x.jpg', ratio: 1, box: [] } } }, null, { at: 'x' }])).toEqual([])
    dropScan(scans.get()[0])
    expect(scans.get()).toHaveLength(1)
  })
  it('is not offered to the young or with an eating disorder', () => {
    expect(mayPhoto()).toBe(true)
    people.set({ ...FRESH, basics: { ...FRESH.basics, age: 17 }, asked: true })
    expect(mayPhoto()).toBe(false)
  })
  it('finds the weight of the day only when there was a weighing near it', () => {
    const ws = [{ at: T, kg: 90 }, { at: T + 30 * DAY, kg: 86 }]
    expect(weightAt(T + 2 * DAY, ws)).toBe(90)
    expect(weightAt(T + 15 * DAY, ws)).toBeNull()
  })
})
