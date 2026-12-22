import { add } from '../../three/vec'
import { Beam, Block, Both, Cable, Cushion, FloorBar, FootPlate, Handle, Pulley, Shift, Tube, WeightStack } from '../kit'
import { BODY, CONTACT, defineDemo, type DemoPose, lerpN, type V3 } from '../demo'

// Kneeling on the padded platform, facing the tower. The platform rides up and down with the
// body on the middle rails while the stack, moving the other way, carries part of the weight.
const HIP_Z = -0.1
const THIGH = 5 // knees a little in front of the hips
const KNEE_DROP = BODY.thigh * Math.cos((THIGH * Math.PI) / 180) + CONTACT.kneeFront
const KNEE_Z = HIP_Z + BODY.thigh * Math.sin((THIGH * Math.PI) / 180)
const DIP: V3 = [0.31, 1.14, -0.06]
const CHIN: V3 = [0.4, 2.2, 0.02]
const TOWER = 0.56 // the two uprights
const RAIL = 0.42
const STACK_Z = 0.82
const HEIGHT = 2.3
const PAD_Z = KNEE_Z - 0.09

const kneeling = (hipY: number, pitch: number, head: number): DemoPose => ({
  hips: [0, hipY, HIP_Z],
  pelvis: { pitch },
  head: { pitch: head },
  legs: { flex: THIGH + pitch, abduct: 2, bend: 88 + THIGH, ankle: 32 },
})
// hip heights through the rep
const dipHip = (k: number): number => lerpN(1.31, 1.085, k)
const chinHip = (k: number): number => lerpN(1.142, 1.535, k)

function makeMachine(hipY: (k: number) => number) {
  const pad = hipY(0) - KNEE_DROP
  const high = Math.max(hipY(0), hipY(1))
  return function Machine() {
    const mid: V3 = [0, pad - 0.09, RAIL]
    return (
      <>
        <FloorBar from={[0, -0.1]} to={[0, STACK_Z]} w={0.08} />
        <FloorBar from={[-0.5, TOWER]} to={[0.5, TOWER]} />
        <FloorBar from={[-0.5, -0.1]} to={[0.5, -0.1]} />
        <Both>{(s) => <group key={s}>
          <FloorBar from={[s * 0.42, -0.1]} to={[s * 0.42, TOWER]} />
          <Beam from={[s * 0.42, 0.03, TOWER]} to={[s * 0.42, HEIGHT, TOWER]} w={0.07} d={0.08} />
          {/* overhead grips on arms from the tower */}
          <Beam from={[s * 0.42, HEIGHT - 0.02, TOWER + 0.03]} to={[s * 0.53, HEIGHT - 0.02, 0.05]} w={0.05} d={0.06} face={[0, 1, 0]} />
          <Tube from={[s * 0.53, HEIGHT - 0.02, 0.06]} to={[s * 0.5, CHIN[1] - 0.012, CHIN[2]]} r={0.017} />
          <Handle from={[s * 0.5, CHIN[1] - 0.014, CHIN[2]]} to={[s * 0.32, CHIN[1] + 0.012, CHIN[2]]} r={0.018} />
          {/* dip handles */}
          <Beam from={[s * 0.42, DIP[1] - 0.24, TOWER]} to={[s * 0.4, DIP[1] - 0.02, 0.24]} w={0.04} d={0.05} />
          <Beam from={[s * 0.42, DIP[1], TOWER]} to={[s * 0.4, DIP[1], 0.2]} w={0.05} d={0.05} face={[0, 1, 0]} />
          <Tube from={[s * 0.4, DIP[1], 0.21]} to={[s * DIP[0], DIP[1], 0.045]} r={0.019} />
          <Handle from={[s * DIP[0], DIP[1], 0.05]} to={[s * DIP[0], DIP[1], -0.155]} r={0.019} />
          {/* foot steps */}
          <Beam from={[s * 0.42, 0.05, 0.04]} to={[s * 0.42, 0.33, 0.04]} w={0.05} d={0.06} />
          <FootPlate at={[s * 0.4, 0.36, 0.04]} normal={[0, 1, 0]} long={[0, 0, 1]} size={[0.16, 0.24]} />
          {/* rails of the platform */}
          <Tube from={[s * 0.09, 0.06, RAIL]} to={[s * 0.09, HEIGHT, RAIL]} r={0.017} finish="steel" />
        </group>}</Both>
        <Beam from={[-0.455, HEIGHT, TOWER]} to={[0.455, HEIGHT, TOWER]} w={0.08} d={0.07} face={[0, 1, 0]} />
        <Beam from={[0, HEIGHT, RAIL - 0.03]} to={[0, HEIGHT, STACK_Z]} w={0.24} d={0.05} face={[0, 1, 0]} />
        <Beam from={[0, 0.06, RAIL]} to={[0, 0.06, TOWER]} w={0.24} d={0.06} face={[0, 1, 0]} />
        <Shift by={(k) => [0, hipY(k) - hipY(0), 0]}>
          <Block at={mid} size={[0.25, 0.2, 0.07]} finish="accent" name="carriage" />
          <Beam from={add(mid, [0, -0.02, -0.02])} to={[0, pad - 0.11, PAD_Z - 0.1]} w={0.09} d={0.05} face={[0, 1, 0]} finish="accent" />
          <Beam from={[0, pad - 0.25, RAIL - 0.02]} to={[0, pad - 0.12, PAD_Z + 0.12]} w={0.05} d={0.04} finish="accent" />
          <Beam from={add(mid, [0, -0.08, -0.02])} to={[0, pad - 0.27, RAIL - 0.02]} w={0.05} d={0.04} finish="accent" />
          <Cushion at={[0, pad, PAD_Z]} normal={[0, 1, 0]} long={[0, 0, 1]} size={[0.44, 0.34]} thick={0.075} name="knee pad" />
        </Shift>
        <Cable path={(k) => [[0, pad + 0.02 + hipY(k) - hipY(0), RAIL], [0, HEIGHT - 0.05, RAIL]]} />
        <Pulley at={[0, HEIGHT - 0.06, RAIL + 0.045]} r={0.045} />
        <Pulley at={[0, HEIGHT - 0.06, STACK_Z - 0.045]} r={0.045} />
        <Cable path={() => [[0, HEIGHT - 0.015, RAIL + 0.045], [0, HEIGHT - 0.015, STACK_Z - 0.045]]} />
        <WeightStack at={[0, STACK_Z]} height={HEIGHT} plates={16} chosen={7} lift={(k) => high - hipY(k)} />
      </>
    )
  }
}

