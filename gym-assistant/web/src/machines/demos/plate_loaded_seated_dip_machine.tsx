import { add, addScaled } from '../../three/vec'
import { Beam, Both, Cushion, FloorBar, Handle, Pivot, Plates, Roller, Swing, Tube } from '../kit'
import { defineDemo, turned, turnedDir, type V3 } from '../demo'
import { at, leftShoulder, SeatOnPost } from '../shared/arms'
import { chestPad } from '../shared/body'

// Seated facing the chest pad, thighs under the roller. Two levers turn on bearings in front
// of the seat: pressing the handles down beside the hips lifts the plates at the front ends.
const HIPS: V3 = [0, 0.56, -0.06]
const LEAN = 6
const S = leftShoulder(HIPS, LEAN)
const PIVOT: V3 = [0, 0.56, 0.5]
const G: V3 = [0.315, S[1] - 0.38, HIPS[2] + 0.02]
const X: V3 = [1, 0, 0]
const TURN = -26
const turn = (k: number): number => TURN * k
const back: V3 = (() => { const y = G[1] - PIVOT[1], z = G[2] - PIVOT[2], l = Math.hypot(y, z); return [0, y / l, z / l] })()
// the front half of the lever is cranked a little downward, so the plates start low
const fore = turnedDir([0, -back[1], -back[2]], X, 6)
const HORN = addScaled(PIVOT, fore, 0.4)
const PAD = chestPad(HIPS, LEAN, 0.36)
const XL = 0.375
const THIGH: V3 = [0, HIPS[1] + 0.155, 0.17]

function Machine() {
  const post: V3 = [0, 0.05, 0.36]
  return (
    <>
      <FloorBar from={[0, -0.36]} to={[0, 0.98]} />
      <FloorBar from={[-0.3, -0.36]} to={[0.3, -0.36]} />
      <FloorBar from={[-0.46, 0.62]} to={[0.46, 0.62]} />
      <SeatOnPost hips={HIPS} z={-0.04} size={[0.36, 0.36]} forward={0.04} />
      <Cushion {...PAD} size={[0.26, 0.3]} />
      <Beam from={post} to={add(PAD.at, [0, -0.04, 0.13])} w={0.07} d={0.08} />
      <Beam from={add(PAD.at, [0, -0.02, 0.07])} to={add(PAD.at, [0, -0.04, 0.14])} w={0.06} d={0.06} face={[0, 1, 0]} />
      <Beam from={[0, THIGH[1], THIGH[2]]} to={[0, THIGH[1] - 0.02, 0.27]} w={0.045} d={0.045} face={[0, 1, 0]} />
      <Roller from={at(0.25, THIGH)} to={at(0.03, THIGH)} r={0.05} name="thigh roller" />
      <Roller from={at(-0.03, THIGH)} to={at(-0.25, THIGH)} r={0.05} name="thigh roller" />
      <Tube from={at(-0.32, PIVOT)} to={at(0.32, PIVOT)} r={0.024} finish="steel" solid="ignore" />
      <Beam from={[0, 0.5, 0.33]} to={PIVOT} w={0.06} d={0.05} face={[0, 1, 0]} />
      <Both>{(s) => <group key={s}>
        <Beam from={[s * 0.3, 0.05, 0.62]} to={at(s * 0.3, PIVOT)} w={0.05} d={0.07} />
        <Pivot at={at(s * 0.3, PIVOT)} r={0.05} width={0.07} />
        <Swing pivot={PIVOT} angle={turn}>
          <Tube from={at(s * (XL - 0.03), PIVOT)} to={at(s * (XL + 0.03), PIVOT)} r={0.05} finish="accent" name="hub" />
          <Beam from={at(s * XL, PIVOT)} to={at(s * XL, addScaled(G, back, -0.15))} w={0.045} d={0.065} face={[0, 1, 0]} finish="accent" />
          <Beam from={at(s * (XL + 0.022), addScaled(G, back, -0.13))} to={at(s * (G[0] - 0.02), addScaled(G, back, -0.13))} w={0.045} d={0.05} face={[0, 1, 0]} finish="accent" />
          <Handle from={at(s * G[0], addScaled(G, back, -0.11))} to={at(s * G[0], addScaled(G, back, 0.08))} r={0.02} />
          <Beam from={at(s * XL, PIVOT)} to={at(s * XL, HORN)} w={0.045} d={0.065} face={[0, 1, 0]} finish="accent" />
          <Plates at={at(s * (XL + 0.04), HORN)} dir={[s, 0, 0]} count={2} r={0.2} />
        </Swing>
      </group>}</Both>
    </>
  )
}

export const demos = [defineDemo({
  id: 'seated_dip',
  name: { en: 'Seated dip', de: 'Dips im Sitzen', fr: 'Dips assis à charge libre', ar: 'الغطس جالسًا بالأقراص' },
  phases: ['press', 'return'],
  tempo: { out: 1.2, hold: 0.4, back: 2 },
  view: 108,
  elevation: 13,
  bounds: [[-0.62, 0, -0.45], [0.62, 1.4, 1.12]],
  muscles: { triceps: 1, chest: 0.5, front_delts: 0.4 },
  pose: (k) => ({
    hips: HIPS,
    pelvis: { pitch: LEAN },
    head: { pitch: -5 },
    legs: { foot: [0.17, 0, 0.36], forward: [0.2, 0, 1] },
    arms: { hand: turned(G, PIVOT, X, turn(k)), axis: turnedDir(back, X, turn(k)), palm: [-0.35, -1, 0], elbow: [0.18, -0.15, -1], r: 0.02 },
  }),
  expect: [
    { joint: 'elbow', start: [85, 115], end: [5, 30] },
    { joint: 'shoulder', start: [40, 75], end: [0, 30] },
    { joint: 'trunk', start: [0, 20], end: [0, 20] },
  ],
  Machine,
})]
