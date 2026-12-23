/** Where a picture lies under the guide, and moving it there with one or two fingers. */
import { type PointerEvent, useRef } from 'react'
import type { Square } from '../native/bridge'

/** The picture's top left corner on the page, its width, and its turn about that corner in radians. */
export interface Placed { x: number; y: number; w: number; a: number }

/** Fills the page with the picture, as the camera's preview does. */
export function cover(pw: number, ph: number, vw: number, vh: number): Placed {
  const w = Math.max(vw, (vh * pw) / ph)
  return { x: (vw - w) / 2, y: (vh - (w * ph) / pw) / 2, w, a: 0 }
}

/** The guide in shares of the picture's width; for pictures that are not turned. */
export const plateIn = (p: Placed, g: Square): Square => ({ x: (g.x - p.x) / p.w, y: (g.y - p.y) / p.w, size: g.size / p.w })

/** What the fingers did: zoom and turn about a point of the page, and a shift. */
export interface Move { zoom?: number; turn?: number; cx: number; cy: number; dx?: number; dy?: number }

/** The picture after a move; its width stays between `least` and `most`. */
export function moved(p: Placed, { zoom = 1, turn = 0, cx, cy, dx = 0, dy = 0 }: Move, least: number, most: number): Placed {
  const w = Math.min(most, Math.max(least, p.w * zoom))
  const k = w / p.w
  const [c, s] = [Math.cos(turn) * k, Math.sin(turn) * k]
  const [x, y] = [p.x - cx, p.y - cy]
  return { x: cx + x * c - y * s + dx, y: cy + x * s + y * c + dy, w, a: p.a + turn }
}

/** The angle from one direction to another, the short way round. */
const between = (from: number, to: number): number => Math.atan2(Math.sin(to - from), Math.cos(to - from))

/** Pointer handler for the picture: one finger drags, two pinch, and turn if `turns`. */
export function useFingers(active: boolean, turns: boolean, move: (m: Move) => void): (e: PointerEvent) => void {
  const fingers = useRef(new Map<number, { x: number; y: number }>())
  return (e) => {
    const all = fingers.current
    if (!active) { all.clear(); return }
    const old = all.get(e.pointerId)
    const now = { x: e.clientX, y: e.clientY }
    if (e.type === 'pointerup' || e.type === 'pointercancel') { all.delete(e.pointerId); return }
    if (e.type === 'pointerdown') { (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); all.set(e.pointerId, now); return }
    if (!old) return
    all.set(e.pointerId, now)
    const other = [...all].find(([id]) => id !== e.pointerId)?.[1]
    if (!other) { move({ cx: now.x, cy: now.y, dx: now.x - old.x, dy: now.y - old.y }); return }
    // The other finger rests while this one is told of, so everything happens about it.
    move({
      zoom: Math.hypot(now.x - other.x, now.y - other.y) / Math.max(20, Math.hypot(old.x - other.x, old.y - other.y)),
      turn: turns ? between(Math.atan2(old.y - other.y, old.x - other.x), Math.atan2(now.y - other.y, now.x - other.x)) : 0,
      cx: other.x, cy: other.y,
    })
  }
}
