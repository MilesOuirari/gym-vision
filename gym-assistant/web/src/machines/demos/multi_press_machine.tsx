import { Beam, Both, Pivot, Swing, Tube } from '../kit'
import { type DemoSpec, defineDemo, turned, type V3 } from '../demo'
import { feetOn } from '../shared/body'
import { Base, BentArm, fromShoulder, Grip, onLever, PinDisc, PressSeat, RearStack, shoulderOf, sweep } from '../shared/push'

// One press arm on one hinge. The back pad is set reclined for the chest press, half way for the
// incline press and upright for the shoulder press; the seat slides on its rail and the arm is
// pinned lower or higher on the disc to match, so the same arc presses at a different angle.
const PIVOT: V3 = [0.3, 1.47, -0.56]
const AXIS: V3 = [1, 0.1, 0]
const R = 0.735
const X = 0.36
/** The grip when the arm is level; every position is this one turned about the hinge. */
const LEVEL: V3 = [X, PIVOT[1], PIVOT[2] + R]
const BAR: V3 = [1, 0.12, 0.05]
const COLUMN = PIVOT[2] - 0.2
const STACK_Z = COLUMN - 0.32
const Y = 0.55

interface Setting { hips: V3; lean: number; start: number; turn: number }
/** Slides the seat until the grips, `up` and `front` of the shoulder, are where the arm can hold them. */
function setting(lean: number, up: number, front: number): Setting {
  const g = fromShoulder([0, Y, 0], lean, 0, up, front)
  const drop = g[1] - PIVOT[1]
  const z = PIVOT[2] + Math.sqrt(R * R - drop * drop) - g[2]
  const hips: V3 = [0, Y, z]
  const start = (Math.asin(-drop / R) * 180) / Math.PI
  const at = turned(LEVEL, PIVOT, AXIS, start)
  return { hips, lean, start, turn: sweep(at, PIVOT, AXIS, shoulderOf(hips, lean)) }
}
const CHEST = setting(-46, -0.07, 0.26)
const INCLINE = setting(-28, -0.03, 0.265)
const SHOULDER = setting(-9, 0.18, 0.13)

function machineFor({ hips, lean, start, turn }: Setting) {
  const at = (f: number, x: number, up = 0): V3 => [x, PIVOT[1] + up, PIVOT[2] + R * f]
  return function Machine() {
    return (
      <>
        <PressSeat hips={hips} lean={lean} seatTilt={2} post={hips[2] + 0.09} back={0.78} column={[0, 0.72, COLUMN]} />
        {/* the rail the seat post slides on, with its holes */}
        <Beam from={[0, 0.09, -0.32]} to={[0, 0.09, 0.27]} w={0.06} d={0.035} face={[0, 1, 0]} finish="steel" />
        {Array.from({ length: 8 }, (_, i) => <Tube key={i} from={[0.029, 0.09, -0.24 + i * 0.07]} to={[0.0315, 0.09, -0.24 + i * 0.07]} r={0.009} finish="dark" solid="ignore" segments={10} />)}
        <Base front={0.25} back={STACK_Z} half={0.3} halfBack={0.32} />
        <Beam from={[0, 0.04, COLUMN]} to={[0, 1.86, COLUMN]} w={0.1} d={0.09} />
        <Beam from={[0, 1.78, STACK_Z]} to={[0, 1.78, COLUMN]} w={0.07} d={0.05} face={[0, 1, 0]} />
        <Beam from={[0, PIVOT[1], COLUMN]} to={[0, PIVOT[1], PIVOT[2]]} w={0.08} d={0.08} face={[0, 1, 0]} />
        <Beam from={[-0.29, PIVOT[1], PIVOT[2]]} to={[0.29, PIVOT[1], PIVOT[2]]} w={0.07} d={0.07} face={[0, 1, 0]} />
        <Both>{(s) => {
          const p: V3 = [s * PIVOT[0], PIVOT[1], PIVOT[2]]
          const axis: V3 = [1, s * AXIS[1], 0]
          const m = (q: V3): V3 => [s * q[0], q[1], q[2]]
          return (
            <group key={s}>
              <PinDisc at={[s * 0.235, p[1], p[2]]} axis={[1, 0, 0]} r={0.125} from={-20} to={200} pin={90 - start * 1.4} />
              <Swing pivot={p} axis={axis} angle={(k) => start + turn * k}>
                <Pivot at={p} axis={axis} r={0.055} width={0.1} />
                <BentArm points={[m(at(0, 0.33)), m(at(0.14, 0.43)), m(at(0.5, 0.48, 0.025)), m(at(0.86, 0.47, 0.02)), m([X + 0.078, LEVEL[1] + 0.01, LEVEL[2]])]} />
                <Grip at={LEVEL} bar={BAR} side={s} half={0.072} />
                <Grip at={[0.4, LEVEL[1] + 0.09, LEVEL[2] - 0.085]} bar={[0, 1, -0.25]} side={s} half={0.055} arm={at(0.88, 0.465, 0.02)} />
              </Swing>
            </group>
          )
        }}</Both>
        <RearStack z={STACK_Z} height={1.92} lift={(k) => 0.4 * k} to={[0, 1.89, COLUMN]} />
      </>
    )
  }
}

