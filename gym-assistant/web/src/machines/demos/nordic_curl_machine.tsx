import { Beam, Bent, Block, Both, Cushion, FloorBar, Handle, Pivot, Plates, Swing, Tube } from '../kit'
import { addScaled } from '../../three/vec'
import { BODY, CONTACT, defineDemo, type DemoPose, lerpN, type V3 } from '../demo'
import { trunkOf } from '../shared/body'
import { chestOf, frame, RollerPair } from '../shared/core'

// Kneeling, the ankles held down. The whole body from the knees up is one line that tips forward
// about the knee joints; the chest pad's arm turns on the same axis, and its plates help it back.
const KNEE: V3 = [0, 0.5, -0.02]
const lean = (k: number): number => lerpN(2, 68, k) // of the thighs
const HIP = 4 // the hips stay open
const hipsAt = (k: number): V3 => addScaled(KNEE, trunkOf(lean(k)).up, BODY.thigh)
const chest = (k: number) => chestOf(hipsAt(k), lean(k) + HIP, 0)
const c0 = chest(0)
const turn = (k: number): number => lean(k) - lean(0)
const shin = frame(KNEE, 90) // u forward, f down; the ankles are at u −shin
const PAD_Y = KNEE[1] - 0.056
const ROLL = shin.at(0, -BODY.shin + 0.075, -(CONTACT.shinBack + 0.034))
const X = -0.33
const PAD_AT = c0.at(0, 0.245, 0.155)
const COUNTER = frame(KNEE, -112).at(X, 0.5, 0)
const pose = (k: number): DemoPose => {
  const c = chest(k)
  return {
    hips: hipsAt(k),
    pelvis: { pitch: lean(k) + HIP },
    head: { pitch: lerpN(0, -12, k) },
    legs: { flex: HIP, bend: 90 - lean(k), abduct: 0, ankle: 32 },
    arms: { hand: c.at(0.235, 0.1, 0.24), axis: c.dir(0, 1, 0.1), palm: c.dir(-0.75, 0, -0.6), elbow: c.dir(0.5, -0.9, -0.6), r: 0.017 },
  }
}