const bounds: readonly [V3, V3] = [[-0.6, 0, -0.62], [0.6, 2.38, 0.95]]

export const demos = [
  defineDemo({
    id: 'assisted_dip',
    name: { en: 'Assisted dip', de: 'Dips mit Unterstützung', fr: 'Dips assistés', ar: 'الغطس بمساعدة الجهاز' },
    phases: ['lower', 'press'],
    tempo: { out: 1.8, hold: 0.25, back: 1.3, rest: 0.4 },
    view: 74, elevation: 6, bounds,
    muscles: { triceps: 1, chest: 0.8, front_delts: 0.5 },
    pose: (k) => ({
      ...kneeling(dipHip(k), lerpN(9, 20, k), lerpN(-2, -14, k)),
      arms: { hand: DIP, axis: [0, 0, 1], palm: [-0.4, -1, 0], elbow: [0.3, 0, -1], r: 0.019 },
    }),
    expect: [
      { joint: 'elbow', start: [5, 30], end: [80, 110] },
      { joint: 'shoulder', start: [0, 30], end: [55, 95] },
      { joint: 'trunk', start: [0, 25], end: [0, 25] },
    ],
    Machine: makeMachine(dipHip),
  }),
  defineDemo({
    id: 'assisted_pull_up',
    name: { en: 'Assisted pull-up', de: 'Klimmzug mit Unterstützung', fr: 'Traction assistée', ar: 'العقلة بمساعدة الجهاز' },
    phases: ['pull', 'lower'],
    tempo: { out: 1.3, hold: 0.35, back: 2 },
    view: 132, elevation: 6, bounds,
    muscles: { lats: 1, biceps: 0.6, mid_back: 0.6, forearms: 0.3 },
    pose: (k) => ({
      ...kneeling(chinHip(k), lerpN(0, -7, k), lerpN(-6, -12, k)),
      arms: { hand: CHIN, axis: [1, -0.14, 0], palm: [0, 0.35, 1], elbow: [0.75, -1, lerpN(0.2, -0.15, k)], r: 0.018 },
    }),
    expect: [
      { joint: 'elbow', start: [5, 30], end: [105, 140] },
      { joint: 'shoulder', start: [140, 180], end: [30, 70] },
      { joint: 'trunk', start: [-15, 10], end: [-15, 10] },
    ],
    Machine: makeMachine(chinHip),
  }),
]
