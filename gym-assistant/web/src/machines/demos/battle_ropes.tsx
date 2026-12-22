import { defineDemo, type DemoPose, type V3 } from '../demo'
import { Both, Rope, Tube, Block } from '../kit'
import { addScaled } from '../../three/vec'
import { feetOn } from '../shared/body'

// Alternating waves from a quarter squat: hips and trunk still, the arms whipping up and down in
// turn so each wave runs all the way to the anchor.
const END = 2.9
/** The rope runs through the fist like a hammer: taped end up past the thumb, the rest out below toward the anchor. */
const GRIP: V3 = [0, 0.93, -0.37]
const hand = (t: number, s: 1 | -1): V3 => [s * 0.25, 0.93 + s * 0.2 * Math.cos(t * Math.PI * 2), 0.43]

function pose(_: number, t: number): DemoPose {
  const arm = (s: 1 | -1) => ({ hand: hand(t, s), axis: GRIP, palm: [-s, 0, 0] as V3, elbow: [s * 0.3, -1, -0.45] as V3, r: 0.022, curl: 'fist' as const })
  return {
    hips: [0, 0.77, -0.14],
    pelvis: { pitch: 24 },
    spine: { pitch: 3 },
    head: { pitch: -18 },
    legs: { ...feetOn(0.22, 0, 14), knee: [0.3, 0.2, 1] },
    arms: { left: arm(1), right: arm(-1) },
  }
}

const rope = (s: 1 | -1) => (_: number, t: number): V3[] => {
  const h = hand(t, s)
  const points: V3[] = [addScaled(h, GRIP, 0.08), h, addScaled(h, GRIP, -0.07)]
  for (let i = 1; i <= 24; i++) {
    const d = i / 24
    const base = 0.03 + (0.9 - 0.03) * Math.max(0, 1 - d / 0.42) ** 1.7
    const wave = s * 0.27 * Math.cos((t - d * 2) * Math.PI * 2) * (1 - 0.65 * d) * Math.min(1, (1 - d) * 5)
    points.push([s * (0.25 - 0.17 * d), Math.max(0.028, base + wave), 0.43 + (END - 0.43) * d])
  }
  return points
}

function Machine() {
  return (
    <>
      <Both>{(s) => (
        <group key={s}>
          <Rope r={0.022} count={90} finish="dark" points={rope(s)} />
          {/* the taped end in the hand */}
          <Rope r={0.025} count={8} finish="red" points={(_, t) => { const h = hand(t, s); return [addScaled(h, GRIP, 0.1), addScaled(h, GRIP, -0.05)] }} />
        </group>
      )}</Both>
      {/* one rope, looped round the anchor */}
      <Rope r={0.022} count={30} finish="dark" points={() => [[0.08, 0.028, END], [0.07, 0.028, END + 0.13], [0, 0.028, END + 0.19], [-0.07, 0.028, END + 0.13], [-0.08, 0.028, END]]} />
      <Tube from={[0, 0, END + 0.08]} to={[0, 0.16, END + 0.08]} r={0.04} finish="steel" />
      <Block at={[0, 0.012, END + 0.08]} size={[0.34, 0.024, 0.34]} finish="iron" solid="ignore" />
    </>
  )
}

export const demos = [defineDemo({
  id: 'alternating_waves',
  name: { en: 'Alternating waves', de: 'Wechselwellen', fr: 'Vagues alternées', ar: 'الموجات المتبادلة' },
  cycle: 0.8,
  phases: ['swing'],
  path: false,
  view: 68,
  elevation: 15,
  bounds: [[-0.55, 0, -0.55], [0.55, 1.7, 3.15]],
  muscles: { front_delts: 1, side_delts: 0.8, forearms: 0.7, abs: 0.7, quads: 0.4, glutes: 0.3 },
  pose,
  expect: [
    { joint: 'shoulder', side: 'left', start: [40, 85], end: [10, 45] },
    { joint: 'shoulder', side: 'right', start: [10, 45], end: [40, 85] },
    { joint: 'knee', start: [40, 75], end: [40, 75] },
  ],
  Machine,
})]