function Machine() {
  return (
    <>
      <Both>{(s) => <Cushion key={s} at={[s * 0.115, PAD_Y, KNEE[2] - 0.08]} normal={[0, 1, 0]} long={[0, 0, 1]} size={[0.2, 0.3]} thick={0.075} name="knee pad" />}</Both>
      <Beam from={[0, PAD_Y - 0.115, 0.1]} to={[0, PAD_Y - 0.115, ROLL[2] - 0.04]} w={0.1} d={0.07} face={[0, 1, 0]} />
      <Beam from={[-0.17, PAD_Y - 0.1, KNEE[2] - 0.08]} to={[0.17, PAD_Y - 0.1, KNEE[2] - 0.08]} w={0.12} d={0.03} face={[0, 1, 0]} />
      <Beam from={[0, 0.05, 0.05]} to={[0, PAD_Y - 0.12, 0.05]} w={0.08} d={0.08} />
      <Beam from={[0, 0.05, ROLL[2] + 0.02]} to={[0, PAD_Y - 0.12, ROLL[2] + 0.02]} w={0.08} d={0.08} />
      {/* ankle hold-down between the feet, on its slide */}
      <Beam from={[0, PAD_Y - 0.115, ROLL[2] + 0.07]} to={[0, PAD_Y - 0.115, ROLL[2] - 0.08]} w={0.116} d={0.086} face={[0, 1, 0]} finish="accent" />
      <Beam from={[0, PAD_Y - 0.1, ROLL[2]]} to={ROLL} w={0.04} d={0.05} finish="accent" />
      <Tube from={[0.055, PAD_Y - 0.115, ROLL[2] + 0.04]} to={[0.1, PAD_Y - 0.115, ROLL[2] + 0.04]} r={0.016} finish="red" solid="ignore" />
      <RollerPair at={ROLL} r={0.052} />
      <FloorBar from={[0, ROLL[2] - 0.16]} to={[0, 0.62]} w={0.09} />
      <FloorBar from={[-0.44, 0.6]} to={[0.36, 0.6]} />
      <FloorBar from={[-0.44, ROLL[2] - 0.14]} to={[0.36, ROLL[2] - 0.14]} />
      {/* the post beside the knees that carries the arm */}
      <Beam from={[X - 0.055, 0.03, KNEE[2]]} to={[X - 0.055, KNEE[1] + 0.02, KNEE[2]]} w={0.06} d={0.09} />
      <Beam from={[0, 0.05, KNEE[2]]} to={[X - 0.055, 0.05, KNEE[2]]} w={0.08} d={0.06} face={[0, 1, 0]} />
      <Beam from={[X - 0.055, 0.04, -0.25]} to={[X - 0.055, 0.04, 0.3]} w={0.06} d={0.05} face={[0, 1, 0]} />
      <Pivot at={[X - 0.03, KNEE[1], KNEE[2]]} r={0.055} width={0.14} />
      <Swing pivot={KNEE} angle={turn}>
        <Bent points={[[X + 0.02, KNEE[1], KNEE[2]], c0.at(X + 0.02, -0.3, 0.02), c0.at(X + 0.02, -0.02, 0.09), c0.at(X + 0.02, 0.14, 0.22), c0.at(X + 0.08, 0.245, 0.27), c0.at(-0.12, 0.245, 0.27), c0.at(0.02, 0.245, 0.27)]} r={0.026} finish="accent" tension={0.35} />
        <Block at={c0.at(0, 0.245, 0.255)} size={[0.12, 0.09, 0.05]} rot={[c0.pitch, 0, 0]} finish="dark" />
        <Cushion at={PAD_AT} normal={c0.back} long={c0.up} size={[0.3, 0.2]} thick={0.075} name="chest pad" />
        <Both>{(s) => <group key={s}>
          <Bent points={[c0.at(0, 0.245, 0.27), c0.at(s * 0.18, 0.24, 0.275), c0.at(s * 0.235, 0.205, 0.262), c0.at(s * 0.235, 0.15, 0.248)]} r={0.015} finish="accent" tension={0.3} />
          <Handle from={c0.at(s * 0.235, 0.17, 0.248)} to={c0.at(s * 0.235, 0.03, 0.234)} r={0.017} />
        </group>}</Both>
        {/* the counterbalance: its plates sink as the body comes back up */}
        <Beam from={[X + 0.02, KNEE[1], KNEE[2]]} to={[X + 0.02, COUNTER[1], COUNTER[2]]} w={0.04} d={0.065} finish="accent" />
        <Plates at={[X - 0.02, COUNTER[1], COUNTER[2] + 0.02]} dir={[-1, 0, 0]} count={2} r={0.16} />
        <Tube from={[X + 0.02, COUNTER[1], COUNTER[2] + 0.02]} to={[X - 0.02, COUNTER[1], COUNTER[2] + 0.02]} r={0.022} finish="steel" />
      </Swing>
    </>
  )
}

export const demos = [defineDemo({
  id: 'assisted_nordic_curl',
  name: { en: 'Assisted Nordic curl', de: 'Nordic Curl mit Unterstützung', fr: 'Nordic curl assisté', ar: 'تمرين نورديك للخلفية بمساعدة' },
  phases: ['lower', 'pull'],
  tempo: { out: 2.8, hold: 0.25, back: 1.8, rest: 0.5 },
  view: 68,
  bounds: [[-0.55, 0, -0.75], [0.42, 1.85, 1.25]],
  muscles: { hamstrings: 1, glutes: 0.45, calves: 0.35, lower_back: 0.3 },
  pose,
  expect: [
    { joint: 'knee', start: [80, 95], end: [15, 40] },
    { joint: 'hip', start: [-5, 12], end: [-5, 12] },
    { joint: 'trunk', start: [0, 12], end: [58, 85] },
    { joint: 'spine', start: [-5, 6], end: [-5, 6] },
  ],
  Machine,
})]
