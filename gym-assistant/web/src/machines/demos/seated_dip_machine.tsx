import { add, addScaled } from '../../three/vec'
import { Beam, Both, Cable, Cushion, FloorBar, Handle, Pivot, Pulley, stackTop, Swing, Tube, WeightStack } from '../kit'
import { defineDemo, turned, turnedDir, type V3 } from '../demo'
import { at, leftShoulder, SeatOnPost } from '../shared/arms'
import { backPad } from '../shared/body'

// Seated against a back pad that is tilted slightly forward. The handles beside the hips sit
// on two long levers that turn far behind the body, so they go almost straight down.
const HIPS: V3 = [0, 0.62, 0.02]
const LEAN = 7
const S = leftShoulder(HIPS, LEAN)
const PIVOT: V3 = [0, 0.6, -0.5]
const G: V3 = [0.305, S[1] - 0.375, HIPS[2] + 0.02]
const TURN = 25
const X: V3 = [1, 0, 0]
const turn = (k: number): number => TURN * k
const lever: V3 = (() => { const d = add(at(0, G), at(0, [0, -PIVOT[1], -PIVOT[2]])); const l = Math.hypot(...d); return [0, d[1] / l, d[2] / l] })()
const BACK = backPad(HIPS, LEAN, 0.3)
const TAIL = addScaled(PIVOT, lever, -0.2)
const STACK: readonly [number, number] = [0, -0.95]
const HEIGHT = 1.6

function Machine() {
  return (
    <>
      <FloorBar from={[0, -0.95]} to={[0, 0.27]} />
      <FloorBar from={[-0.34, 0.26]} to={[0.34, 0.26]} />
      <FloorBar from={[-0.42, PIVOT[2]]} to={[0.42, PIVOT[2]]} />
      <SeatOnPost hips={HIPS} z={0.08} size={[0.38, 0.4]} forward={0.08} />
      <Cushion {...BACK} size={[0.3, 0.56]} />
      <Beam from={[0, 0.05, -0.24]} to={add(BACK.at, [0, 0.12, -0.1])} w={0.08} d={0.06} />
      <Beam from={[0, PIVOT[1], PIVOT[2]]} to={[0, PIVOT[1], -0.2]} w={0.06} d={0.05} face={[0, 1, 0]} />
      <Beam from={[0, 0.05, PIVOT[2]]} to={PIVOT} w={0.08} d={0.08} />
      <Tube from={at(-0.35, PIVOT)} to={at(0.35, PIVOT)} r={0.026} finish="steel" />
      <Both>{(s) => <group key={s}>
        <Beam from={[s * 0.24, 0.05, PIVOT[2]]} to={at(s * 0.24, PIVOT)} w={0.05} d={0.07} />
        <Pivot at={at(s * 0.24, PIVOT)} r={0.05} width={0.07} />
      </group>}</Both>
      <Swing pivot={PIVOT} angle={turn}>
        <Both>{(s) => <group key={s}>
          <Tube from={at(s * 0.28, PIVOT)} to={at(s * 0.335, PIVOT)} r={0.045} finish="accent" name="hub" />
          <Beam from={at(s * G[0], TAIL)} to={at(s * G[0], addScaled(G, lever, -0.085))} w={0.045} d={0.06} face={[0, 1, 0]} finish="accent" />
          <Handle from={at(s * G[0], addScaled(G, lever, -0.09))} to={at(s * G[0], addScaled(G, lever, 0.08))} r={0.019} />
          <Tube from={at(s * G[0], addScaled(G, lever, 0.08))} to={at(s * G[0], addScaled(G, lever, 0.088))} r={0.028} finish="dark" solid="ignore" />
        </group>}</Both>
        <Beam from={at(-G[0] - 0.02, TAIL)} to={at(G[0] + 0.02, TAIL)} w={0.05} d={0.05} finish="accent" />
      </Swing>
      {/* the back end of the levers rises and draws the cable from the floor pulley */}
      <Cable path={(k) => [turned(TAIL, PIVOT, X, turn(k)), [0, 0.13, TAIL[2]]]} />
      <Pulley at={[0, 0.12, TAIL[2] - 0.03]} r={0.04} />
      <Cable path={() => [[0, 0.085, TAIL[2] - 0.03], [0, 0.085, STACK[1] + 0.13]]} />
      <Pulley at={[0, 0.12, STACK[1] + 0.13]} r={0.035} />
      <Cable path={() => [[0, 0.12, STACK[1] + 0.095], [0, stackTop(HEIGHT) + 0.02, STACK[1] + 0.095]]} />
      <Pulley at={[0, stackTop(HEIGHT) + 0.01, STACK[1] + 0.05]} r={0.045} />
      <WeightStack at={STACK} yaw={180} height={HEIGHT} lift={(k) => 0.085 * k * 2} chosen={7} />
    </>
  )
}

export const demos = [defineDemo({
  id: 'seated_dip',
  name: { en: 'Seated dip', de: 'Dips im Sitzen', fr: 'Dips assis à la machine', ar: 'الغطس جالسًا على الجهاز' },
  phases: ['press', 'return'],
  tempo: { out: 1.2, hold: 0.4, back: 2 },
  view: 66,
  elevation: 12,
  bounds: [[-0.46, 0, -1.08], [0.46, 1.65, 0.6]],
  muscles: { triceps: 1, chest: 0.5, front_delts: 0.4 },
  pose: (k) => ({
    hips: HIPS,
    pelvis: { pitch: LEAN },
    head: { pitch: -5 },
    legs: { foot: [0.17, 0, 0.47], forward: [0.2, 0, 1] },
    arms: { hand: turned(G, PIVOT, X, turn(k)), axis: turnedDir(lever, X, turn(k)), palm: [-0.35, -1, 0], elbow: [0.18, -0.15, -1], r: 0.019 },
  }),
  expect: [
    { joint: 'elbow', start: [85, 115], end: [5, 30] },
    { joint: 'shoulder', start: [40, 75], end: [0, 30] },
    { joint: 'trunk', start: [0, 20], end: [0, 20] },
  ],
  Machine,
})]
