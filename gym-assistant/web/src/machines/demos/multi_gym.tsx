import { Beam, Block, Both, Cable, Cushion, FloorBar, Handle, Pivot, Pulley, Roller, stackTop, Swing, Tube, WeightStack } from '../kit'
import { BODY, CONTACT, defineDemo, lerpN, turned, type V3 } from '../demo'
import { addScaled, DEG, normalize, sub } from '../../three/vec'
import { backPad, seatPad } from '../shared/body'
import { BAR_RING, CableBar, drawn } from '../shared/cables'

// One seat, one shrouded stack behind it, three exercises: press arms beside the seat, a pulldown
// bar overhead and a leg-extension lever at the front of the seat.
type Use = 'press' | 'pull' | 'legs'
const HIPS: V3 = [0, 0.56, 0]
const LEAN = -8
const SEAT = HIPS[1] - CONTACT.hipToSeat
const TOP = 2.12
const STACK_Z = -0.74
const COLUMN = -0.4

// press arms: pivots low beside the seat, handles level with mid-chest
const PIVOT: V3 = [0.47, 0.3, 0.4]
const GRIP: V3 = [0.34, 0.965, 0.275]
const pressAngle = (k: number): number => lerpN(0, 25, k)
const pressHand = (k: number): V3 => turned(GRIP, PIVOT, [1, 0, 0], pressAngle(k))

// pulldown bar
const EXIT: V3 = [0, TOP - 0.13, 0.235]
const barAt = (k: number): V3 => [0, lerpN(1.598, 1.1, k), lerpN(0.225, 0.19, k)]
const BENT = 0.055
const HUNG: V3 = [0, 1.76, EXIT[2]]

// leg lever, turning level with the knees
const KNEE: V3 = [0, HIPS[1], HIPS[2] + BODY.thigh]
const FROM = 96, TO = 7
const bend = (k: number): number => lerpN(FROM, TO, k)
const R = 0.05
const a0 = (FROM - 90) * DEG
const PAD: V3 = [0, KNEE[1] - Math.cos(a0) * 0.345 - Math.sin(a0) * (CONTACT.shinFront + R), KNEE[2] - Math.sin(a0) * 0.345 + Math.cos(a0) * (CONTACT.shinFront + R)]

