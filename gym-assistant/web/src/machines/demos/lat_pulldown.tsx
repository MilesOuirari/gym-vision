import { Beam, Shift } from '../kit'
import { defineDemo, lerpN, type V3 } from '../demo'
import { feetOn } from '../shared/body'
import { HighCable, PulldownBar, PulldownTower, SeatOnPost, ThighRollers } from '../shared/back'

// Facing the tower, thighs pinned, leaning back a few degrees and staying there. The bar comes
// straight down in front of the face to the upper chest; the elbows travel down to the ribs.
const HIPS: V3 = [0, 0.53, 0]
const LEAN = -14
const LINE = 0.11 // the cable hangs here
const GRIP = 0.4
const bar = (k: number): V3 => [0, lerpN(1.583, 0.985, k), LINE]

function Machine() {
  return (
    <PulldownTower line={LINE} lift={(k) => bar(0)[1] - bar(k)[1]}>
      <SeatOnPost top={HIPS[1] - 0.072} z={0.06} />
      <Beam from={[0, 0.27, 0.02]} to={[0, 0.27, 0.68]} w={0.055} d={0.07} face={[0, 1, 0]} />
      <ThighRollers y={0.695} z={0.3} foot={[0, 0.28, 0.3]} />
      <HighCable line={LINE} end={(k) => [0, bar(k)[1] + 0.09, LINE]} />
      <Shift by={(k) => [0, bar(k)[1] - bar(0)[1], 0]}><PulldownBar at={bar(0)} grip={GRIP} /></Shift>
    </PulldownTower>
  )
}

export const demos = [defineDemo({
  id: 'lat_pulldown',
  name: { en: 'Lat pulldown', de: 'Latzug', fr: 'Tirage vertical', ar: 'سحب علوي للظهر' },
  phases: ['pull', 'return'],
  tempo: { out: 1.3, hold: 0.4, back: 2 },
  view: 132,
  bounds: [[-0.62, 0, -0.45], [0.62, 2.3, 1]],
  muscles: { lats: 1, mid_back: 0.6, biceps: 0.55, rear_delts: 0.4, forearms: 0.3 },
  pose: (k) => ({
    hips: HIPS,
    pelvis: { pitch: LEAN },
    girdle: { up: lerpN(0.035, -0.02, k), back: lerpN(0, 0.02, k) },
    head: { pitch: 2 },
    legs: feetOn(0.17, 0.42, 10),
    arms: { hand: [GRIP, bar(k)[1], LINE], axis: [1, 0, 0], palm: [0, -0.25, 1], elbow: [0.6, -1, -0.15], r: 0.0165 },
  }),
  expect: [
    { joint: 'elbow', start: [5, 35], end: [100, 135] },
    { joint: 'shoulder', start: [135, 170], end: [25, 60] },
    { joint: 'blades_up', start: [1, 6], end: [-4, 0] },
    { joint: 'blades_back', start: [-3, 1], end: [1, 4] },
    { joint: 'trunk', start: [-20, -5], end: [-20, -5] },
  ],
  Machine,
})]
