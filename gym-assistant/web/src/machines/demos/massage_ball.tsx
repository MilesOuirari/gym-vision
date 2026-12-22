import { defineDemo, lerpN, type DemoPose } from '../demo'
import { Beam, Block, Shift } from '../kit'
import { Oval } from '../shared/functional'
import { feetOn } from '../shared/body'

// The ball trapped between the muscle beside the shoulder blade and a wall: lean in and slowly
// bend and straighten the knees so it travels a few centimetres up and down the back.
const R = 0.042
const WALL = -0.2
const BALL: [number, number, number] = [-0.085, 1.29, WALL + R]

function pose(k: number): DemoPose {
  return {
    hips: [0, lerpN(0.905, 0.815, k), -0.015],
    pelvis: { pitch: -4 },
    head: { pitch: 4 },
    legs: { ...feetOn(0.15, 0.2, 10), knee: [0.1, 0.2, 1] },
    arms: { flex: 6, abduct: 12, bend: 20 },
  }
}

const SPIKES: [number, number, number][] = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0.7, 0.7, 0], [-0.7, 0.7, 0], [0.7, -0.7, 0], [-0.7, -0.7, 0], [0.7, 0, 0.7], [-0.7, 0, 0.7], [0, 0.7, 0.7], [0, -0.7, 0.7], [0.58, 0.58, 0.58], [-0.58, 0.58, 0.58], [0.58, -0.58, 0.58], [-0.58, -0.58, 0.58]]

function Machine() {
  return (
    <>
      <Block at={[0, 0.95, WALL - 0.035]} size={[0.62, 1.9, 0.07]} finish="frame" solid="soft" name="wall" />
      <Beam from={[-0.34, 0.03, WALL - 0.035]} to={[0.34, 0.03, WALL - 0.035]} w={0.14} d={0.06} face={[0, 1, 0]} />
      <Shift by={(k) => [0, -0.045 * k, 0]}>
        <Oval at={BALL} radii={[R * 0.93, R * 0.93, R * 0.93]} finish="red" />
        {SPIKES.map((d, i) => <Oval key={i} at={[BALL[0] + d[0] * R, BALL[1] + d[1] * R, BALL[2] + d[2] * R]} radii={[0.008, 0.008, 0.008]} finish="red" />)}
      </Shift>
    </>
  )
}

export const demos = [defineDemo({
  id: 'upper_back_release',
  name: { en: 'Upper-back release at the wall', de: 'Rückenmassage an der Wand', fr: 'Massage du dos contre le mur', ar: 'تدليك الظهر على الحائط' },
  tempo: { out: 2.2, hold: 0.8, back: 2.2, rest: 0.5 },
  phases: ['roll', 'return'],
  view: 92,
  bounds: [[-0.4, 0, -0.35], [0.4, 1.9, 0.55]],
  muscles: { mid_back: 1, rear_delts: 0.4, quads: 0.3 },
  pose,
  expect: [
    { joint: 'knee', start: [10, 45], end: [40, 75] },
    { joint: 'trunk', start: [-12, 2], end: [-12, 2] },
  ],
  Machine,
})]
