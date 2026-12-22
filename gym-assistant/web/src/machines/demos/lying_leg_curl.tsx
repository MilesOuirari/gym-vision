import { Beam, Bent, Both, Cushion, FloorBar, Handle, Pivot, Pulley, Roller, Swing, Tube } from '../kit'
import { defineDemo, lerpN, type V3 } from '../demo'
import { chestPad, trunkOf } from '../shared/body'
import { ahead, at, Cam, down, flexFor, kneeOf, rollerOn, StackLine } from '../shared/legs_b'
import { addScaled, scale } from '../../three/vec'

// Face down on a bench that is bent at the hips, kneecaps just off its end and level with the
// pivot. The heels carry the roller up and over toward the buttocks; the hips stay down.
const HIPS: V3 = [0, 0.79, 0.02]
const PITCH = 101 // the trunk slopes down toward the head
const THIGH = -78 // the thighs slope down toward the knees
const KNEE = kneeOf(HIPS, THIGH)
const START = 8
const END = 116
const bend = (k: number): number => lerpN(START, END, k)
const turn = (k: number): number => bend(k) - START
const R = 0.055
const ALONG = 0.355
const PAD = rollerOn(KNEE, THIGH - START, 'back', ALONG, R)
const { up: trunk, front: chest } = trunkOf(PITCH)
const GRIP: V3 = [0.22, 0.36, 0.63]
const X = 0.29
const STACK: readonly [number, number] = [-0.64, 0.12]
const under = (p: V3, n: V3, d: number): V3 => addScaled(p, n, d)

function Machine() {
  const arm = addScaled(KNEE, down(THIGH - START), ALONG)
  const thighMid = addScaled(HIPS, down(THIGH), 0.205)
  const f = ahead(THIGH)
  // the rail under the two pads
  const railKnee = under(addScaled(HIPS, down(THIGH), 0.37), f, 0.22)
  const railHip = under(HIPS, [0, -1, 0], 0.255)
  const railHead = under(addScaled(HIPS, trunk, 0.5), chest, 0.27)
  return (
    <>
      <Cushion at={under(thighMid, f, 0.108)} normal={scale(f, -1)} long={down(THIGH)} size={[0.46, 0.36]} thick={0.08} name="thigh pad" />
      <Cushion {...chestPad(HIPS, PITCH, 0.3)} size={[0.4, 0.5]} thick={0.08} name="chest pad" />
      <Beam from={railKnee} to={railHip} w={0.08} d={0.06} face={[0, 1, 0]} />
      <Beam from={railHip} to={railHead} w={0.08} d={0.06} face={[0, 1, 0]} />
      <Beam from={[0, 0.05, -0.24]} to={[0, railHip[1] + 0.01, -0.2]} w={0.08} d={0.09} />
      <Beam from={[0, 0.05, 0.42]} to={[0, railHead[1] + 0.01, 0.38]} w={0.08} d={0.08} />
      <FloorBar from={[0, -0.36]} to={[0, 0.6]} w={0.08} />
      <FloorBar from={[-0.36, -0.36]} to={[0.4, -0.36]} />
      <FloorBar from={[-0.72, 0.42]} to={[0.34, 0.42]} />
      {/* grips under the head end */}
      <Both>{(s) => <group key={s}>
        <Bent points={[[s * 0.02, railHead[1] - 0.02, 0.44], [s * 0.1, railHead[1] - 0.03, 0.56], [s * 0.1, GRIP[1] + 0.02, GRIP[2]], [s * 0.15, GRIP[1], GRIP[2]]]} r={0.016} tension={0.3} />
        <Handle from={[s * 0.15, GRIP[1], GRIP[2]]} to={[s * 0.3, GRIP[1], GRIP[2]]} />
      </group>}</Both>
      {/* bracket to the pivot beside the knees */}
      <Bent points={[[0.03, railHip[1] - 0.03, -0.2], [0.18, railHip[1] - 0.03, -0.2], [X - 0.03, railHip[1], -0.24], [X - 0.03, KNEE[1], KNEE[2]]]} r={0.027} tension={0.25} />
      <Swing pivot={KNEE} angle={turn}>
        <Pivot at={at(X, KNEE)} r={0.05} width={0.07} />
        <Cam at={at(X + 0.055, KNEE)} />
        <Beam from={at(X + 0.022, KNEE)} to={at(X + 0.022, arm)} w={0.03} d={0.055} finish="accent" />
        <Beam from={at(X + 0.022, addScaled(arm, down(THIGH - START), -0.02))} to={at(X + 0.022, PAD)} w={0.03} d={0.045} finish="accent" />
        <Tube from={at(X + 0.03, PAD)} to={at(-0.2, PAD)} r={0.013} finish="steel" />
        <Roller from={at(0.23, PAD)} to={at(-0.23, PAD)} r={R} />
      </Swing>
      <Pulley at={[X + 0.055, 0.12, KNEE[2] - 0.13]} r={0.045} />
      <Beam from={[X + 0.03, 0.055, -0.36]} to={[X + 0.03, 0.055, KNEE[2] - 0.17]} w={0.045} d={0.05} face={[0, 1, 0]} />
      <StackLine at={STACK} lift={(k) => 0.34 * k} path={() => [[X - 0.02, 0.1, KNEE[2] - 0.1], [X + 0.055, 0.12, KNEE[2] - 0.085], [X + 0.055, KNEE[1], KNEE[2] - 0.085]]} />
    </>
  )
}

export const demos = [defineDemo({
  id: 'lying_leg_curl',
  name: { en: 'Lying leg curl', de: 'Beinbeugen liegend', fr: 'Flexion des jambes allongé', ar: 'ثني الساقين مستلقيًا' },
  phases: ['curl', 'lower'],
  tempo: { out: 1.3, hold: 0.4, back: 2.1 },
  view: 112,
  elevation: 14,
  bounds: [[-0.74, 0, -0.98], [0.42, 1.55, 0.86]],
  muscles: { hamstrings: 1, calves: 0.4, glutes: 0.25 },
  pose: (k) => ({
    hips: HIPS,
    pelvis: { pitch: PITCH },
    head: { pitch: -14 },
    legs: { flex: flexFor(THIGH, PITCH), abduct: 0, bend: bend(k), ankle: 4 },
    arms: { hand: GRIP, axis: [1, 0, 0], palm: [0, -0.3, -1], elbow: [0.9, -0.4, -0.7] },
  }),
  expect: [
    { joint: 'knee', start: [3, 22], end: [100, 130] },
    { joint: 'hip', start: [8, 35], end: [8, 35] },
    { joint: 'spine', start: [-8, 8], end: [-8, 8] },
  ],
  Machine,
})]
