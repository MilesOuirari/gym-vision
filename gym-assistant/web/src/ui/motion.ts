/**
 * Motion rules from the design (tokens.css): durations, easings and springs, in the units the
 * motion library wants. Use these instead of literal numbers.
 */
import type { Transition } from 'motion/react'

export const DUR = { tap: 0.12, std: 0.24, sheet: 0.38, camera: 0.6, heat: 0.9 } as const
export const EASE = {
  out: [0.22, 1, 0.36, 1] as const,
  in: [0.4, 0, 1, 1] as const,
  inout: [0.65, 0, 0.35, 1] as const,
}
export const SPRING = {
  ui: { type: 'spring', stiffness: 320, damping: 30, mass: 1 } as Transition,
  figure: { type: 'spring', stiffness: 120, damping: 20, mass: 1 } as Transition,
  count: { type: 'spring', stiffness: 500, damping: 34, mass: 1 } as Transition,
}

/** Entrance of list rows: each a little after the one before. */
export const rowIn = (i: number, reduced: boolean) => ({
  initial: reduced ? { opacity: 0 } : { opacity: 0, y: 10 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: DUR.std + 0.1, ease: EASE.out, delay: Math.min(i, 10) * 0.035 + 0.06 },
})
