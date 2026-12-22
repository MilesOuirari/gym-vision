import { defineDemo, lerpN, type V3 } from '../demo'
import { Cushion, Beam, FloorBar } from '../kit'
import { backPad, seatPad } from '../shared/body'
import { BACK_SQUAT, behindBar, HIGH_BAR, onChest, SmithMachine, squat } from '../shared/racks'

// The rails are upright, so the bar can only go straight up and down: the feet stand so that
// this line runs over the middle of the foot.
const lift = squat({ carry: HIGH_BAR, lean: [5, 34], arms: behindBar })
const RAIL = 0.02 // the bar's fixed line in z

// Seated press: the bench is placed so that the line passes just in front of the face.
const PITCH = -10
const HIPS: V3 = [0, 0.545, -0.075]
const low = onChest(HIPS, PITCH, [0, 0.075, 0])
const top = onChest(HIPS, PITCH, [0, 0, 0])
const press = (k: number): V3 => [0, lerpN(low[1], top[1] + 0.578, k), RAIL + 0.04]

function PressSeat() {
  return (
    <>
      <Cushion {...backPad(HIPS, PITCH, 0.35)} size={[0.28, 0.7]} name="backrest" />
      <Cushion {...seatPad(HIPS, 0.1)} size={[0.3, 0.34]} name="seat" />
      <Beam from={[0, 0.05, 0.02]} to={[0, 0.38, 0.02]} w={0.07} d={0.07} />
      <Beam from={[0, 0.365, 0.14]} to={[0, 0.365, -0.26]} w={0.07} d={0.05} face={[0, 1, 0]} />
      <Beam from={[0, 0.36, -0.24]} to={[0, 1.05, -0.36]} w={0.06} d={0.05} />
      <Beam from={[0, 0.05, -0.48]} to={[0, 0.62, -0.28]} w={0.05} d={0.05} finish="steel" />
      <FloorBar from={[0, -0.5]} to={[0, 0.16]} w={0.07} />
      <FloorBar from={[-0.24, -0.48]} to={[0.24, -0.48]} w={0.06} />
      <FloorBar from={[-0.24, 0.14]} to={[0.24, 0.14]} w={0.06} />
    </>
  )
}

export const demos = [defineDemo({
  ...BACK_SQUAT,
  id: 'smith_squat',
  name: { en: 'Smith machine squat', de: 'Kniebeuge an der Multipresse', fr: 'Squat à la Smith machine', ar: 'القرفصاء على جهاز سميث' },
  view: 62,
  bounds: [[-1.12, 0, -0.75], [1.12, 2.2, 0.75]],
  pose: lift.pose,
  Machine: () => <SmithMachine z={RAIL} bar={lift.bar} stop={lift.bar(1)[1] - 0.05} />,
}), defineDemo({
  id: 'smith_shoulder_press',
  name: { en: 'Smith machine shoulder press', de: 'Schulterdrücken an der Multipresse', fr: 'Développé épaules à la Smith machine', ar: 'ضغط الكتف على جهاز سميث' },
  phases: ['press', 'lower'],
  tempo: { out: 1.4, hold: 0.3, back: 1.9, rest: 0.35 },
  view: 40,
  bounds: [[-1.12, 0, -0.75], [1.12, 2.2, 0.8]],
  muscles: { front_delts: 1, side_delts: 0.8, triceps: 0.7 },
  pose: (k) => {
    const b = press(k)
    return {
      hips: HIPS, pelvis: { pitch: PITCH }, head: { pitch: lerpN(-4, 6, k) },
      legs: { foot: [0.2, 0, 0.37], forward: [0.2, 0, 1] },
      arms: { hand: [0.38, b[1], b[2]], axis: [1, 0, 0], palm: [0, 0.6, 0.8], elbow: [lerpN(0.5, 0.9, k), -1, lerpN(0.55, 0.1, k)] },
    }
  },
  expect: [
    { joint: 'elbow', start: [110, 150], end: [5, 35] },
    { joint: 'shoulder', start: [15, 55], end: [140, 180] },
    { joint: 'trunk', start: [-15, 0], end: [-15, 0] },
    { joint: 'knee', start: [70, 110], end: [70, 110] },
  ],
  Machine: () => <><SmithMachine z={RAIL + 0.04} bar={press} stop={press(0)[1] - 0.05} /><PressSeat /></>,
})]
