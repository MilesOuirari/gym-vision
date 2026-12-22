import { Beam, Bent, Both, Cushion, FloorBar, Handle, Pivot, Roller, Swing, Tube } from '../kit'
import { BODY, defineDemo, lerpN, type V3 } from '../demo'
import { shouldersOf } from '../shared/body'
import { ahead, at, down, flexFor, kneeOf, rollerOn, WeightArm } from '../shared/legs_b'
import { addScaled, scale } from '../../three/vec'

// Bent forward on the forearms, the support knee on a side pad, the working thigh in the middle
// lane against its pad. That heel curls the roller up toward the buttock; then sides are changed.
const LANE = BODY.hipHalf // the body stands this far to its right, so that the left leg is in the middle
const HIPS: V3 = [-LANE, 0.98, 0]
const PITCH = 64
const THIGH = -26
const KNEE = at(0, kneeOf(HIPS, THIGH))
const START = 10
const END = 112
const bend = (k: number): number => lerpN(START, END, k)
const turn = (k: number): number => bend(k) - START
const R = 0.05
const ALONG = 0.355
const PAD = rollerOn(KNEE, THIGH - START, 'back', ALONG, R)
const KNEEL = HIPS[1] - BODY.thigh - 0.052 // top of the pad under the support knee
const SHOULDER = shouldersOf(HIPS, PITCH)
const ELBOW_Y = SHOULDER[1] - 0.285
const BAR: V3 = [0, ELBOW_Y + 0.03, SHOULDER[2] + 0.39]
const X = 0.135
const crank = (k: number): V3 => at(X, addScaled(KNEE, down(THIGH - bend(k)), 0.16))

function Machine() {
  const arm = addScaled(KNEE, down(THIGH - START), ALONG)
  const f = ahead(THIGH)
  const thighPad = addScaled(addScaled(at(0, HIPS), down(THIGH), 0.25), f, 0.1)
  const behindPad = addScaled(thighPad, f, 0.1)
  const table = ELBOW_Y - 0.032
  return (
    <>
      {/* front: forearm pad and the bar to hold */}
      <Cushion at={[0, table, SHOULDER[2] + 0.09]} normal={[0, 1, 0]} long={[1, 0, 0]} size={[0.24, 0.66]} name="forearm pad" />
      <Beam from={[0, 0.05, 0.5]} to={[0, table - 0.09, SHOULDER[2] + 0.09]} w={0.08} d={0.08} />
      <Beam from={[-0.24, table - 0.1, SHOULDER[2] + 0.09]} to={[0.24, table - 0.1, SHOULDER[2] + 0.09]} w={0.06} d={0.05} />
      <Both>{(s) => <Bent key={s} points={[[s * 0.2, table - 0.1, SHOULDER[2] + 0.1], [s * 0.2, table - 0.08, BAR[2] - 0.06], [s * 0.2, BAR[1], BAR[2]]]} r={0.016} tension={0.3} />}</Both>
      <Handle from={[-0.36, BAR[1], BAR[2]]} to={[0.36, BAR[1], BAR[2]]} />
      {/* middle: thigh pad of the working leg */}
      <Cushion at={thighPad} normal={scale(f, -1)} long={down(THIGH)} size={[0.19, 0.3]} name="thigh pad" />
      <Beam from={[0, 0.05, 0.16]} to={[0, behindPad[1] - 0.03, behindPad[2] + 0.01]} w={0.07} d={0.07} />
      <Beam from={[0, behindPad[1] - 0.02, behindPad[2] + 0.02]} to={[0, table - 0.14, 0.44]} w={0.06} d={0.05} />
      {/* sides: a pad for the support knee, one for each side */}
      <Both>{(s) => <group key={s}>
        <Cushion at={[s * 0.232, KNEEL, -0.1]} normal={[0, 1, 0]} long={[0, 0, 1]} size={[0.155, 0.4]} name={s < 0 ? 'knee pad' : 'other knee pad'} />
        <Beam from={[s * 0.232, 0.05, 0.02]} to={[s * 0.232, KNEEL - 0.08, 0.02]} w={0.055} d={0.055} />
        <Beam from={[s * 0.232, KNEEL - 0.1, 0.03]} to={[s * 0.232, KNEEL - 0.1, -0.26]} w={0.05} d={0.035} face={[0, 1, 0]} />
      </group>}</Both>
      <FloorBar from={[0, -0.3]} to={[0, 0.62]} w={0.08} />
      <FloorBar from={[-0.34, 0.56]} to={[0.34, 0.56]} />
      <FloorBar from={[-0.32, 0.02]} to={[0.32, 0.02]} />
      <FloorBar from={[-0.3, -0.72]} to={[0.16, -0.72]} />
      <Beam from={[0, 0.031, -0.28]} to={[0, 0.031, -0.72]} w={0.07} d={0.05} face={[0, 1, 0]} />
      {/* lever: turns in line with the knee */}
      <Bent points={[[0.02, behindPad[1], behindPad[2]], [0.1, behindPad[1], behindPad[2]], [0.105, KNEE[1] + 0.06, KNEE[2] + 0.16], [0.105, KNEE[1], KNEE[2]]]} r={0.018} tension={0.2} />
      <Swing pivot={KNEE} angle={turn}>
        <Pivot at={at(0.12, KNEE)} r={0.042} width={0.06} />
        <Beam from={at(X, KNEE)} to={at(X, arm)} w={0.026} d={0.05} finish="accent" />
        <Beam from={at(X, addScaled(arm, down(THIGH - START), -0.02))} to={at(X, PAD)} w={0.026} d={0.045} finish="accent" />
        <Tube from={at(X + 0.01, PAD)} to={at(-0.09, PAD)} r={0.013} finish="steel" />
        <Roller from={at(0.105, PAD)} to={at(-0.105, PAD)} r={R} />
        <Tube from={at(X - 0.02, crank(0))} to={at(X + 0.02, crank(0))} r={0.018} finish="dark" solid="ignore" />
      </Swing>
      <WeightArm from={crank} pivot={[0, 0.2, 0.13]} r={0.43} rod={0.3} peg={0.62} x={-0.4} />
      <Beam from={[0, 0.05, 0.13]} to={[0, 0.24, 0.13]} w={0.09} d={0.07} />
    </>
  )
}

