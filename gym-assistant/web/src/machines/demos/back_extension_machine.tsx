import { Beam, Bent, Block, Both, FootPlate, Pivot, Roller, Swing, Tube } from '../kit'
import { CONTACT, defineDemo, lerpN, type V3 } from '../demo'
import { chestOf, followSurface, frame, LeverStack, SeatBase, SHOULDER_F } from '../shared/core'

// The hips are braced in the seat and level with the lever's axle, the feet on the plate with
// soft knees. The upper back pushes the roller backwards until trunk and thighs are open.
const HIPS: V3 = [0, 0.62, 0]
const pelvis = (k: number): number => lerpN(20, -17, k)
const spine = (k: number): number => lerpN(13, -3, k)
const chest = (k: number) => chestOf(HIPS, pelvis(k), spine(k))
const R = 0.065
const SKIN = SHOULDER_F - CONTACT.shoulderToBack - R + 0.012 // the roller's axis, behind the shoulder blades
const ROLL = chest(0).at(0, 0.235, SKIN)
const turn = followSurface(HIPS, ROLL, (k) => ({ p: chest(k).at(0, 0.235, SKIN), n: chest(k).back }))
const TILT = 32 // the footplate leans away from the feet
const plate = frame([0, 0.31, 0.825], TILT)
const X = -0.35

function Machine() {
  const lever = frame(HIPS, 0)
  const reachY = ROLL[1] - HIPS[1]
  const reachZ = ROLL[2] - HIPS[2]
  return (
    <>
      <SeatBase hips={HIPS} rear={-0.42} front={0.88} grip={[0.27, HIPS[1] + 0.03, 0.12]} />
      {/* the pad that keeps the pelvis from sliding back */}
      <Beam from={[0, 0.47, -0.08]} to={[0, 0.6, -0.25]} w={0.07} d={0.05} />
      <Roller from={[-0.17, HIPS[1] + 0.02, -0.155]} to={[0.17, HIPS[1] + 0.02, -0.155]} r={0.05} name="hip roller" />
      <Both>{(s) => <Beam key={s} from={[s * 0.05, 0.59, -0.245]} to={[s * 0.19, HIPS[1] + 0.02, -0.165]} w={0.03} d={0.03} />}</Both>
      <FootPlate at={plate.o} normal={plate.back} long={plate.up} size={[0.46, 0.34]} />
      <Beam from={[0, 0.05, 0.86]} to={plate.at(0, -0.02, 0.05)} w={0.08} d={0.07} />
      <Beam from={plate.at(0, -0.14, 0.045)} to={plate.at(0, 0.14, 0.045)} w={0.1} d={0.04} face={plate.front} />
      <LeverStack pivot={HIPS} x={X} stack={[-0.68, -0.14]} angle={(k) => turn(k)} joinZ={-0.1} />
      <Swing pivot={HIPS} angle={turn}>
        <Pivot at={[X + 0.045, HIPS[1], HIPS[2]]} r={0.06} width={0.05} />
        <Bent points={[lever.at(X + 0.05, 0, 0), lever.at(X + 0.05, reachY * 0.5, reachZ * 0.5 - 0.09), lever.at(X + 0.05, reachY - 0.03, reachZ - 0.06), lever.at(X + 0.1, reachY, reachZ), lever.at(-0.2, reachY, reachZ)]} r={0.026} finish="accent" tension={0.35} />
        <Roller from={[-0.235, ROLL[1], ROLL[2]]} to={[0.235, ROLL[1], ROLL[2]]} r={R} name="back roller" />
      </Swing>
      {/* start-position selector on the lever's axle */}
      <Tube from={[X + 0.0, HIPS[1], HIPS[2]]} to={[X + 0.028, HIPS[1], HIPS[2]]} r={0.1} finish="dark" solid="ignore" segments={36} />
      <Block at={[X + 0.03, HIPS[1] + 0.075, HIPS[2] + 0.02]} size={[0.02, 0.025, 0.025]} finish="red" solid="ignore" />
    </>
  )
}

export const demos = [defineDemo({
  id: 'seated_back_extension',
  name: { en: 'Seated back extension', de: 'Rückenstrecken im Sitzen', fr: 'Extension lombaire assise', ar: 'تمديد الظهر جالسًا' },
  phases: ['extend', 'return'],
  tempo: { out: 1.5, hold: 0.4, back: 2.1, rest: 0.35 },
  view: 116,
  bounds: [[-0.82, 0, -0.6], [0.4, 1.55, 1.05]],
  muscles: { lower_back: 1, glutes: 0.5, hamstrings: 0.3 },
  pose: (k) => ({
    hips: HIPS,
    pelvis: { pitch: pelvis(k) },
    spine: { pitch: spine(k) },
    head: { pitch: lerpN(-10, 6, k) },
    legs: { foot: plate.at(0.12, 0.0, 0), up: plate.back, forward: plate.dir(0.1, 1, 0), knee: [0.1, 1, 0.6] },
    arms: { hand: [0.27, HIPS[1] + 0.03, 0.12], axis: [0, 0, 1], palm: [-0.4, -1, 0], elbow: [0.35, -0.2, -1] },
  }),
  expect: [
    { joint: 'trunk', start: [15, 40], end: [-32, -8] },
    { joint: 'spine', start: [5, 22], end: [-12, 4] },
    { joint: 'hip', start: [85, 120], end: [50, 82] },
    { joint: 'knee', start: [15, 50], end: [15, 50] },
  ],
  Machine,
})]
