import { addScaled } from '../../three/vec'
import { Beam, Both, FloorBar, Handle, Pivot, Plates, Swing, Tube } from '../kit'
import { defineDemo, type V3 } from '../demo'
import { ArmPad, at, elbowRep, elev, leftShoulder, LongBase, SeatOnPost } from '../shared/arms'

// Seated at a 45° preacher pad. One lever at the figure's right turns in line with the elbows;
// it carries the crossbar with two rotating handles and, on a second arm, the plates.
const HIPS: V3 = [0, 0.54, -0.1]
const LEAN = 11
const S = leftShoulder(HIPS, LEAN)
const REP = elbowRep({ shoulder: S, slope: -46, start: 15, end: 122, hold: 'under' })
const E = REP.elbow
const G = REP.grip
const POST: V3 = [0, E[1] - 0.13, E[2] - 0.05]
const XL = -0.4 // the lever
const HORN = addScaled(E, elev(REP.fore - 38), 0.36)

function Machine() {
  const l = at(XL, E)
  const far = addScaled(G, elev(REP.fore), 0.03)
  return (
    <>
      <LongBase back={-0.32} front={0.6} halfFront={0.42} />
      <FloorBar from={[XL + 0.06, 0.6]} to={[XL + 0.06, 0.02]} w={0.06} />
      <SeatOnPost hips={HIPS} z={-0.08} />
      <Beam from={[0, 0.05, 0.42]} to={POST} w={0.08} d={0.08} />
      <ArmPad shoulder={S} elevation={-46} from={0.14} width={0.56} />
      <Beam from={[0, POST[1] + 0.01, POST[2]]} to={[XL + 0.06, POST[1] + 0.01, POST[2]]} w={0.06} d={0.06} face={[0, 1, 0]} />
      <Beam from={[XL + 0.06, 0.05, E[2] - 0.05]} to={[XL + 0.06, E[1], E[2]]} w={0.05} d={0.07} />
      <Pivot at={l} r={0.055} width={0.1} />
      <Swing pivot={E} angle={REP.turn}>
        <Tube from={at(XL - 0.05, E)} to={at(XL - 0.02, E)} r={0.075} finish="accent" name="hub" />
        <Beam from={at(XL - 0.035, E)} to={at(XL - 0.035, far)} w={0.045} d={0.065} face={REP.out} finish="accent" />
        <Beam from={at(XL - 0.035, E)} to={at(XL - 0.035, HORN)} w={0.045} d={0.065} face={REP.out} finish="accent" />
        <Beam from={at(XL - 0.035, addScaled(E, elev(REP.fore), 0.2))} to={at(XL - 0.035, addScaled(E, elev(REP.fore - 38), 0.24))} w={0.03} d={0.03} finish="accent" />
        <Plates at={at(XL - 0.075, HORN)} dir={[-1, 0, 0]} count={2} r={0.165} />
        <Tube from={at(XL - 0.05, G)} to={at(0.31, G)} r={0.014} finish="steel" solid="ignore" />
        <Both>{(s) => <Handle key={s} from={at(s * (G[0] + 0.07), G)} to={at(s * (G[0] - 0.07), G)} r={0.02} />}</Both>
      </Swing>
    </>
  )
}

export const demos = [defineDemo({
  id: 'preacher_curl',
  name: { en: 'Preacher curl on the machine', de: 'Scottcurl an der Maschine', fr: 'Curl au pupitre à la machine', ar: 'ثني الذراعين على مسند الجهاز' },
  phases: ['curl', 'lower'],
  tempo: { out: 1.4, hold: 0.4, back: 2.3 },
  view: 55,
  elevation: 15,
  bounds: [[-0.72, 0, -0.45], [0.45, 1.45, 0.78]],
  muscles: { biceps: 1, forearms: 0.4 },
  pose: (k) => ({
    hips: HIPS,
    pelvis: { pitch: LEAN },
    head: { pitch: -5 },
    legs: { foot: [0.2, 0, 0.32], forward: [0.2, 0, 1] },
    arms: { ...REP.arms(k), r: 0.02 },
  }),
  expect: [
    { joint: 'elbow', start: [8, 30], end: [105, 135] },
    { joint: 'shoulder', start: [40, 70], end: [40, 70] },
    { joint: 'trunk', start: [0, 25], end: [0, 25] },
  ],
  Machine,
})]
