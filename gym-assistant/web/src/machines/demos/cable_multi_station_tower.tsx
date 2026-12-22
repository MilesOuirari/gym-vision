import { Beam, Block, Both, Cable, Carry, Cushion, FloorBar, FootPlate, Pulley, Roller, stackTop, Tube, WeightStack } from '../kit'
import { CONTACT, type DemoPose, defineDemo, jointsOf, lerpN, mixV, STANDING_HIP, type V3 } from '../demo'
import { add, addScaled, DEG, normalize, sub } from '../../three/vec'
import { AdjustableColumn, BAR_RING, CableBar, drawn, exitAt, forearm } from '../shared/cables'
import { feetOn, seatPad } from '../shared/body'

// Four stacks back to back on one frame, a station on every side: lat pulldown, adjustable
// pulley, low row, pushdown. Every station is written as if its user stood at the origin facing
// the stacks (+z); the frame is turned so that the station in use comes to that place.
const HEIGHT = 2.28
/** From a stack to the middle of the frame. */
const HUB = 0.36

/** Stack, its cable over the top and the pulley the station's own cable comes from. */
function Tower({ z, exit, lift, low = false }: { z: number; exit: V3; lift: (k: number) => number; low?: boolean }) {
  const top = stackTop(HEIGHT)
  return (
    <>
      <WeightStack at={[0, z]} yaw={180} height={HEIGHT} plates={16} lift={lift} />
      <Pulley at={[0, top + 0.01, z - 0.045]} r={0.045} />
      {low
        ? <>
          <Beam from={[0, 0.06, z - 0.12]} to={[0, HEIGHT, z - 0.12]} w={0.05} d={0.04} />
          <Tube from={[0, top, z - 0.09]} to={[0, 0.3, z - 0.09]} r={0.0045} finish="steel" solid="ignore" segments={8} />
          <Tube from={[0, 0.3, z - 0.09]} to={add(exit, [0, -0.02, 0.05])} r={0.0045} finish="steel" solid="ignore" segments={8} />
          {[1, -1].map((s) => <Beam key={s} from={[s * 0.025, 0.05, exit[2] + 0.045]} to={[s * 0.025, exit[1] + 0.05, exit[2] + 0.045]} w={0.012} d={0.07} finish="steel" />)}
        </>
        : <>
          <Beam from={[0, HEIGHT + 0.03, z + 0.05]} to={[0, HEIGHT + 0.03, exit[2] - 0.06]} w={0.08} d={0.06} face={[0, 1, 0]} />
          <Tube from={[0, top + 0.055, z - 0.045]} to={[0, top + 0.055, exit[2] + 0.045]} r={0.0045} finish="steel" solid="ignore" segments={8} />
          {[1, -1].map((s) => <Beam key={s} from={[s * 0.025, HEIGHT + 0.02, exit[2] + 0.045]} to={[s * 0.025, exit[1] - 0.02, exit[2] + 0.045]} w={0.012} d={0.06} finish="steel" />)}
        </>}
      <Pulley at={add(exit, [0, 0, 0.045])} r={0.045} />
    </>
  )
}

// ---- lat pulldown
const PD_Z = 0.92
const PD_EXIT: V3 = [0, 2.16, 0.24]
const PD_HIPS: V3 = [0, 0.535, 0]
const pdPitch = (k: number): number => lerpN(-4, -13, k)
const pdBar = (k: number): V3 => [0, lerpN(1.595, 1.085, k), lerpN(0.2, 0.185, k)]
const BENT = 0.055
const upTo = (p: V3, exit: V3): V3 => normalize(sub(exit, p))

