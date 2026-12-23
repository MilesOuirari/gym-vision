/** The person's own plates: their widths, measured once and tapped before each meal picture. */
import { persisted } from '../../app/store'

export type How = 'ar' | 'card' | 'typed'
export interface Plate { id: string; name: string; cm: number; how: How }
export interface Plates {
  list: Plate[]
  /** What was used last: a plate's id, or a usual size as its number. */
  last: string
}

/** Usual widths, rim to rim, for plates nobody has measured. */
export const USUAL = [18, 26, 30] as const
const FALLBACK: Plates = { list: [], last: '26' }

/** What the phone's estimate accepts (PLATES_CM in NativeBridge.kt). */
export const NARROWEST = 8
export const WIDEST = 45

/** Card, by ISO/IEC 7810 ID-1: every bank card is this wide and high. */
export const CARD_CM = 8.56
export const CARD_RATIO = 85.6 / 53.98

/** How far a dinner plate's rim is above the table it stands on. */
export const RIM_CM = 2

/** On halves of a centimetre: finer than any of the ways to measure. */
export const tidy = (cm: number): number => Math.min(WIDEST, Math.max(NARROWEST, Math.round(cm * 2) / 2))

/**
 * The plate's width from a picture in which a card lies on it. The picture was `plateW` wide on
 * the page when the plate filled `ring`, and `cardW` wide when the card filled `outline`.
 *
 * The rim is nearer to the camera than the card, by about 1.4 cm, and so looks larger than it is.
 * With the plate filling the ring, the rim is 1 / 0.55 plate widths away from a phone's main
 * camera, which makes the excess the same for every plate: 1.4 cm x 0.55.
 */
export function widthByCard(plateW: number, ring: number, cardW: number, outline: number): number {
  return (CARD_CM * (ring / plateW) * cardW) / outline - 0.77
}

export function validPlates(v: unknown): Plates {
  const o = v as Partial<Plates> | null
  if (!o || !Array.isArray(o.list)) return FALLBACK
  const list = o.list
    .filter((p): p is Plate => !!p && typeof p.id === 'string' && typeof p.name === 'string' && Number.isFinite(p.cm))
    .map((p) => ({ id: p.id, name: p.name, cm: tidy(p.cm), how: p.how === 'ar' || p.how === 'card' ? p.how : 'typed' as How }))
  return { list, last: typeof o.last === 'string' && widthOf({ list, last: '' }, o.last) !== null ? o.last : FALLBACK.last }
}

/** The width behind a choice; null if the plate is gone. */
export function widthOf(p: Plates, key: string): number | null {
  return p.list.find((x) => x.id === key)?.cm ?? USUAL.find((cm) => String(cm) === key) ?? null
}

export function withPlate(p: Plates, plate: Plate): Plates {
  const known = p.list.some((x) => x.id === plate.id)
  return { list: known ? p.list.map((x) => (x.id === plate.id ? plate : x)) : [plate, ...p.list], last: plate.id }
}

export function withoutPlate(p: Plates, id: string): Plates {
  return { list: p.list.filter((x) => x.id !== id), last: p.last === id ? FALLBACK.last : p.last }
}

export const plates = persisted<Plates>('gym.plates.v1', FALLBACK, validPlates)
/** Whether the notice about Google Play Services for AR has been read. */
export const arNotice = persisted<boolean>('gym.arNotice.v1', false, (v) => v === true)
