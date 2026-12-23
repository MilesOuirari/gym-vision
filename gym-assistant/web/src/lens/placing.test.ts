import { describe, expect, it } from 'vitest'
import { cover, moved, plateIn } from './placing'

describe('the picture under the guide', () => {
  const p = cover(900, 1200, 400, 800)
  it('fills the page and finds the plate in it', () => {
    expect(p).toEqual({ x: -100, y: 0, w: 600, a: 0 })
    expect(plateIn(p, { x: 40, y: 100, size: 320 })).toEqual({ x: 140 / 600, y: 100 / 600, size: 320 / 600 })
  })

  it('zooms about the fingers and stays within reason', () => {
    const q = moved(p, { zoom: 2, cx: 200, cy: 260 }, 256, 2560)
    expect((200 - q.x) / q.w).toBeCloseTo((200 - p.x) / p.w)
    expect((260 - q.y) / q.w).toBeCloseTo((260 - p.y) / p.w)
    expect(moved(p, { zoom: 0.001, cx: 0, cy: 0 }, 256, 2560).w).toBe(256)
    expect(moved(p, { zoom: 100, cx: 0, cy: 0 }, 256, 2560).w).toBe(2560)
    expect(moved(p, { cx: 0, cy: 0, dx: 5, dy: -7 }, 256, 2560)).toEqual({ x: p.x + 5, y: p.y - 7, w: p.w, a: 0 })
  })

  it('turns about the fingers without changing size', () => {
    const q = moved(p, { turn: Math.PI / 2, cx: 200, cy: 300 }, 256, 2560)
    // The corner was 300 left of and 300 above the finger; a quarter turn puts it to the right.
    expect(q.x).toBeCloseTo(500)
    expect(q.y).toBeCloseTo(0)
    expect(q.w).toBe(600)
    const back = moved(q, { turn: -Math.PI / 2, cx: 200, cy: 300 }, 256, 2560)
    expect(back.x).toBeCloseTo(p.x)
    expect(back.a).toBeCloseTo(0)
  })
})
