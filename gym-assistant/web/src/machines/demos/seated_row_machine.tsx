import { Beam, Bent, Both, Cable, FloorBar, Handle, Pivot, Pulley, stackTop, Swing, Tube, WeightStack } from '../kit'
import { defineDemo, lerpN, turned, turnedDir, type V3 } from '../demo'
import { feetOn } from '../shared/body'
import { ChestPadOnArm, SeatOnPost } from '../shared/back'

// Facing the machine with the chest on an upright pad. The two handle arms hang from a pivot
// above the head and swing back past the pad; the elbows lead, close to the ribs.
const HIPS: V3 = [0, 0.53, 0]
const LEAN = 2
const P: V3 = [0.41, 1.72, 0.4]
const GRIP: V3 = [0.3, 0.825, 0.662]
const TURN = 27.5
const angle = (k: number): number => TURN * k
const hand = (k: number): V3 => turned(GRIP, P, [1, 0, 0], angle(k))
const AXIS: V3 = [0, 1, -0.05]
const TOWER = 1.0
const TALL = 1.78

function Machine() {
  return (
    <>
      <SeatOnPost top={HIPS[1] - 0.072} z={0.02} size={[0.38, 0.4]} />
      <FloorBar from={[0, -0.32]} to={[0, TOWER]} w={0.08} />
      <FloorBar from={[-0.32, -0.32]} to={[0.32, -0.32]} />
      <FloorBar from={[-0.4, TOWER]} to={[0.4, TOWER]} />
      <Beam from={[0, 0.05, 0.8]} to={[0, TALL, 0.8]} w={0.08} d={0.08} />
      <ChestPadOnArm hips={HIPS} pitch={LEAN} along={0.35} post={0.8} />
      <Beam from={[0, TALL + 0.02, TOWER + 0.05]} to={[0, TALL + 0.02, P[2] - 0.05]} w={0.08} d={0.07} face={[0, 1, 0]} />
      <Both>{(s) => <Beam key={s} from={[s * 0.03, P[1], P[2]]} to={[s * 0.36, P[1], P[2]]} w={0.07} d={0.07} />}</Both>
      <Tube from={[-0.45, P[1], P[2]]} to={[0.45, P[1], P[2]]} r={0.022} finish="steel" />
      <Both>{(s) => {
        const x = s * P[0]
        const g = (d: number): V3 => [s * GRIP[0], GRIP[1] + AXIS[1] * d, GRIP[2] + AXIS[2] * d]
        return (
          <Swing key={s} pivot={[x, P[1], P[2]]} angle={angle}>
            <Pivot at={[x, P[1], P[2]]} r={0.055} width={0.09} />
            <Bent points={[[x, P[1], P[2]], [x, 1.35, 0.52], [x, GRIP[1] + 0.2, GRIP[2] + 0.02], [x, GRIP[1], GRIP[2] + 0.01], [x, GRIP[1] - 0.085, GRIP[2] + 0.005], [s * (GRIP[0] + 0.03), GRIP[1] - 0.12, GRIP[2] + 0.005], g(-0.105)]} r={0.026} finish="accent" tension={0.35} />
            <Tube from={g(0.095)} to={[x, GRIP[1] + 0.095, GRIP[2] + 0.012]} r={0.014} finish="steel" />
            <Handle from={g(-0.1)} to={g(0.105)} />
          </Swing>
        )
      }}</Both>
      <WeightStack at={[0, TOWER]} yaw={180} height={TALL} plates={15} chosen={6} lift={(k) => 0.34 * k} />
      <Pulley at={[0, stackTop(TALL) + 0.03, TOWER - 0.06]} r={0.045} />
      <Pulley at={[0, P[1], P[2]]} r={0.055} />
      <Cable path={() => [[0, stackTop(TALL) + 0.075, TOWER - 0.06], [0, P[1] + 0.055, P[2]]]} />
    </>
  )
}

export const demos = [defineDemo({
  id: 'seated_row_machine',
  name: { en: 'Seated row', de: 'Rudern an der Maschine', fr: 'Rowing assis à la machine', ar: 'تجديف على الجهاز جالسًا' },
  phases: ['row', 'return'],
  tempo: { out: 1.2, hold: 0.5, back: 1.9 },
  view: 116,
  bounds: [[-0.55, 0, -0.42], [0.55, 1.85, 1.12]],
  muscles: { mid_back: 1, lats: 1, rear_delts: 0.5, biceps: 0.5, forearms: 0.3 },
  pose: (k) => ({
    hips: HIPS,
    pelvis: { pitch: LEAN },
    girdle: { up: lerpN(0, -0.01, k), back: lerpN(-0.025, 0.03, k) },
    head: { pitch: 0 },
    legs: feetOn(0.17, 0.42, 10),
    arms: { hand: hand(k), axis: turnedDir(AXIS, [1, 0, 0], angle(k)), palm: [-1, 0, 0], elbow: [0.35, -0.75, -1] },
  }),
  expect: [
    { joint: 'elbow', start: [5, 35], end: [100, 140] },
    { joint: 'shoulder', start: [55, 90], end: [15, 50] },
    { joint: 'blades_back', start: [-5, -1], end: [1, 5] },
    { joint: 'trunk', start: [-5, 15], end: [-5, 15] },
  ],
  Machine,
})]
