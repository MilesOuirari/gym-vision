import { describe, expect, it } from 'vitest'
import { CARD_CM, type Plate, tidy, USUAL, validPlates, widthByCard, widthOf, withoutPlate, withPlate } from './plates'

const blue: Plate = { id: 'p1', name: 'Blue', cm: 25.5, how: 'ar' }
const none = validPlates(null)

describe('my plates', () => {
  it('keeps the newest first and uses it', () => {
    const two = withPlate(withPlate(none, blue), { ...blue, id: 'p2', name: '', cm: 20 })
    expect(two.list.map((p) => p.id)).toEqual(['p2', 'p1'])
    expect(widthOf(two, two.last)).toBe(20)
    const edited = withPlate(two, { ...blue, cm: 26 })
    expect(edited.list.map((p) => p.cm)).toEqual([20, 26])
    expect(edited.last).toBe('p1')
  })

  it('falls back to the usual size when the plate in use is removed', () => {
    const p = withoutPlate(withPlate(none, blue), 'p1')
    expect(p).toEqual(none)
    expect(USUAL).toContain(widthOf(p, p.last))
    expect(withoutPlate({ list: [blue], last: '18' }, 'p1').last).toBe('18')
  })

  it('survives whatever is stored', () => {
    for (const bad of [undefined, 3, {}, { list: 'x' }, { list: [null, { id: 1 }, { id: 'a', name: 'b', cm: NaN }], last: 'a' }]) expect(validPlates(bad)).toEqual(none)
    expect(validPlates({ list: [{ ...blue, cm: 400, how: '?' }], last: 'p1' })).toEqual({ list: [{ ...blue, cm: 45, how: 'typed' }], last: 'p1' })
  })

  it('rounds to half centimetres within what can be estimated', () => {
    expect([25.6, 25.8, 3, 90].map(tidy)).toEqual([25.5, 26, 8, 45])
  })
})

describe('a plate measured with a card', () => {
  /** A camera straight above, `d` cm over the table: how wide things look, in shares of the distance. */
  const measure = (cm: number, d: number): number => {
    const ring = 300
    const outline = 240
    const rimLooks = cm / (d - 2)
    const cardLooks = CARD_CM / (d - 0.6)
    // Picture widths at which each fills its outline, for a picture that spans 1.1 distances.
    return widthByCard((ring * 1.1) / rimLooks, ring, (outline * 1.1) / cardLooks, outline)
  }
  it('is right to a few millimetres for small and large plates', () => {
    for (const cm of [18, 22, 26, 30]) expect(Math.abs(measure(cm, cm / 0.55 + 2) - cm)).toBeLessThan(0.15)
  })
  it('stays within a centimetre when the picture was taken from nearer or further', () => {
    for (const k of [0.75, 1.5]) expect(Math.abs(measure(26, (26 / 0.55) * k + 2) - 26)).toBeLessThan(0.6)
  })
})
