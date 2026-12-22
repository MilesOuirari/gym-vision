import { defineDemo, lerpN, type DemoPose, type V3 } from '../demo'
import { add, addScaled, normalize, sub } from '../../three/vec'
import { Mat } from '../kit'
import { Ribbon, smooth } from '../shared/functional'

// Lateral band walk: stay in a half squat, step out against the band just above the knees, keep
// the knees pushed out and the toes forward.
function pose(k: number): DemoPose {
  const e = smooth(k)
  const x = lerpN(0.19, 0.47, e)
  return {
    hips: [(x - 0.19) * 0.5, 0.79, -0.13],
    pelvis: { pitch: 28 },
    spine: { pitch: 4 },
    head: { pitch: -18 },
    legs: {
      left: { foot: [x, 0.07 * Math.sin(Math.PI * k), 0], knee: [0.25, 0.2, 1] },
      right: { foot: [-0.19, 0, 0], knee: [-0.25, 0.2, 1] },
    },
    arms: { flex: 55, abduct: 4, bend: 105 },
  }
}

/** The loop round both thighs, a little above the knees. */
const loop = (dy: number) => (_: number, __: number, s: { joints: Record<string, unknown> } | null): V3[] => {
  const j = s?.joints as Record<string, V3> | undefined
  const at = (side: 'left' | 'right'): V3 => {
    if (!j) return [side === 'left' ? 0.17 : -0.17, 0.55, 0]
    const knee = j[`${side}_knee`]
    return add(addScaled(knee, normalize(sub(j[`${side}_hip`], knee)), 0.1 + dy), [0, 0, 0])
  }
  const l = at('left')
  const r = at('right')
  const p = (c: V3, x: number, z: number): V3 => [c[0] + x, c[1], c[2] + z]
  return [p(r, 0, 0.085), p(l, 0, 0.085), p(l, 0.064, 0.056), p(l, 0.088, -0.005), p(l, 0.064, -0.064), p(l, 0, -0.088), p(r, 0, -0.088), p(r, -0.064, -0.064), p(r, -0.088, -0.005), p(r, -0.064, 0.056), p(r, 0, 0.085)]
}

function Machine() {
  return (
    <>
      <Ribbon wide={[0, 1, 0]} width={0.062} thick={0.008} count={90} points={loop(0)} />
      <Mat at={[0.12, 0]} size={[1.3, 0.75]} />
    </>
  )
}

export const demos = [defineDemo({
  id: 'lateral_walk',
  name: { en: 'Lateral band walk', de: 'Seitwärtsgehen mit Miniband', fr: 'Marche latérale avec élastique', ar: 'المشي الجانبي بالشريط' },
  tempo: { out: 1, hold: 0.4, back: 1.1, rest: 0.3 },
  phases: ['step', 'return'],
  view: 14,
  bounds: [[-0.55, 0, -0.55], [0.85, 1.6, 0.5]],
  muscles: { abductors: 1, glutes: 0.9, quads: 0.5 },
  pose,
  expect: [
    { joint: 'hip_out', side: 'left', start: [0, 20], end: [18, 45] },
    { joint: 'knee', side: 'left', start: [45, 85], end: [40, 80] },
    { joint: 'knee', side: 'right', start: [45, 85], end: [35, 80] },
  ],
  Machine,
})]
