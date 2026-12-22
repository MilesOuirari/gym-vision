import { add, addScaled } from '../../three/vec'
import { Beam, Both, Cable, Cushion, FloorBar, Handle, Pivot, Pulley, stackTop, Swing, Tube, WeightStack } from '../kit'
import { defineDemo, type V3 } from '../demo'
import { at, elbowRep, elev, leftShoulder, SeatOnPost } from '../shared/arms'
import { backPad } from '../shared/body'

// Seated against a low back pad, upper arms beside the head and pointing up and a little
// forward. The bar starts behind the head; straightening the elbows takes it up and forward.
const HIPS: V3 = [0, 0.55, 0.02]
const LEAN = -6
const S = leftShoulder(HIPS, LEAN)
const REP = elbowRep({ shoulder: S, slope: 68, start: 124, end: 11, hold: 'over', handleX: 0.185 })
const E = REP.elbow
const G = REP.grip
const XP = 0.36 // columns and bearings
const COL = -0.36 // their distance behind
const CAM = 0.085
const STACK_Z = -0.62
const HEIGHT = E[1] + CAM + 0.06 // the cable runs level from the cam to the stack
const BACK = backPad(HIPS, LEAN, 0.235)

function Machine() {
  const camX = -(XP + 0.07)
  const top = stackTop(HEIGHT)
  return (
    <>
      <FloorBar from={[0, -0.62]} to={[0, 0.27]} />
      <FloorBar from={[-0.32, 0.26]} to={[0.32, 0.26]} />
      <FloorBar from={[-0.46, COL]} to={[0.46, COL]} />
      <SeatOnPost hips={HIPS} z={0.06} size={[0.4, 0.42]} forward={0.08} />
      <Cushion {...BACK} size={[0.36, 0.46]} />
      <Beam from={[0, 0.05, -0.2]} to={[0, BACK.at[1] + 0.1, -0.2]} w={0.08} d={0.06} />
      <Beam from={add(BACK.at, [0, 0.03, -0.075])} to={[0, BACK.at[1] + 0.03, -0.22]} w={0.06} d={0.05} face={[0, 1, 0]} />
      <Beam from={[-XP, 0.75, COL]} to={[XP, 0.75, COL]} w={0.05} d={0.05} />
      <Beam from={[0, 0.75, COL]} to={[0, 0.75, -0.2]} w={0.05} d={0.05} face={[0, 1, 0]} />
      <Both>{(s) => <group key={s}>
        <Beam from={[s * XP, 0.03, COL]} to={[s * XP, E[1] - 0.02, COL]} w={0.06} d={0.07} />
        <Beam from={[s * XP, E[1] - 0.05, COL]} to={at(s * XP, E)} w={0.045} d={0.06} face={[0, 1, 0]} />
        <Beam from={[s * XP, E[1] - 0.28, COL]} to={at(s * XP, add(E, [0, -0.04, -0.2]))} w={0.035} d={0.04} face={[0, 1, 0]} />
        <Pivot at={at(s * XP, E)} r={0.05} width={0.08} />
      </group>}</Both>
      <Swing pivot={E} angle={REP.turn}>
        <Both>{(s) => <group key={s}>
          <Tube from={at(s * (XP - 0.055), E)} to={at(s * (XP - 0.03), E)} r={0.045} finish="accent" name="hub" />
          <Beam from={at(s * (XP - 0.042), E)} to={at(s * (XP - 0.042), G)} w={0.025} d={0.045} face={elev(REP.fore + 90)} finish="accent" />
          <Handle from={at(s * (G[0] + 0.065), G)} to={at(s * (G[0] - 0.065), G)} r={0.018} />
        </group>}</Both>
        <Tube from={at(-XP + 0.03, G)} to={at(XP - 0.03, G)} r={0.014} finish="steel" solid="ignore" />
        <Tube from={at(camX - 0.012, E)} to={at(camX + 0.012, E)} r={CAM} finish="accent" segments={40} name="cam" />
        <Tube from={at(camX + 0.02, addScaled(E, REP.out, 0.045))} to={at(camX - 0.016, addScaled(E, REP.out, 0.045))} r={0.012} finish="steel" solid="ignore" />
      </Swing>
      <Tube from={at(camX, E)} to={at(-XP, E)} r={0.02} finish="steel" solid="ignore" />
      <Cable path={() => [[camX, E[1] + CAM, E[2]], [camX, E[1] + CAM, STACK_Z + 0.04]]} />
      <Pulley at={[camX + 0.04, E[1] + CAM, STACK_Z + 0.04]} axis={[0, 1, 0]} r={0.04} />
      <Beam from={[camX + 0.04, HEIGHT + 0.012, STACK_Z + 0.02]} to={[-0.14, HEIGHT + 0.012, STACK_Z]} w={0.05} d={0.03} face={[0, 1, 0]} />
      <Cable path={() => [[camX + 0.04, E[1] + CAM, STACK_Z], [0, E[1] + CAM, STACK_Z]]} />
      <WeightStack at={[0, STACK_Z]} height={HEIGHT} lift={(k) => 0.27 * k} />
      <Pulley at={[0, top - 0.01, STACK_Z]} axis={[0, 0, 1]} r={0.04} />
    </>
  )
}

export const demos = [defineDemo({
  id: 'overhead_triceps_extension',
  name: { en: 'Overhead triceps extension', de: 'Trizepsstrecken über Kopf', fr: 'Extension des triceps au-dessus de la tête', ar: 'تمديد الترايسبس فوق الرأس' },
  phases: ['extend', 'lower'],
  tempo: { out: 1.3, hold: 0.4, back: 2.1 },
  view: 72,
  elevation: 12,
  bounds: [[-0.5, 0, -0.75], [0.5, 1.75, 0.55]],
  muscles: { triceps: 1, forearms: 0.25 },
  pose: (k) => ({
    hips: HIPS,
    pelvis: { pitch: LEAN },
    head: { pitch: 6 },
    legs: { foot: [0.17, 0, 0.47], forward: [0.2, 0, 1] },
    arms: { ...REP.arms(k), r: 0.018 },
  }),
  expect: [
    { joint: 'elbow', start: [100, 130], end: [0, 25] },
    { joint: 'shoulder', start: [140, 175], end: [140, 175] },
    { joint: 'trunk', start: [-15, 5], end: [-15, 5] },
  ],
  Machine,
})]