const press = (set: Setting, spec: Pick<DemoSpec, 'id' | 'name' | 'muscles' | 'expect' | 'view'>, elbow: V3, head: number): ReturnType<typeof defineDemo> => defineDemo({
  ...spec,
  phases: ['press', 'lower'],
  bounds: [[-0.55, 0, -1.2], [0.55, 1.98, 0.8]],
  pose: (k) => ({
    hips: set.hips,
    pelvis: { pitch: set.lean },
    head: { pitch: head },
    legs: feetOn(0.19, set.hips[2] + 0.46, 13),
    arms: { ...onLever(LEVEL, BAR, PIVOT, AXIS, set.start + set.turn * k), palm: [0, 0.1, 1], elbow },
  }),
  Machine: machineFor(set),
})

export const demos = [
  press(CHEST, {
    id: 'chest_press',
    name: { en: 'Chest press (pad reclined)', de: 'Brustpresse (Polster geneigt)', fr: 'Développé poitrine (dossier incliné)', ar: 'ضغط الصدر (المسند مائل)' },
    view: 52,
    muscles: { chest: 1, front_delts: 0.6, triceps: 0.6 },
    expect: [
      { joint: 'elbow', start: [95, 130], end: [8, 35] },
      { joint: 'shoulder', start: [25, 65], end: [80, 110] },
      { joint: 'trunk', start: [-55, -35], end: [-55, -35] },
    ],
  }, [0.7, -0.9, 0.25], 2),
  press(INCLINE, {
    id: 'incline_press',
    name: { en: 'Incline press', de: 'Schrägbankdrücken', fr: 'Développé incliné', ar: 'ضغط الصدر المائل' },
    view: 50,
    muscles: { chest: 1, front_delts: 0.8, triceps: 0.6 },
    expect: [
      { joint: 'elbow', start: [95, 130], end: [8, 35] },
      { joint: 'shoulder', start: [25, 65], end: [95, 130] },
      { joint: 'trunk', start: [-38, -20], end: [-38, -20] },
    ],
  }, [0.72, -0.85, -0.2], 2),
  press(SHOULDER, {
    id: 'shoulder_press',
    name: { en: 'Shoulder press (pad upright)', de: 'Schulterdrücken (Polster aufrecht)', fr: 'Développé épaules (dossier droit)', ar: 'ضغط الكتف (المسند قائم)' },
    view: 44,
    muscles: { front_delts: 1, side_delts: 0.8, triceps: 0.6, chest: 0.25, upper_traps: 0.3 },
    expect: [
      { joint: 'elbow', start: [95, 135], end: [8, 35] },
      { joint: 'shoulder', start: [30, 70], end: [130, 170] },
      { joint: 'trunk', start: [-15, 0], end: [-15, 0] },
    ],
  }, [0.8, -1, 0.12], 5),
]
