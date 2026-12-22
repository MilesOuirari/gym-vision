import { Beam, Bent, Both, Cushion, FloorBar, Handle, Tube } from '../kit'
import { defineDemo, type HandOn, lerpN, type V3 } from '../demo'
import { dip, hipsUnder, pullUp } from '../shared/cables'

// One free-standing tower, three stations. Front: back pad and forearm rests for the knee raise.
// Behind, facing the tower: dip handles, and the pull-up bar on top.
const REST = 1.2 // top of the forearm pads
const PAD_X = 0.275
const BAR = 2.34
const DIP = 1.2
/** The tower's uprights stand at z = `at`; the grips below are measured from there. */
const DIP_Z = -0.62
const BAR_Z = -0.34

function Tower({ at }: { at: number }) {
  const z = (d: number): number => at + d
  return (
    <>
      <Both>{(s) => <group key={s}>
        <Beam from={[s * 0.33, 0.04, at]} to={[s * 0.33, BAR - 0.03, at]} w={0.06} d={0.07} />
        <FloorBar from={[s * 0.36, z(-0.82)]} to={[s * 0.36, z(0.5)]} />
        <Beam from={[s * 0.33, 0.06, z(-0.55)]} to={[s * 0.33, 0.62, z(-0.02)]} w={0.045} d={0.045} />
        {/* forearm rest with its upright grip */}
        <Beam from={[s * 0.33, REST - 0.12, at]} to={[s * 0.33, REST - 0.12, z(0.62)]} w={0.045} d={0.05} face={[0, 1, 0]} />
        <Beam from={[s * 0.33, 0.8, z(0.02)]} to={[s * 0.33, REST - 0.14, z(0.38)]} w={0.04} d={0.04} />
        <Cushion at={[s * PAD_X, REST, z(0.35)]} normal={[0, 1, 0]} long={[0, 0, 1]} size={[0.13, 0.36]} thick={0.06} name="arm pad" />
        <Tube from={[s * 0.33, REST - 0.12, z(0.42)]} to={[s * 0.27, REST - 0.075, z(0.42)]} r={0.015} />
        <Tube from={[s * 0.33, REST - 0.12, z(0.22)]} to={[s * 0.27, REST - 0.075, z(0.22)]} r={0.015} />
        <Bent points={[[s * 0.33, REST - 0.12, z(0.6)], [s * PAD_X, REST - 0.1, z(0.6)], [s * PAD_X, REST - 0.02, z(0.6)]] as V3[]} r={0.015} />
        <Handle from={[s * PAD_X, REST - 0.04, z(0.6)]} to={[s * PAD_X, REST + 0.14, z(0.625)]} />
        {/* step pegs */}
        <Tube from={[s * 0.33, 0.3, z(0.02)]} to={[s * 0.33, 0.3, z(0.17)]} r={0.02} finish="touch" name="peg" />
        <Tube from={[s * 0.33, 0.3, z(0.165)]} to={[s * 0.33, 0.3, z(0.175)]} r={0.03} finish="steel" />
        {/* dip handle and its brace */}
        <Tube from={[s * 0.3, DIP, z(-0.02)]} to={[s * 0.275, DIP, z(-0.76)]} r={0.02} />
        <Handle from={[s * 0.281, DIP, z(-0.78)]} to={[s * 0.281, DIP, z(-0.46)]} r={0.022} />
        <Beam from={[s * 0.32, DIP - 0.32, z(-0.03)]} to={[s * 0.288, DIP - 0.03, z(-0.4)]} w={0.035} d={0.035} />
        {/* pull-up bar carriers */}
        <Beam from={[s * 0.33, BAR, z(0.03)]} to={[s * 0.33, BAR, z(BAR_Z - 0.02)]} w={0.05} d={0.05} face={[0, 1, 0]} />
        <Beam from={[s * 0.33, BAR - 0.26, z(-0.02)]} to={[s * 0.33, BAR - 0.02, z(-0.25)]} w={0.035} d={0.035} />
        <Bent points={[[s * 0.3, BAR, z(BAR_Z)], [s * 0.42, BAR, z(BAR_Z)], [s * 0.56, BAR - 0.08, z(BAR_Z - 0.02)]] as V3[]} r={0.016} finish="touch" tension={0.3} />
      </group>}</Both>
      <Tube from={[-0.36, BAR, z(BAR_Z)]} to={[0.36, BAR, z(BAR_Z)]} r={0.016} finish="touch" name="bar" />
      <Beam from={[-0.33, BAR - 0.02, at]} to={[0.33, BAR - 0.02, at]} w={0.06} d={0.06} face={[0, 1, 0]} />
      <Beam from={[-0.33, 0.62, at]} to={[0.33, 0.62, at]} w={0.05} d={0.05} face={[0, 1, 0]} />
      <FloorBar from={[-0.36, z(-0.78)]} to={[0.36, z(-0.78)]} />
      {/* back pad on two cross-bars */}
      <Beam from={[-0.33, 1.2, z(0.02)]} to={[0.33, 1.2, z(0.02)]} w={0.05} d={0.045} face={[0, 1, 0]} />
      <Beam from={[-0.33, 1.56, z(0.02)]} to={[0.33, 1.56, z(0.02)]} w={0.05} d={0.045} face={[0, 1, 0]} />
      <Cushion at={[0, 1.38, z(BACK)]} normal={[0, 0, 1]} long={[0, 1, 0]} size={[0.27, 0.62]} thick={0.07} name="back pad" />
    </>
  )
}
const BACK = 0.125 // face of the back pad in front of the uprights