function Machine({ use }: { use: Use }) {
  const bar = (k: number): V3 => (use === 'pull' ? barAt(k) : HUNG)
  const up = (k: number): V3 => normalize(sub(EXIT, bar(k)))
  const end = (k: number): V3 => addScaled(bar(k), up(k), BAR_RING)
  const lift = (k: number): number => (use === 'pull' ? drawn(EXIT, end(0), end(k), 0.8) : use === 'press' ? 0.24 * k : 0.27 * k)
  const top = stackTop(TOP)
  return (
    <>
      <Cushion {...seatPad(HIPS, 0.11)} size={[0.38, 0.44]} thick={0.07} name="seat" />
      <Cushion {...backPad(HIPS, LEAN, 0.37)} size={[0.28, 0.68]} thick={0.07} name="back pad" />
      {/* spine of the machine: base, seat beam, main upright, top beam */}
      <FloorBar from={[0, -0.92]} to={[0, 0.36]} w={0.08} />
      <FloorBar from={[-0.47, 0.16]} to={[0.47, 0.16]} />
      <FloorBar from={[-0.36, -0.9]} to={[0.36, -0.9]} />
      <Beam from={[0, 0.03, COLUMN]} to={[0, TOP, COLUMN]} w={0.08} d={0.07} />
      <Beam from={[0, 0.05, 0.12]} to={[0, SEAT - 0.09, 0.12]} w={0.07} d={0.08} />
      <Beam from={[0, SEAT - 0.115, COLUMN]} to={[0, SEAT - 0.115, 0.36]} w={0.07} d={0.05} face={[0, 1, 0]} />
      <Beam from={[0, SEAT - 0.115, 0.33]} to={[0, KNEE[1], KNEE[2]]} w={0.035} d={0.05} />
      {[0.78, 1.14].map((y) => <Beam key={y} from={[0, y, COLUMN]} to={[0, y, -0.185 - (y - 0.78) * 0.14]} w={0.05} d={0.05} face={[0, 1, 0]} />)}
      <Beam from={[0, TOP + 0.02, -0.86]} to={[0, TOP + 0.02, EXIT[2] - 0.03]} w={0.08} d={0.06} face={[0, 1, 0]} />
      <Beam from={[0, TOP - 0.02, -0.12]} to={[0, TOP - 0.28, COLUMN + 0.02]} w={0.04} d={0.04} />
      <Both>{(s) => <Beam key={s} from={[s * 0.025, TOP, EXIT[2] - 0.045]} to={[s * 0.025, EXIT[1] - 0.02, EXIT[2] - 0.045]} w={0.012} d={0.06} finish="steel" />}</Both>

      {/* the one stack in its louvred shroud */}
      <WeightStack at={[0, STACK_Z]} height={TOP} plates={15} lift={lift} />
      <Both>{(s) => <group key={s}>
        <Block at={[s * 0.205, 1.42, STACK_Z]} size={[0.014, 1.3, 0.25]} radius={0.005} finish="dark" name="shroud" />
        {[0.16, 0.28, 0.4, 0.52, 0.64].map((y) => <Block key={y} at={[s * 0.205, y, STACK_Z]} size={[0.014, 0.05, 0.25]} radius={0.005} finish="dark" name="shroud" />)}
        {[1, -1].map((d) => <Beam key={d} from={[s * 0.205, 0.04, STACK_Z + d * 0.125]} to={[s * 0.205, 2.06, STACK_Z + d * 0.125]} w={0.018} d={0.018} finish="dark" />)}
      </group>}</Both>
      <Block at={[0, 1.08, STACK_Z - 0.125]} size={[0.42, 1.95, 0.012]} radius={0.005} finish="dark" name="shroud" />
      <Block at={[0, 1.62, STACK_Z + 0.128]} size={[0.42, 0.86, 0.012]} radius={0.005} finish="dark" name="shroud" />

      {/* cable: over the top to the pulldown bar, and under the seat to arms and lever */}
      <Pulley at={[0, top + 0.02, STACK_Z + 0.045]} r={0.045} />
      <Pulley at={[0, EXIT[1], EXIT[2] - 0.045]} r={0.045} />
      <Tube from={[0, top + 0.065, STACK_Z + 0.045]} to={[0, EXIT[1] + 0.045, EXIT[2] - 0.045]} r={0.0045} finish="steel" solid="ignore" />
      <Cable path={(k) => [EXIT, end(k)]} />
      <CableBar at={bar} up={up} width={1.04} bent={BENT} />
      <Pulley at={[0, 0.15, STACK_Z + 0.19]} r={0.045} />
      <Pulley at={[0, 0.15, 0.24]} r={0.045} />
      <Tube from={[0, 0.105, STACK_Z + 0.19]} to={[0, 0.105, 0.24]} r={0.0045} finish="steel" solid="ignore" />
      <Cable path={(k) => {
        const p = use === 'legs' ? turned([0, KNEE[1] - 0.1, KNEE[2] + 0.02], KNEE, [1, 0, 0], bend(k) - FROM) : [0, KNEE[1] - 0.1, KNEE[2] + 0.02] as V3
        return [[0, 0.17, 0.285], p]
      }} />

      {/* press arms */}
      <Both>{(s) => <group key={s}>
        <FloorBar from={[s * PIVOT[0], 0.1]} to={[s * PIVOT[0], 0.52]} />
        <Beam from={[s * PIVOT[0], 0.04, PIVOT[2]]} to={[s * PIVOT[0], PIVOT[1] + 0.02, PIVOT[2]]} w={0.05} d={0.05} />
        <Swing pivot={[s * PIVOT[0], PIVOT[1], PIVOT[2]]} angle={(k) => (use === 'press' ? pressAngle(k) : 0)}>
          <Pivot at={[s * (PIVOT[0] + 0.045), PIVOT[1], PIVOT[2]]} r={0.05} width={0.06} />
          <Beam from={[s * (PIVOT[0] + 0.045), PIVOT[1], PIVOT[2]]} to={[s * (PIVOT[0] + 0.045), GRIP[1] + 0.03, GRIP[2] - 0.005]} w={0.035} d={0.055} finish="accent" />
          <Tube from={[s * (PIVOT[0] + 0.04), GRIP[1], GRIP[2]]} to={[s * 0.27, GRIP[1], GRIP[2]]} r={0.012} finish="steel" solid="ignore" />
          <Handle from={[s * 0.405, GRIP[1], GRIP[2]]} to={[s * 0.265, GRIP[1], GRIP[2]]} />
        </Swing>
        {/* grips to hold on to beside the seat */}
        <Tube from={[s * 0.03, SEAT - 0.115, 0.02]} to={[s * 0.255, SEAT - 0.02, 0.02]} r={0.013} />
        <Handle from={[s * 0.255, SEAT, -0.06]} to={[s * 0.255, SEAT, 0.09]} />
      </group>}</Both>

      {/* leg-extension lever between the knees */}
      <Swing pivot={KNEE} angle={(k) => (use === 'legs' ? bend(k) - FROM : 0)}>
        <Pivot at={KNEE} r={0.04} width={0.07} />
        <Beam from={KNEE} to={PAD} w={0.03} d={0.05} finish="accent" />
        <Both>{(s) => <Roller key={s} from={[s * 0.028, PAD[1], PAD[2]]} to={[s * 0.235, PAD[1], PAD[2]]} r={R} />}</Both>
      </Swing>
    </>
  )
}

