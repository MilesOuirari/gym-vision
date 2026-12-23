import { lerpN, type V3 } from '../../machines/demo'
import { Carry, DumbbellShape } from '../../machines/kit'
import { onChest, squeeze } from '../../machines/shared/racks'
import { Chair, palmOn } from '../body'
import { defineMove } from '../demo'

// Right hand on the seat of a chair, feet staggered, back flat and level with the floor. The left
// arm hangs, then draws the dumbbell back toward the hip without the trunk turning.
const PITCH = 68
const HIPS: V3 = [0, 0.864, -0.12]
const SEAT = 0.45
const sh = onChest(HIPS, PITCH, [0, 0, 0])
const end = onChest(HIPS, PITCH, [0, -0.29, 0.17])
const hand = (k: number): V3 => [lerpN(0.235, 0.29, k), lerpN(sh[1] - 0.65, end[1], k), lerpN(sh[2] + 0.01, end[2], k)]
const PALM = palmOn(0.21, sh[2] + 0.09, { y: SEAT, elbow: [0.5, 0.1, -1] })
const RIGHT = { ...PALM, hand: [-0.21, PALM.hand[1], PALM.hand[2]] as V3, elbow: [-0.5, 0.1, -1] as V3 }

export const demo = defineMove('dumbbell_row', {
  phases: ['row', 'lower'],
  tempo: { out: 1.2, hold: 0.35, back: 1.7, rest: 0.35 },
  view: 66,
  elevation: 12,
  bounds: [[-0.55, 0, -0.75], [0.55, 1.35, 0.95]],
  works: 'left',
  muscles: { lats: 1, mid_back: 0.8, biceps: 0.6, rear_delts: 0.5, forearms: 0.35 },
  pose: (k) => ({
    hips: HIPS,
    pelvis: { pitch: PITCH },
    head: { pitch: -20 },
    girdle: { left: squeeze(k), right: {} },
    legs: {
      left: { foot: [0.18, 0, -0.34], forward: [0.2, 0, 1], knee: [0.15, 0.1, 1] },
      right: { foot: [-0.17, 0, 0.16], forward: [-0.1, 0, 1], knee: [-0.12, 0.1, 1] },
    },
    arms: {
      left: { hand: hand(k), axis: [0, 0, 1], palm: [-1, 0, 0], elbow: [0.25, 0.25, -1] },
      right: RIGHT,
    },
  }),
  expect: [
    { joint: 'elbow', start: [0, 25], end: [80, 120] },
    { joint: 'shoulder', start: [55, 85], end: [-1, 35] },
    { joint: 'blades_back', start: [-3, -1], end: [2, 4] },
    { joint: 'trunk', start: [55, 80], end: [55, 80] },
    { joint: 'spine', start: [-5, 5], end: [-5, 5] },
    { joint: 'elbow', side: 'right', start: [0, 35], end: [0, 35] },
  ],
  Machine: () => (
    <>
      <group position={[-0.24, 0, 0]}><Chair z={sh[2] - 0.08} y={SEAT} face={-1} /></group>
      <Carry at={hand} along={() => [0, 0, 1]}><DumbbellShape head={0.064} /></Carry>
    </>
  ),
})
