import { Beam, Block, Cushion, FloorBar, Pivot, Pulley, Roller, Swing, Tube } from '../kit'
import { CONTACT, defineDemo, lerpN, turned, type V3 } from '../demo'
import { backPad, seatPad } from '../shared/body'
import { at, Cam, down, flexFor, kneeOf, rollerOn, SeatGrips, StackLine } from '../shared/legs_b'
import { add, addScaled } from '../../three/vec'

// One seat, two exercises. The lever is pinned to a selector disc in line with the knees: hanging
// down with the roller in front of the shins to extend, up in front under the calves to curl. For
// curls the thigh pad is folded down; for extensions it stands folded up beside the seat.
const HIPS: V3 = [0, 0.7, -0.12]
const LEAN = -14
const THIGH = 90
const KNEE = kneeOf(HIPS, THIGH)
const SEAT = HIPS[1] - CONTACT.hipToSeat
const R = 0.055
const ALONG = 0.35
const X = 0.3
const STACK: readonly [number, number] = [-0.62, -0.32]
const CLAMP: V3 = [0, KNEE[1] + 0.082, KNEE[2] - 0.13]
const HINGE: V3 = [-0.31, CLAMP[1] + 0.06, CLAMP[2]]

interface Way { start: number; end: number; side: 'front' | 'back'; folded: number }
const EXTEND: Way = { start: 98, end: 6, side: 'front', folded: 104 }
const CURL: Way = { start: 12, end: 106, side: 'back', folded: 0 }
const bendOf = (w: Way, k: number): number => lerpN(w.start, w.end, k)

function make(w: Way) {
  const turn = (k: number): number => bendOf(w, k) - w.start
  const pad = rollerOn(KNEE, THIGH - w.start, w.side, ALONG, R)
  const arm = addScaled(KNEE, down(THIGH - w.start), ALONG)
  const extend = w.side === 'front'
  const rim = extend ? 0.075 : -0.075 // the side of the cam the cable leaves, so that the working half winds it up
  // the holes of the selector are spread over the arc between the two start positions
  const hole = (i: number): V3 => turned(add(KNEE, scaleDown(0.098)), KNEE, [1, 0, 0], 8 - i * 13)
  const pin = turned(add(KNEE, scaleDown(0.098)), KNEE, [1, 0, 0], extend ? 8 : -83)
  return function Machine() {
    return (
      <>
        <Cushion {...seatPad(HIPS, 0.14)} size={[0.44, 0.44]} name="seat" />
        <Cushion {...backPad(HIPS, LEAN, 0.33)} size={[0.4, 0.6]} name="back pad" />
        {/* a closed pedestal under the seat, the backrest on a sliding rail */}
        <Block at={[0, 0.27, -0.14]} size={[0.13, 0.46, 0.2]} radius={0.03} finish="dark" name="pedestal" />
        <Beam from={[0, SEAT - 0.115, -0.36]} to={[0, SEAT - 0.115, 0.2]} w={0.1} d={0.06} face={[0, 1, 0]} />
        <Block at={[0, SEAT - 0.08, -0.33]} size={[0.14, 0.06, 0.12]} finish="dark" name="slide" />
        <Tube from={[0.06, SEAT - 0.08, -0.33]} to={[0.13, SEAT - 0.08, -0.33]} r={0.016} finish="red" solid="ignore" />
        <Beam from={[0, SEAT - 0.09, -0.34]} to={[0, SEAT + 0.45, -0.425]} w={0.07} d={0.05} />
        <FloorBar from={[0, -0.5]} to={[0, 0.46]} w={0.09} />
        <FloorBar from={[-0.38, 0.46]} to={[0.38, 0.46]} />
        <FloorBar from={[-0.72, -0.46]} to={[0.36, -0.46]} />
        <SeatGrips y={SEAT} z={0} />
        {/* pivot bracket on the near side */}
        <Beam from={[0.03, SEAT - 0.115, 0.12]} to={[X - 0.03, SEAT - 0.115, 0.12]} w={0.06} d={0.05} />
        <Beam from={[X - 0.04, SEAT - 0.14, 0.11]} to={at(X - 0.04, KNEE)} w={0.035} d={0.08} />
        {/* the hold-down pad: folds over from a hinge on the far side */}
        <Beam from={[-0.03, SEAT - 0.115, CLAMP[2]]} to={[HINGE[0], SEAT - 0.115, CLAMP[2]]} w={0.05} d={0.05} />
        <Beam from={[HINGE[0], SEAT - 0.14, CLAMP[2]]} to={[HINGE[0], HINGE[1] - 0.02, CLAMP[2]]} w={0.05} d={0.06} />
        <Pivot at={HINGE} axis={[0, 0, 1]} r={0.035} width={0.09} />
        <Swing pivot={HINGE} axis={[0, 0, 1]} angle={() => w.folded}>
          <Beam from={[HINGE[0], HINGE[1] + 0.045, HINGE[2]]} to={[0.14, HINGE[1] + 0.045, HINGE[2]]} w={0.045} d={0.04} finish="accent" />
          <Beam from={HINGE} to={[HINGE[0], HINGE[1] + 0.06, HINGE[2]]} w={0.045} d={0.045} finish="accent" />
          <Cushion at={CLAMP} normal={[0, -1, 0]} long={[1, 0, 0]} size={[0.17, 0.42]} thick={0.08} name="thigh pad" />
          <Tube from={[0.14, HINGE[1] + 0.045, HINGE[2]]} to={[0.24, HINGE[1] + 0.045, HINGE[2]]} r={0.018} finish="touch" solid="ignore" />
        </Swing>
        <Swing pivot={KNEE} angle={turn}>
          <Pivot at={at(X, KNEE)} r={0.055} width={0.08} />
          {/* selector disc with its row of holes, and the spring pin that holds the lever on it */}
          <Tube from={at(X + 0.034, KNEE)} to={at(X + 0.046, KNEE)} r={0.12} finish="steel" solid="ignore" segments={44} />
          {Array.from({ length: 8 }, (_, i) => <Tube key={i} from={at(X + 0.044, hole(i))} to={at(X + 0.0475, hole(i))} r={0.009} finish="dark" solid="ignore" segments={12} />)}
          <Tube from={at(X + 0.03, pin)} to={at(X + 0.105, pin)} r={0.013} finish="red" solid="ignore" />
          <Beam from={at(X + 0.064, KNEE)} to={at(X + 0.064, arm)} w={0.03} d={0.055} finish="accent" />
          <Beam from={at(X + 0.064, addScaled(arm, down(THIGH - w.start), -0.02))} to={at(X + 0.064, pad)} w={0.03} d={0.045} finish="accent" />
          <Tube from={at(X + 0.07, pad)} to={at(-0.2, pad)} r={0.013} finish="steel" />
          <Roller from={at(0.24, pad)} to={at(-0.24, pad)} r={R} />
          <Cam at={at(X + 0.01, KNEE)} r={0.075} />
        </Swing>
        <Pulley at={[X + 0.01, 0.12, KNEE[2] + rim * 1.6]} r={0.045} />
        <Beam from={[0.02, 0.055, KNEE[2] + rim * 1.6]} to={[X + 0.03, 0.055, KNEE[2] + rim * 1.6]} w={0.05} d={0.045} />
        <StackLine at={STACK} height={1.62} plates={15} lift={(k) => 0.3 * k} path={() => [[X - 0.03, 0.1, KNEE[2] + rim], [X + 0.01, 0.12, KNEE[2] + rim], [X + 0.01, KNEE[1], KNEE[2] + rim]]} />
      </>
    )
  }
}
function scaleDown(r: number): V3 { return [0, -r, 0] }

