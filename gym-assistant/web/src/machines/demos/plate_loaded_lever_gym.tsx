import { Beam, Block, Both, FloorBar, Handle, Pivot, Plates, Swing, Tube } from '../kit'
import { type Arm, defineDemo, lerpN, turned, type V3 } from '../demo'
import { DEG } from '../../three/vec'
import { feetOn } from '../shared/body'
import { Bench } from '../shared/gear'
import { BoltPlate } from '../shared/cables'

// An open frame behind an adjustable bench. All levers turn on the rear uprights: press arms at
// bench height, a high lever over the head for pulldowns, a low one at the back for rows and shrugs.
// The plates hang on the levers themselves.
type Use = 'press' | 'pull'
const X = 0.62 // uprights
const ARM = 0.53 // lever arms, inside them
const REAR = -1.0
const TALL = 2.05
const ax: V3 = [1, 0, 0]

// press: the arm lies level on its stop at the bottom and swings up and slightly back
const PRESS_PIVOT: V3 = [ARM, 0.765, REAR]
const PRESS_GRIP: V3 = [0.41, 0.765, -0.245]
const pressTurn = (k: number): number => lerpN(0, -28.5, k)
const pressHand = (k: number): V3 => turned(PRESS_GRIP, PRESS_PIVOT, ax, pressTurn(k))

// pulldown: half above, half below the pivot, so the handles come down almost straight
const PULL_PIVOT: V3 = [ARM, 1.325, REAR]
const REACH = 1.09
const UP = 14.8 * DEG
const PULL_GRIP: V3 = [0.42, PULL_PIVOT[1] + Math.sin(UP) * REACH, REAR + Math.cos(UP) * REACH]
const pullTurn = (k: number): number => lerpN(0, 25, k)
const pullHand = (k: number): V3 => turned(PULL_GRIP, PULL_PIVOT, ax, pullTurn(k))
const TAIL: V3 = [ARM, PULL_PIVOT[1] - Math.sin(UP) * 0.42, REAR - Math.cos(UP) * 0.42]

const TOP = 0.45

function Machine({ use }: { use: Use }) {
  return (
    <>
      {use === 'press'
        ? <Bench hinge={[0, TOP, 0.1]} back={0.98} seat={0.24} width={0.29} />
        : <Bench hinge={[0, TOP, -0.13]} incline={82} back={0.8} seat={0.36} width={0.3} />}
      {/* floor rail with holes: the bench is pinned to it at the right distance */}
      <Beam from={[0, 0.018, REAR]} to={[0, 0.018, 0.62]} w={0.1} d={0.03} face={[0, 1, 0]} finish="dark" />
      <Both>{(s) => <group key={s}>
        <FloorBar from={[s * X, -1.72]} to={[s * X, 0.1]} w={0.08} />
        <Beam from={[s * X, 0.05, REAR]} to={[s * X, TALL, REAR]} w={0.08} d={0.08} />
        <Beam from={[s * X, 0.06, -0.12]} to={[s * X, 0.62, REAR + 0.04]} w={0.05} d={0.05} />
        <Beam from={[s * X, 0.06, -1.6]} to={[s * X, 0.95, REAR - 0.04]} w={0.05} d={0.05} />
        {Array.from({ length: 12 }, (_, i) => <Tube key={i} from={[s * (X + 0.04), 0.4 + i * 0.13, REAR]} to={[s * (X + 0.0425), 0.4 + i * 0.13, REAR]} r={0.011} finish="rubber" solid="ignore" segments={12} />)}
        <BoltPlate at={[s * X, TALL + 0.006, REAR]} normal={[0, 1, 0]} size={[0.12, 0.12]} up={[0, 0, 1]} />

        {/* press arm with its horn, resting on a padded stop */}
        <Beam from={[s * X, 0.665, REAR + 0.02]} to={[s * X, 0.665, REAR + 0.2]} w={0.05} d={0.05} face={[0, 1, 0]} />
        <Block at={[s * (ARM + 0.03), 0.71, REAR + 0.17]} size={[0.13, 0.03, 0.05]} finish="rubber" name="stop" />
        <Swing pivot={[s * PRESS_PIVOT[0], PRESS_PIVOT[1], PRESS_PIVOT[2]]} angle={(k) => (use === 'press' ? pressTurn(k) : 0)}>
          <Pivot at={[s * ARM, PRESS_PIVOT[1], REAR]} r={0.055} width={0.11} />
          <Beam from={[s * ARM, PRESS_PIVOT[1], REAR]} to={[s * ARM, PRESS_PIVOT[1], PRESS_GRIP[2] + 0.02]} w={0.05} d={0.065} face={[0, 1, 0]} finish="accent" />
          <Tube from={[s * ARM, PRESS_GRIP[1], PRESS_GRIP[2]]} to={[s * 0.33, PRESS_GRIP[1], PRESS_GRIP[2]]} r={0.013} finish="steel" solid="ignore" />
          <Handle from={[s * 0.485, PRESS_GRIP[1], PRESS_GRIP[2]]} to={[s * 0.33, PRESS_GRIP[1], PRESS_GRIP[2]]} />
          <Plates at={[s * (ARM + 0.045), PRESS_PIVOT[1], -0.46]} dir={[s, 0, 0]} count={2} r={0.2} />
        </Swing>

        {/* high lever: handles in front, plates on the tail behind the pivot */}
        <Swing pivot={[s * ARM, PULL_PIVOT[1], REAR]} angle={(k) => (use === 'pull' ? pullTurn(k) : 0)}>
          <Pivot at={[s * ARM, PULL_PIVOT[1], REAR]} r={0.055} width={0.11} />
          <Beam from={[s * TAIL[0], TAIL[1], TAIL[2]]} to={[s * ARM, PULL_GRIP[1], PULL_GRIP[2] + 0.02]} w={0.045} d={0.06} finish="accent" />
          <Tube from={[s * ARM, PULL_GRIP[1], PULL_GRIP[2]]} to={[s * 0.335, PULL_GRIP[1], PULL_GRIP[2]]} r={0.013} finish="steel" solid="ignore" />
          <Handle from={[s * 0.495, PULL_GRIP[1], PULL_GRIP[2]]} to={[s * 0.335, PULL_GRIP[1], PULL_GRIP[2]]} />
          <Plates at={[s * (TAIL[0] + 0.04), TAIL[1], TAIL[2]]} dir={[s, 0, 0]} count={1} r={0.2} />
        </Swing>

        {/* low lever at the back */}
        <Beam from={[s * 0.3, 0.42, REAR]} to={[s * 0.3, 0.36, -1.78]} w={0.045} d={0.06} finish="accent" />
        <Pivot at={[s * 0.3, 0.42, REAR]} r={0.045} width={0.09} />
        <Handle from={[s * 0.33, 0.36, -1.76]} to={[s * 0.16, 0.36, -1.76]} />
        <Tube from={[s * 0.3, 0.385, -1.45]} to={[s * 0.52, 0.385, -1.45]} r={0.022} finish="steel" />
      </group>}</Both>
      <Beam from={[-0.3, 0.385, -1.45]} to={[0.3, 0.385, -1.45]} w={0.045} d={0.045} face={[0, 1, 0]} finish="accent" />
      <Tube from={[-X, 0.42, REAR]} to={[X, 0.42, REAR]} r={0.024} />
      <Tube from={[-X, PULL_PIVOT[1], REAR]} to={[X, PULL_PIVOT[1], REAR]} r={0.02} finish="steel" />
      <Beam from={[-X, TALL - 0.03, REAR]} to={[X, TALL - 0.03, REAR]} w={0.07} d={0.07} face={[0, 1, 0]} />
      <FloorBar from={[-X, REAR]} to={[X, REAR]} w={0.08} />
      <Both>{(s) => <Beam key={s} from={[s * (X - 0.02), TALL - 0.34, REAR]} to={[s * (X - 0.3), TALL - 0.05, REAR]} w={0.045} d={0.045} />}</Both>
    </>
  )
}