const bounds = [[-0.6, 0, -0.98], [0.6, 2.2, 0.75]] as const
const feet = { foot: [0.15, 0, 0.425], forward: [0.12, 0, 1] } as const
export const demos = [
  defineDemo({
    id: 'chest_press',
    name: { en: 'Seated chest press', de: 'Brustpresse sitzend', fr: 'Développé assis', ar: 'ضغط الصدر جالسًا' },
    phases: ['push', 'return'],
    view: 54,
    bounds,
    muscles: { chest: 1, front_delts: 0.6, triceps: 0.6 },
    pose: (k) => ({
      hips: HIPS,
      pelvis: { pitch: LEAN },
      head: { pitch: 6 },
      girdle: { back: 0.01 },
      legs: feet,
      arms: { hand: pressHand(k), axis: [1, 0, 0], palm: [0, -0.15, 1], elbow: [0.8, -0.62, -0.6] },
    }),
    expect: [
      { joint: 'elbow', start: [85, 125], end: [5, 35] },
      { joint: 'shoulder', start: [20, 65], end: [65, 100] },
      { joint: 'trunk', start: [-15, 0], end: [-15, 0] },
    ],
    Machine: () => <Machine use="press" />,
  }),
  defineDemo({
    id: 'lat_pulldown',
    name: { en: 'Pulldown', de: 'Latzug', fr: 'Tirage vertical', ar: 'سحب البار لأسفل' },
    phases: ['pull', 'return'],
    view: 68,
    bounds,
    muscles: { lats: 1, biceps: 0.6, mid_back: 0.55, rear_delts: 0.4, forearms: 0.3 },
    pose: (k) => ({
      hips: HIPS,
      pelvis: { pitch: LEAN },
      head: { pitch: lerpN(-6, 6, k) },
      girdle: { up: lerpN(0.03, -0.015, k), back: lerpN(0, 0.02, k) },
      legs: feet,
      arms: { hand: [0.44, barAt(k)[1] - BENT * 0.38, barAt(k)[2]], axis: [1, -0.42, 0], palm: [0, 0, 1], elbow: [0.75, -1, lerpN(0.25, 0.05, k)] },
    }),
    expect: [
      { joint: 'elbow', start: [0, 30], end: [85, 128] },
      { joint: 'shoulder', start: [135, 175], end: [25, 65] },
      { joint: 'blades_up', start: [2, 5], end: [-3, 0] },
      { joint: 'trunk', start: [-15, 0], end: [-15, 0] },
    ],
    Machine: () => <Machine use="pull" />,
  }),
  defineDemo({
    id: 'leg_extension',
    name: { en: 'Leg extension', de: 'Beinstrecken', fr: 'Extension des jambes', ar: 'تمديد الساقين' },
    phases: ['extend', 'lower'],
    tempo: { out: 1.3, hold: 0.5, back: 2 },
    view: 62,
    bounds: [bounds[0], [0.6, 2.2, 1.08]],
    muscles: { quads: 1 },
    pose: (k) => ({
      hips: HIPS,
      pelvis: { pitch: LEAN },
      head: { pitch: 6 },
      legs: { flex: 90 + LEAN, abduct: 0, bend: bend(k), ankle: -4 },
      arms: { hand: [0.255, SEAT, 0.015], axis: [0, 0, 1], palm: [-0.4, -1, 0], elbow: [0.5, -0.4, -1] },
    }),
    expect: [
      { joint: 'knee', start: [85, 110], end: [0, 15] },
      { joint: 'hip', start: [70, 95], end: [70, 95] },
      { joint: 'trunk', start: [-15, 0], end: [-15, 0] },
    ],
    Machine: () => <Machine use="legs" />,
  }),
]