const hand = (dx: number): V3 => [HIPS[0] + dx, BAR[1], BAR[2]]
export const demos = [defineDemo({
  id: 'kneeling_leg_curl',
  name: { en: 'Kneeling single-leg curl', de: 'Einbeiniges Beinbeugen kniend', fr: 'Flexion d’une jambe à genoux', ar: 'ثني ساق واحدة على الركبة' },
  phases: ['curl', 'lower'],
  tempo: { out: 1.2, hold: 0.4, back: 2 },
  view: 108,
  bounds: [[-0.56, 0, -0.85], [0.4, 1.45, 0.9]],
  works: 'left',
  muscles: { hamstrings: 1, calves: 0.35, glutes: 0.3 },
  pose: (k) => ({
    hips: HIPS,
    pelvis: { pitch: PITCH },
    head: { pitch: -16 },
    legs: {
      left: { flex: flexFor(THIGH, PITCH), bend: bend(k), ankle: 2 },
      right: { flex: flexFor(0, PITCH), bend: 90, ankle: 55 },
    },
    arms: {
      left: { hand: hand(0.19), axis: [1, 0, 0], palm: [0, -1, 0.1], elbow: [0.35, -1, 0.1] },
      right: { hand: hand(-0.19), axis: [1, 0, 0], palm: [0, -1, 0.1], elbow: [-0.35, -1, 0.1] },
    },
  }),
  expect: [
    { joint: 'knee', side: 'left', start: [3, 25], end: [95, 125] },
    { joint: 'hip', side: 'left', start: [25, 50], end: [25, 50] },
    { joint: 'knee', side: 'right', start: [80, 100], end: [80, 100] },
    { joint: 'spine', start: [-8, 8], end: [-8, 8] },
  ],
  Machine,
})]
