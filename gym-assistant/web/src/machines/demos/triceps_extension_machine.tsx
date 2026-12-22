import { add, addScaled } from '../../three/vec'
import { Beam, Both, Cushion, Handle, Pivot, Swing, Tube } from '../kit'
import { defineDemo, type V3 } from '../demo'
import { ArmPad, at, CamDrive, elbowRep, ElbowBearings, elev, leftShoulder, LongBase, SeatOnPost } from '../shared/arms'
import { backPad } from '../shared/body'

// Seated against the back pad, upper arms on the pad in front. The handles start by the
// shoulders and are pushed away and down until the arms are straight; the elbows stay put.
const HIPS: V3 = [0, 0.55, -0.12]
const LEAN = -3
const SLOPE = -24
const S = leftShoulder(HIPS, LEAN)
const REP = elbowRep({ shoulder: S, slope: SLOPE, start: 121, end: 8, hold: 'neutral' })
const E = REP.elbow
const G = REP.grip
const side = elev(REP.fore + 90)
const BAR = addScaled(G, side, -0.085) // the crossbar the grips stand on
const POST: V3 = [0, E[1] - 0.12, E[2] - 0.03]
const XP = 0.37
const BACK = backPad(HIPS, LEAN, 0.3)

function Machine() {
  const arm = XP + 0.045
  return (
    <>
      <LongBase back={-0.42} front={0.6} halfBack={0.3} />
      <SeatOnPost hips={HIPS} z={-0.08} size={[0.38, 0.4]} forward={0.06} />
      <Cushion {...BACK} size={[0.34, 0.56]} />
      <Beam from={[0, 0.05, -0.38]} to={[0, BACK.at[1] + 0.12, -0.36]} w={0.08} d={0.07} />
      <Beam from={add(BACK.at, [0, 0.08, -0.07])} to={[0, BACK.at[1] + 0.08, -0.34]} w={0.06} d={0.05} face={[0, 1, 0]} />
      <Beam from={[0, 0.05, 0.42]} to={POST} w={0.08} d={0.08} />
      <ArmPad shoulder={S} elevation={SLOPE} from={0.165} to={0.335} />
      <ElbowBearings elbow={E} x={XP} post={POST} />
      <Swing pivot={E} angle={REP.turn}>
        <Both>{(s) => <group key={s}>
          <Pivot at={at(s * arm, E)} r={0.05} width={0.03} />
          <Beam from={at(s * arm, E)} to={at(s * arm, BAR)} w={0.03} d={0.05} face={side} finish="accent" />
          <Handle from={at(s * G[0], addScaled(G, side, -0.065))} to={at(s * G[0], addScaled(G, side, 0.065))} r={0.018} />
        </group>}</Both>
        <Tube from={at(-arm - 0.012, BAR)} to={at(arm + 0.012, BAR)} r={0.02} finish="accent" solid="ignore" />
      </Swing>
      <CamDrive at={at(-(XP + 0.085), E)} stack={[-0.7, 0.02]} lift={(k) => 0.28 * k} />
    </>
  )
}

export const demos = [defineDemo({
  id: 'triceps_extension',
  name: { en: 'Machine triceps extension', de: 'Trizepsstrecken an der Maschine', fr: 'Extension des triceps à la machine', ar: 'تمديد الترايسبس على الجهاز' },
  phases: ['extend', 'return'],
  tempo: { out: 1.2, hold: 0.45, back: 2 },
  view: 68,
  elevation: 14,
  bounds: [[-0.88, 0, -0.5], [0.5, 1.6, 0.75]],
  muscles: { triceps: 1, forearms: 0.25 },
  pose: (k) => ({
    hips: HIPS,
    pelvis: { pitch: LEAN },
    head: { pitch: 4 },
    legs: { foot: [0.2, 0, 0.34], forward: [0.2, 0, 1] },
    arms: { ...REP.arms(k), r: 0.018 },
  }),
  expect: [
    { joint: 'elbow', start: [105, 135], end: [0, 20] },
    { joint: 'shoulder', start: [50, 80], end: [50, 80] },
    { joint: 'trunk', start: [-15, 5], end: [-15, 5] },
  ],
  Machine,
})]