function Pulldown({ on }: { on: boolean }) {
  const bar = (k: number): V3 => (on ? pdBar(k) : [0, 1.93, PD_EXIT[2]])
  const end = (k: number): V3 => addScaled(bar(k), upTo(bar(k), PD_EXIT), BAR_RING)
  const roller = PD_HIPS[1] + 0.112 + 0.055
  return (
    <>
      <Tower z={PD_Z} exit={PD_EXIT} lift={(k) => drawn(PD_EXIT, end(0), end(k), 1)} />
      <Cable path={(k) => [PD_EXIT, end(k)]} />
      <CableBar at={bar} up={(k) => upTo(bar(k), PD_EXIT)} width={1.08} bent={BENT} />
      <Cushion {...seatPad(PD_HIPS, 0.06)} size={[0.38, 0.36]} thick={0.07} name={on ? 'seat' : 'spare seat'} />
      <Beam from={[0, 0.05, 0.02]} to={[0, PD_HIPS[1] - 0.15, 0.02]} w={0.07} d={0.09} />
      <Beam from={[0, 0.04, -0.3]} to={[0, 0.04, PD_Z]} w={0.08} d={0.06} face={[0, 1, 0]} />
      <FloorBar from={[-0.3, -0.28]} to={[0.3, -0.28]} />
      {/* thigh pads on their adjustable post */}
      <Beam from={[0, 0.05, 0.4]} to={[0, roller + 0.02, 0.4]} w={0.05} d={0.05} />
      <Beam from={[0, roller, 0.42]} to={[0, roller, 0.29]} w={0.05} d={0.05} face={[0, 1, 0]} finish="accent" />
      <Tube from={[0.02, roller - 0.12, 0.4]} to={[0.07, roller - 0.12, 0.4]} r={0.016} finish="red" />
      <Both>{(s) => <Roller key={s} from={[s * 0.03, roller, 0.285]} to={[s * 0.27, roller, 0.285]} r={0.055} />}</Both>
    </>
  )
}
const pdPose = (k: number): DemoPose => ({
  hips: PD_HIPS,
  pelvis: { pitch: pdPitch(k) },
  girdle: { up: lerpN(0.03, -0.015, k), back: lerpN(0, 0.02, k) },
  head: { pitch: lerpN(-10, 4, k) },
  arms: { hand: add(pdBar(k), [0.46, -BENT * 0.38, 0]), axis: [1, -0.42, 0], palm: [0, 0, 1], elbow: [0.75, -1, lerpN(0.25, 0.02, k)] },
  legs: feetOn(0.17, 0.41, 8),
})

// ---- low row
const LR_Z = 1.42
const LR_EXIT: V3 = [0, 0.56, 1.06]
const LR_HIPS: V3 = [0, 0.42, 0]
const lrPitch = (k: number): number => lerpN(9, -6, k)
const lrHand = (k: number): V3 => mixV([0.052, 0.735, 0.722], [0.052, 0.665, 0.2], k)
const PLATE: V3 = [0.13, 0.385, 0.905]
const PLATE_N: V3 = normalize([0, 0.3, -0.95])
const PLATE_UP: V3 = normalize([0, 0.95, 0.3])

/** Close-grip V handle: two parallel grips joined in one ring. `along` points to the pulley. */
function VHandle({ at, to }: { at: (k: number) => V3; to: V3 }) {
  return (
    <Carry at={at} along={(k) => sub(to, at(k))} front={() => [0, 1, 0]}>
      {[1, -1].map((s) => <group key={s}>
        <Tube from={[s * 0.052, 0, -0.062]} to={[s * 0.052, 0, 0.062]} r={0.016} finish="touch" solid="ignore" name="handle" />
        {[1, -1].map((e) => <Tube key={e} from={[s * 0.052, 0, e * 0.066]} to={[0, 0.13, 0]} r={0.008} finish="steel" solid="ignore" />)}
      </group>)}
      <Tube from={[0, 0.12, 0]} to={[0, 0.17, 0]} r={0.012} finish="steel" solid="ignore" />
    </Carry>
  )
}
function LowRow({ on }: { on: boolean }) {
  const at = (k: number): V3 => (on ? [0, lrHand(k)[1], lrHand(k)[2]] : [0, 0.6, 0.86])
  const end = (k: number): V3 => addScaled(at(k), upTo(at(k), LR_EXIT), 0.17)
  return (
    <>
      <Tower z={LR_Z} exit={LR_EXIT} low lift={(k) => drawn(LR_EXIT, end(0), end(k), 1)} />
      <Cable path={(k) => [LR_EXIT, end(k)]} />
      <VHandle at={at} to={LR_EXIT} />
      <Cushion at={[0, LR_HIPS[1] - CONTACT.hipToSeat, 0.08]} normal={[0, 1, 0]} long={[0, 0, 1]} size={[0.34, 0.72]} thick={0.07} name={on ? 'seat' : 'spare seat'} />
      <Beam from={[0, 0.235, -0.24]} to={[0, 0.235, 0.6]} w={0.08} d={0.06} face={[0, 1, 0]} />
      <Beam from={[0, 0.235, 0.58]} to={[0, 0.08, 0.86]} w={0.08} d={0.06} face={[0, 1, 0]} />
      <Beam from={[0, 0.04, 0.8]} to={[0, 0.04, LR_Z]} w={0.08} d={0.06} face={[0, 1, 0]} />
      <Beam from={[0, 0.05, -0.18]} to={[0, 0.22, -0.18]} w={0.07} d={0.07} />
      <FloorBar from={[-0.26, -0.18]} to={[0.26, -0.18]} />
      <Both>{(s) => <group key={s}>
        <FootPlate at={[s * PLATE[0], PLATE[1], PLATE[2]]} normal={PLATE_N} long={PLATE_UP} size={[0.15, 0.32]} />
        <Beam from={[s * 0.03, 0.2, 0.96]} to={[s * PLATE[0], PLATE[1] - 0.05, PLATE[2] + 0.03]} w={0.04} d={0.04} />
      </group>}</Both>
      <Beam from={[0, 0.04, 0.97]} to={[0, 0.24, 0.97]} w={0.07} d={0.05} />
    </>
  )
}
const lrPose = (k: number): DemoPose => ({
  hips: LR_HIPS,
  pelvis: { pitch: lrPitch(k) },
  girdle: { back: lerpN(-0.02, 0.03, k) },
  head: { pitch: lerpN(-6, 4, k) },
  arms: { hand: lrHand(k), axis: [0.12, 1, 0.1], palm: [-1, 0, 0], elbow: [lerpN(0.3, 0.45, k), -0.75, -1] },
  legs: { foot: [PLATE[0], PLATE[1], PLATE[2]], up: PLATE_N, forward: PLATE_UP, knee: [0.12, 1, 0] },
})