const poseOf = (w: Way) => (k: number) => ({
  hips: HIPS,
  pelvis: { pitch: LEAN },
  head: { pitch: 8 },
  legs: { flex: flexFor(THIGH, LEAN), abduct: 0, bend: bendOf(w, k), ankle: -3 },
  arms: { hand: [0.27, SEAT + 0.015, 0] as V3, axis: [0, 0, 1] as V3, palm: [-0.4, -1, 0] as V3, elbow: [0.5, -0.4, -1] as V3 },
})
const BOUNDS: readonly [V3, V3] = [[-0.74, 0, -0.58], [0.46, 1.66, 0.9]]

export const demos = [
  defineDemo({
    id: 'combo_leg_extension',
    name: { en: 'Leg extension', de: 'Beinstrecken', fr: 'Extension des jambes', ar: 'تمديد الساقين' },
    phases: ['extend', 'lower'],
    tempo: { out: 1.3, hold: 0.5, back: 2 },
    view: 58,
    bounds: BOUNDS,
    muscles: { quads: 1 },
    pose: poseOf(EXTEND),
    expect: [
      { joint: 'knee', start: [85, 110], end: [0, 15] },
      { joint: 'hip', start: [65, 90], end: [65, 90] },
    ],
    Machine: make(EXTEND),
  }),
  defineDemo({
    id: 'combo_seated_leg_curl',
    name: { en: 'Seated leg curl', de: 'Beinbeugen sitzend', fr: 'Flexion des jambes assis', ar: 'ثني الساقين جالسًا' },
    phases: ['curl', 'return'],
    tempo: { out: 1.3, hold: 0.45, back: 2.1 },
    view: 58,
    bounds: BOUNDS,
    muscles: { hamstrings: 1, calves: 0.35 },
    pose: poseOf(CURL),
    expect: [
      { joint: 'knee', start: [5, 25], end: [90, 120] },
      { joint: 'hip', start: [65, 90], end: [65, 90] },
    ],
    Machine: make(CURL),
  }),
]
