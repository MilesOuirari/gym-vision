import { lerpN, type V3 } from '../../machines/demo'
import { Bent, Block, Carry } from '../../machines/kit'
import { onChest, squeeze } from '../../machines/shared/racks'
import { defineMove } from '../demo'

// Hips back, knees soft, back flat and still. The loaded backpack hangs from both hands by its
// straps and is drawn to the belly, elbows passing close to the ribs.
const PITCH = 60
const HIPS: V3 = [0, 0.855, -0.16]
const sh = onChest(HIPS, PITCH, [0, 0, 0])
const end = onChest(HIPS, PITCH, [0, -0.195, 0.235])
const hand = (k: number): V3 => [lerpN(0.14, 0.17, k), lerpN(sh[1] - 0.645, end[1], k), lerpN(sh[2] + 0.02, end[2], k)]

function Backpack() {
  return (
    <Carry at={(k) => [0, hand(k)[1], hand(k)[2]]}>
      <Block at={[0, -0.21, 0]} size={[0.27, 0.3, 0.15]} radius={0.06} finish="red" solid="ignore" name="backpack" />
      <Block at={[0, -0.255, 0.082]} size={[0.21, 0.16, 0.05]} radius={0.022} finish="red" solid="ignore" name="pocket" />
      <Block at={[0, -0.19, 0.083]} size={[0.17, 0.008, 0.056]} radius={0.002} finish="dark" solid="ignore" />
      {[1, -1].map((s) => <Bent key={s} points={[[s * 0.08, -0.08, -0.03], [s * hand(0)[0], -0.035, -0.015], [s * hand(0)[0], 0, 0], [s * hand(0)[0], -0.02, 0.035], [s * 0.1, -0.1, 0.06]]} r={0.013} finish="belt" tension={0.4} />)}
    </Carry>
  )
}

export const demo = defineMove('backpack_row', {
  phases: ['row', 'lower'],
  tempo: { out: 1.2, hold: 0.4, back: 1.7, rest: 0.35 },
  view: 68,
  path: false,
  elevation: 10,
  bounds: [[-0.45, 0, -0.65], [0.45, 1.3, 0.7]],
  muscles: { mid_back: 1, lats: 0.9, biceps: 0.65, rear_delts: 0.5, lower_back: 0.5, hamstrings: 0.3, forearms: 0.35 },
  pose: (k) => ({
    hips: HIPS,
    pelvis: { pitch: PITCH },
    head: { pitch: -22 },
    girdle: squeeze(k),
    legs: { foot: [0.15, 0, 0], forward: [0.17, 0, 1], knee: [0.15, 0.2, 1] },
    arms: { hand: hand(k), axis: [0, 0, 1], palm: [-1, 0, 0], elbow: [0.25, 0.2, -1], curl: 'fist' },
  }),
  expect: [
    { joint: 'elbow', start: [0, 30], end: [80, 125] },
    { joint: 'shoulder', start: [45, 75], end: [-1, 35] },
    { joint: 'blades_back', start: [-3, -1], end: [2, 4] },
    { joint: 'trunk', start: [50, 70], end: [50, 70] },
    { joint: 'spine', start: [-5, 5], end: [-5, 5] },
    { joint: 'knee', start: [20, 50], end: [20, 50] },
  ],
  Machine: Backpack,
})