// ---- pushdown
const TP_Z = 1.0
const TP_EXIT: V3 = [0, 2.08, 0.42]
const tpBody: DemoPose = {
  hips: [0, STANDING_HIP - 0.012, -0.03], pelvis: { pitch: 9 }, head: { pitch: -4 },
  legs: { ...feetOn(0.14, 0.045, 12), knee: [0.15, 0, 1] },
}
const tpShoulder = jointsOf(tpBody).left_shoulder as V3
const tp = (k: number) => forearm(tpShoulder, 8, 2, lerpN(102, 9, k), -1, 0.19)
function Pushdown({ on }: { on: boolean }) {
  const bar = (k: number): V3 => (on ? [0, tp(k).hand[1], tp(k).hand[2]] : [0, 1.75, TP_EXIT[2]])
  const end = (k: number): V3 => addScaled(bar(k), upTo(bar(k), TP_EXIT), BAR_RING)
  return (
    <>
      <Tower z={TP_Z} exit={TP_EXIT} lift={(k) => drawn(TP_EXIT, end(0), end(k), 1)} />
      <Cable path={(k) => [TP_EXIT, end(k)]} />
      <CableBar at={bar} up={(k) => upTo(bar(k), TP_EXIT)} width={0.48} />
      <Beam from={[0, 0.04, 0.5]} to={[0, 0.04, TP_Z]} w={0.08} d={0.06} face={[0, 1, 0]} />
      <FloorBar from={[-0.28, 0.52]} to={[0.28, 0.52]} />
    </>
  )
}

// ---- adjustable pulley, waiting for the next person
const AD_Z = 0.9
function Adjustable() {
  const exit = exitAt([0, AD_Z], 180, 1.1)
  return (
    <>
      <AdjustableColumn at={[0, AD_Z]} yaw={180} pulley={1.1} height={HEIGHT} lift={() => 0} />
      <Tube from={add(exit, [-0.06, -0.24, 0])} to={add(exit, [0.06, -0.24, 0])} r={0.016} finish="touch" solid="ignore" />
      <Cable path={() => [add(exit, [-0.06, -0.24, 0]), add(exit, [0, -0.12, 0]), add(exit, [0.06, -0.24, 0])]} r={0.007} finish="belt" />
    </>
  )
}

const STATIONS = [
  { middle: PD_Z + HUB, Part: Pulldown }, { middle: AD_Z + HUB, Part: Adjustable },
  { middle: LR_Z + HUB, Part: LowRow }, { middle: TP_Z + HUB, Part: Pushdown },
] as const