// Knee raise: shoulders and forearms stay, knees come up past the hips and the pelvis curls.
const SHOULDER: V3 = [0, REST + 0.035 + 0.29, 0.026]
const AT_RAISE = -0.085 - BACK
const grip: HandOn = { hand: [PAD_X, REST + 0.055, AT_RAISE + 0.612], axis: [0, 1, 0.13], palm: [-1, 0, 0], elbow: [0.12, -1, -0.12] }
const AT_DIP = -DIP_Z
const AT_BAR = -BAR_Z


export const demos = [
  defineDemo({
    id: 'knee_raise',
    name: { en: 'Vertical knee raise', de: 'Knieheben am Turm', fr: 'Relevé de genoux', ar: 'رفع الركبتين عموديًا' },
    phases: ['raise', 'lower'],
    tempo: { out: 1.3, hold: 0.4, back: 1.9, rest: 0.4 },
    view: 55,
    bounds: [[-0.6, 0, AT_RAISE - 0.85], [0.6, 2.38, 0.82]],
    muscles: { abs: 1, hip_flexors: 1, obliques: 0.45, forearms: 0.2, front_delts: 0.2 },
    pose: (k) => {
      const pitch = lerpN(0, -20, k), spine = lerpN(0, 16, k)
      return {
        hips: hipsUnder(SHOULDER, pitch, spine),
        pelvis: { pitch }, spine: { pitch: spine },
        head: { pitch: lerpN(2, 8, k) },
        arms: grip,
        legs: { flex: lerpN(3, 104, k), abduct: -2, bend: lerpN(8, 100, k), ankle: lerpN(25, 12, k) },
      }
    },
    expect: [
      { joint: 'hip', start: [-5, 15], end: [90, 125] },
      { joint: 'knee', start: [0, 25], end: [75, 115] },
      { joint: 'elbow', start: [70, 105], end: [70, 105] },
      { joint: 'trunk', start: [-8, 10], end: [-12, 10] },
    ],
    Machine: () => <Tower at={AT_RAISE} />,
  }),
  defineDemo({
    id: 'dip',
    name: { en: 'Dip', de: 'Dips', fr: 'Dips', ar: 'الغطس على المتوازي' },
    phases: ['lower', 'press'],
    tempo: { out: 1.8, hold: 0.25, back: 1.3, rest: 0.45 },
    view: 118,
    bounds: [[-0.6, 0, -0.75], [0.6, 2.38, AT_DIP + 0.65]],
    muscles: { triceps: 1, chest: 0.85, front_delts: 0.6, abs: 0.25 },
    pose: (k) => dip(DIP, 0.281, 0, k),
    expect: [
      { joint: 'elbow', start: [0, 25], end: [80, 112] },
      { joint: 'shoulder', start: [0, 25], end: [50, 85] },
      { joint: 'blades_up', start: [-3, 0], end: [1, 3] },
      { joint: 'trunk', start: [0, 15], end: [15, 38] },
    ],
    Machine: () => <Tower at={AT_DIP} />,
  }),
  defineDemo({
    id: 'pull_up',
    name: { en: 'Pull-up', de: 'Klimmzug', fr: 'Traction', ar: 'العقلة' },
    phases: ['pull', 'lower'],
    tempo: { out: 1.4, hold: 0.35, back: 2.1, rest: 0.45 },
    view: 142,
    bounds: [[-0.6, 0, AT_BAR - 0.86], [0.6, 2.72, AT_BAR + 0.65]],
    muscles: { lats: 1, biceps: 0.75, mid_back: 0.6, rear_delts: 0.35, forearms: 0.5, abs: 0.3 },
    pose: (k) => pullUp([BAR, 0], 0.27, k),
    expect: [
      { joint: 'elbow', start: [0, 30], end: [115, 148] },
      { joint: 'shoulder', start: [150, 180], end: [10, 50] },
      { joint: 'blades_up', start: [2, 5], end: [-3, 0] },
      { joint: 'trunk', start: [-12, 6], end: [-25, -2] },
    ],
    Machine: () => <Tower at={AT_BAR} />,
  }),
]
