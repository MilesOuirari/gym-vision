import { Beam, Bent, Block, Both, Cushion, FloorBar, FootPlate, Handle, Pivot, Plates, Swing, Tube } from '../kit'
import { addScaled } from '../../three/vec'
import { defineDemo, lerpN, turned, type V3 } from '../demo'
import { chestPad, trunkOf } from '../shared/body'

// Standing on a slanted plate, chest on the inclined pad with its top below the collarbones.
// The yoke is hinged at the floor behind the feet; its handles hang under the straight arms at
// the start and come up to the lower chest while the trunk never leaves the pad.
const HIPS: V3 = [0, 0.875, -0.2]
const LEAN = 48
const FEET: V3 = [0.14, 0.21, -0.825]
const FEET_N: V3 = [0, 0.85, 0.527]
const P: V3 = [0.4, 0.12, -1.12]
const GRIP: V3 = [0.3, 0.528, 0.245]
const TURN = -15.5
const angle = (k: number): number => TURN * k
const hand = (k: number): V3 => turned(GRIP, P, [1, 0, 0], angle(k))

function Machine() {
  const pad = chestPad(HIPS, LEAN, 0.3)
  const { up, front } = trunkOf(LEAN)
  const behind = addScaled(pad.at, front, 0.1)
  const post: V3 = addScaled(behind, up, 0.02)
  return (
    <>
      <Cushion {...pad} size={[0.27, 0.46]} thick={0.075} name="chest pad" />
      <Beam from={addScaled(behind, up, -0.2)} to={addScaled(behind, up, 0.2)} w={0.06} d={0.05} face={front} />
      <Beam from={[0, 0.05, 0.12]} to={post} w={0.075} d={0.075} />
      <FloorBar from={[0, -1.14]} to={[0, 0.74]} w={0.08} />
      <FloorBar from={[-0.42, -1.14]} to={[0.42, -1.14]} />
      <FloorBar from={[-0.36, 0.74]} to={[0.36, 0.74]} />
      <FootPlate at={[0, FEET[1], FEET[2]]} normal={FEET_N} long={[0, -0.527, 0.85]} size={[0.46, 0.36]} />
      <Beam from={[0, 0.05, -0.73]} to={[0, FEET[1] - 0.09, -0.73]} w={0.3} d={0.05} />
      <Beam from={[0, 0.05, -0.92]} to={[0, FEET[1] + 0.03, -0.92]} w={0.3} d={0.05} />
      {/* the rests the yoke is lifted from */}
      <Both>{(s) => <group key={s}>
        <Beam from={[s * 0.36, 0.05, 0.74]} to={[s * 0.36, 0.42, 0.62]} w={0.05} d={0.05} />
        <Block at={[s * 0.36, 0.43, 0.61]} size={[0.07, 0.03, 0.09]} finish="rubber" />
        <Block at={[s * 0.4, 0.1, -1.14]} size={[0.05, 0.12, 0.09]} />
      </group>}</Both>
      <Tube from={[-0.44, P[1], P[2]]} to={[0.44, P[1], P[2]]} r={0.022} finish="steel" />
      <Swing pivot={[0, P[1], P[2]]} angle={angle}>
        <Both>{(s) => <group key={s}>
          <Pivot at={[s * P[0], P[1], P[2]]} r={0.05} width={0.08} />
          <Bent points={[[s * P[0], P[1], P[2]], [s * 0.4, 0.31, -0.4], [s * 0.4, 0.47, 0.2], [s * 0.37, 0.52, 0.52], [s * 0.25, 0.53, 0.66], [0, 0.53, 0.68]]} r={0.028} finish="accent" tension={0.4} />
          <Tube from={[s * 0.4, 0.475, GRIP[2] - 0.01]} to={[s * 0.4, GRIP[1], GRIP[2]]} r={0.015} finish="steel" />
          <Handle from={[s * 0.415, GRIP[1], GRIP[2]]} to={[s * 0.215, GRIP[1], GRIP[2]]} />
        </group>}</Both>
        <Block at={[0, 0.53, 0.69]} size={[0.1, 0.09, 0.07]} finish="accent" />
        <Plates at={[0, 0.53, 0.75]} dir={[0, 0.12, 1]} count={2} r={0.2} />
      </Swing>
    </>
  )
}

export const demos = [defineDemo({
  id: 'chest_supported_t_bar_row',
  name: { en: 'Chest-supported T-bar row', de: 'T-Bar-Rudern mit Brustpolster', fr: 'Rowing T-bar avec appui poitrine', ar: 'تجديف T-bar بدعم الصدر' },
  phases: ['row', 'return'],
  tempo: { out: 1.2, hold: 0.45, back: 1.9 },
  view: 104,
  elevation: 12,
  bounds: [[-0.55, 0, -1.24], [0.55, 1.55, 0.98]],
  muscles: { mid_back: 1, lats: 1, rear_delts: 0.6, biceps: 0.5, forearms: 0.3, lower_back: 0.15 },
  pose: (k) => ({
    hips: HIPS,
    pelvis: { pitch: LEAN },
    girdle: { up: lerpN(0, -0.01, k), back: lerpN(-0.025, 0.03, k) },
    head: { pitch: -16 },
    legs: { foot: FEET, up: FEET_N, forward: [0.1, -0.527, 0.85], knee: [0.12, 0, 1] },
    arms: { hand: hand(k), axis: [1, 0, 0], palm: [0, -0.3, -1], elbow: [0.6, 0.4, -1] },
  }),
  expect: [
    { joint: 'elbow', start: [5, 35], end: [90, 130] },
    { joint: 'shoulder', start: [35, 65], end: [15, 50] },
    { joint: 'blades_back', start: [-5, -1], end: [1, 5] },
    { joint: 'trunk', start: [40, 60], end: [40, 60] },
    { joint: 'knee', start: [5, 35], end: [5, 35] },
  ],
  Machine,
})]