function Jungle({ use }: { use: 0 | 2 | 3 }) {
  return (
    <group position={[0, 0, STATIONS[use].middle]}>
      {STATIONS.map(({ middle, Part }, i) => (
        <group key={i} rotation={[0, (i - use) * 90 * DEG, 0]}>
          <group position={[0, 0, -middle]}><Part on={i === use} /></group>
          {/* ties to the neighbouring towers */}
          {[HEIGHT, 0.04].map((y) => <Beam key={y} from={[0.17, y, -HUB]} to={[HUB, y, -0.17]} w={0.06} d={0.06} face={[0, 1, 0]} />)}
        </group>
      ))}
      <Beam from={[0, 0, 0]} to={[0, HEIGHT + 0.03, 0]} w={0.1} d={0.1} />
      <Beam from={[-HUB - 0.05, HEIGHT + 0.03, 0]} to={[HUB + 0.05, HEIGHT + 0.03, 0]} w={0.08} d={0.06} face={[0, 1, 0]} />
      <Beam from={[0, HEIGHT + 0.03, -HUB - 0.05]} to={[0, HEIGHT + 0.03, HUB + 0.05]} w={0.08} d={0.06} face={[0, 1, 0]} />
      <Block at={[0, HEIGHT + 0.065, 0]} size={[0.2, 0.012, 0.2]} finish="accent" solid="ignore" />
    </group>
  )
}

export const demos = [
  defineDemo({
    id: 'lat_pulldown',
    name: { en: 'Lat pulldown', de: 'Latzug', fr: 'Tirage vertical', ar: 'سحب الظهر العلوي' },
    phases: ['pull', 'return'],
    view: 136,
    elevation: 12,
    bounds: [[-1.05, 0.05, -0.25], [1.05, 2.3, 2.6]],
    muscles: { lats: 1, mid_back: 0.6, biceps: 0.6, rear_delts: 0.4, forearms: 0.3 },
    pose: pdPose,
    expect: [
      { joint: 'elbow', start: [0, 30], end: [85, 128] },
      { joint: 'shoulder', start: [135, 175], end: [25, 65] },
      { joint: 'blades_up', start: [2, 5], end: [-3, 0] },
      { joint: 'trunk', start: [-10, 6], end: [-22, -5] },
      { joint: 'knee', start: [70, 110], end: [70, 110] },
    ],
    Machine: () => <Jungle use={0} />,
  }),
  defineDemo({
    id: 'low_row',
    name: { en: 'Seated low row', de: 'Rudern sitzend am Kabel', fr: 'Tirage horizontal assis', ar: 'السحب الأرضي جالسًا' },
    phases: ['pull', 'return'],
    view: 124,
    elevation: 12,
    bounds: [[-1.05, 0.05, -0.3], [1.05, 2.3, 2.7]],
    muscles: { mid_back: 1, lats: 0.8, biceps: 0.6, rear_delts: 0.5, forearms: 0.3, lower_back: 0.3 },
    pose: lrPose,
    expect: [
      { joint: 'elbow', start: [0, 30], end: [80, 125] },
      { joint: 'shoulder', start: [55, 95], end: [5, 45] },
      { joint: 'blades_back', start: [-4, -1], end: [2, 4] },
      { joint: 'trunk', start: [2, 22], end: [-12, 6] },
      { joint: 'knee', start: [15, 50], end: [15, 50] },
    ],
    Machine: () => <Jungle use={2} />,
  }),
  defineDemo({
    id: 'triceps_pushdown',
    name: { en: 'Triceps pushdown', de: 'Trizepsdrücken am Kabel', fr: 'Extension des triceps à la poulie', ar: 'ضغط الترايسبس بالكابل' },
    phases: ['push', 'return'],
    view: 112,
    elevation: 12,
    bounds: [[-1.4, 0.05, -0.3], [1.4, 2.3, 2.2]],
    muscles: { triceps: 1, forearms: 0.25, abs: 0.2 },
    pose: (k) => { const f = tp(k); return { ...tpBody, arms: { hand: f.hand, axis: [1, 0, 0], palm: f.palm, elbow: sub(f.elbow, tpShoulder) } } },
    expect: [
      { joint: 'elbow', start: [85, 120], end: [0, 25] },
      { joint: 'shoulder', start: [5, 30], end: [5, 30] },
      { joint: 'trunk', start: [3, 20], end: [3, 20] },
    ],
    Machine: () => <Jungle use={3} />,
  }),
]
