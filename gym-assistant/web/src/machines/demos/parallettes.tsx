import { Beam, Bent, Both, Tube } from '../kit'
import { BODY, defineDemo, lerpN, type V3 } from '../demo'
import { DEG } from '../../three/vec'
import { hipsUnder } from '../shared/cables'

// Two low bars on the floor, about shoulder width apart, gripped in the middle with straight wrists.
const Y = 0.28
const HALF = 0.255
const LONG = 0.27

function Machine() {
  return (
    <Both>{(s) => <group key={s}>
      {/* one tube bent into a low bench shape, on two crosswise feet */}
      <Bent points={[[s * HALF, 0.03, -LONG], [s * HALF, Y - 0.05, -LONG], [s * HALF, Y, -LONG + 0.05], [s * HALF, Y, LONG - 0.05], [s * HALF, Y - 0.05, LONG], [s * HALF, 0.03, LONG]] as V3[]} r={0.019} tension={0.2} finish="frame" segments={90} />
      <Tube from={[s * HALF, Y, -LONG + 0.07]} to={[s * HALF, Y, LONG - 0.07]} r={0.0205} finish="touch" name="handle" />
      {[1, -1].map((e) => <group key={e}>
        <Beam from={[s * HALF - 0.12, 0.022, e * LONG]} to={[s * HALF + 0.12, 0.022, e * LONG]} w={0.045} d={0.024} face={[0, 1, 0]} />
        {[1, -1].map((d) => <Beam key={d} from={[s * HALF + d * 0.09, 0.008, e * LONG]} to={[s * HALF + d * 0.128, 0.008, e * LONG]} w={0.055} d={0.016} face={[0, 1, 0]} finish="rubber" />)}
      </group>)}
    </group>}</Both>
  )
}

/** Shoulders pushed down, away from the ears. */
const PRESSED = { up: -0.02 }
const hands = { hand: [HALF, Y, 0], axis: [0, 0, 1], r: 0.02 } as const

// Push-up: a straight line from heels to head, turning about the toes.
const ALONG = BODY.thigh + BODY.shin - 0.0015
const TOE_Z = -1.16
const TOE: V3 = [0.075, 0.048, TOE_Z]
const SOLE_UP: V3 = [0, 0.5, 0.866], SOLE_FWD: V3 = [0, -0.866, 0.5]
const ankle: V3 = [0, TOE[1] + SOLE_UP[1] * BODY.ankleHeight - SOLE_FWD[1] * 0.138, TOE_Z + SOLE_UP[2] * BODY.ankleHeight - SOLE_FWD[2] * 0.138]
const line = (k: number): number => Math.asin((lerpN(Y + 0.653, Y + 0.31, k) - ankle[1]) / 1.33)

export const demos = [
  defineDemo({
    id: 'l_sit',
    name: { en: 'Tuck to L-sit', de: 'L-Sitz aus der Hocke', fr: 'Équerre (L-sit)', ar: 'جلسة L من وضع الضم' },
    phases: ['extend', 'return'],
    tempo: { out: 1.4, hold: 1.4, back: 1.4, rest: 0.6 },
    view: 62,
    elevation: 12,
    bounds: [[-0.45, 0, -0.45], [0.45, 1.25, 1]],
    muscles: { abs: 1, hip_flexors: 0.9, triceps: 0.7, front_delts: 0.6, quads: 0.5, side_delts: 0.3, forearms: 0.35, chest: 0.25 },
    pose: (k) => {
      const pitch = lerpN(6, 4, k), spine = lerpN(6, 3, k)
      return {
        hips: hipsUnder([0, Y + 0.638, lerpN(0.02, 0.045, k)], pitch, spine, PRESSED),
        girdle: PRESSED,
        pelvis: { pitch }, spine: { pitch: spine },
        head: { pitch: lerpN(4, 0, k) },
        arms: { ...hands, palm: [-0.1, -1, 0], elbow: [0.2, 0, -1] },
        legs: { flex: lerpN(114, 93, k) + 13 * Math.sin(Math.PI * k), abduct: -3, bend: lerpN(118, 5, k), ankle: lerpN(12, 30, k) },
      }
    },
    expect: [
      { joint: 'knee', start: [95, 130], end: [0, 15] },
      { joint: 'hip', start: [95, 125], end: [80, 105] },
      { joint: 'elbow', start: [0, 20], end: [0, 20] },
      { joint: 'blades_up', start: [-3, -1], end: [-3, -1] },
      { joint: 'trunk', start: [-5, 20], end: [-5, 20] },
    ],
    Machine,
  }),
  defineDemo({
    id: 'push_up',
    name: { en: 'Deep push-up on parallettes', de: 'Tiefer Liegestütz an Parallettes', fr: 'Pompe profonde sur parallettes', ar: 'ضغط عميق على المتوازيين القصيرين' },
    phases: ['lower', 'press'],
    tempo: { out: 1.8, hold: 0.25, back: 1.2, rest: 0.4 },
    view: 68,
    elevation: 12,
    bounds: [[-0.55, 0, -1.4], [0.55, 1.1, 0.4]],
    muscles: { chest: 1, triceps: 0.8, front_delts: 0.75, abs: 0.45, side_delts: 0.25 },
    pose: (k) => {
      const a = line(k)
      return {
        hips: [0, ankle[1] + ALONG * Math.sin(a), ankle[2] + ALONG * Math.cos(a)],
        pelvis: { pitch: 90 - a / DEG },
        head: { pitch: lerpN(-10, -20, k) },
        arms: { ...hands, palm: [-0.1, -1, 0], elbow: [0.55, 0.15, -1] },
        legs: { foot: TOE, at: 'ball', up: SOLE_UP, forward: SOLE_FWD, knee: [0, -1, 0.2] },
      }
    },
    expect: [
      { joint: 'elbow', start: [0, 25], end: [90, 130] },
      { joint: 'knee', start: [0, 15], end: [0, 15] },
      { joint: 'hip', start: [-8, 10], end: [-8, 10] },
    ],
    Machine,
  }),
]