const grip = (hand: V3, palm: V3, elbow: V3): Arm => ({ hand, axis: [1, 0, 0], palm, elbow })
const LIE: V3 = [0, TOP + 0.08, 0.06]
const SIT: V3 = [0, TOP + 0.08, -0.035]
const LEAN = -8

export const demos = [
  defineDemo({
    id: 'lever_bench_press',
    name: { en: 'Lever bench press', de: 'Bankdrücken mit Hebelarmen', fr: 'Développé couché à leviers', ar: 'ضغط الصدر بأذرع الرافعة' },
    phases: ['press', 'lower'],
    tempo: { out: 1.3, hold: 0.3, back: 1.9, rest: 0.35 },
    view: 58,
    elevation: 13,
    bounds: [[-0.85, 0, -1.85], [0.85, 2.1, 0.75]],
    muscles: { chest: 1, front_delts: 0.6, triceps: 0.7 },
    pose: (k) => ({
      hips: LIE,
      pelvis: { pitch: -90 },
      spine: { pitch: -3 },
      girdle: { back: 0.01 },
      head: { pitch: 4 },
      legs: { ...feetOn(0.24, 0.44, 14), knee: [0.3, 1, 0.5] },
      arms: grip(pressHand(k), [0, 1, 0.3], [0.75, -0.6, 0.55]),
    }),
    expect: [
      { joint: 'elbow', start: [85, 125], end: [5, 35] },
      { joint: 'shoulder', start: [30, 72], end: [65, 100] },
      { joint: 'trunk', start: [-100, -75], end: [-100, -75] },
    ],
    Machine: () => <Machine use="press" />,
  }),
  defineDemo({
    id: 'lever_pulldown',
    name: { en: 'Lever pulldown', de: 'Latzug mit Hebelarmen', fr: 'Tirage vertical à leviers', ar: 'سحب علوي بأذرع الرافعة' },
    phases: ['pull', 'return'],
    view: 66,
    elevation: 11,
    bounds: [[-0.85, 0, -1.85], [0.85, 2.1, 0.62]],
    muscles: { mid_back: 0.75, lats: 1, biceps: 0.6, rear_delts: 0.4, forearms: 0.3 },
    pose: (k) => ({
      hips: SIT,
      pelvis: { pitch: LEAN },
      head: { pitch: lerpN(-4, 6, k) },
      girdle: { up: lerpN(0.03, -0.015, k), back: lerpN(0, 0.02, k) },
      legs: feetOn(0.19, 0.4, 10),
      arms: grip(pullHand(k), [0, 0, 1], [0.8, -1, lerpN(0.2, 0, k)]),
    }),
    expect: [
      { joint: 'elbow', start: [0, 30], end: [85, 128] },
      { joint: 'shoulder', start: [135, 178], end: [25, 65] },
      { joint: 'blades_up', start: [2, 5], end: [-3, 0] },
      { joint: 'trunk', start: [-15, 0], end: [-15, 0] },
    ],
    Machine: () => <Machine use="pull" />,
  }),
]
