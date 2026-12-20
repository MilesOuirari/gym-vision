/**
 * A small seeded random generator, so plans are reproducible. Math.random is never used.
 * mulberry32 (Tommy Ettinger, public domain): 32 bits of state, good enough for picking foods.
 */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Spreads neighbouring seeds (1, 2, 3 …) far apart, so day 2 is not a near-copy of day 1. */
export function seedFrom(n: number): number {
  let h = (Math.floor(n) ^ 0x9e3779b9) >>> 0
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b) >>> 0
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35) >>> 0
  return (h ^ (h >>> 16)) >>> 0
}
