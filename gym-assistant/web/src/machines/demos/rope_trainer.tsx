import { Beam, Bent, Block, Both, Console, Cushion, FloorBar, FootPlate, Tube } from '../kit'
import { defineDemo, type HandOn, type V3 } from '../demo'
import { seatPad } from '../shared/body'
import { armsApart, loopPath, Riders, Ring } from '../shared/cardio'

const HIPS: V3 = [0, 0.58, -0.12]
const PITCH = -4
// The rope: an endless loop over a wheel at the top and the resistance drum below; the front run comes down.
const ROPE_Z = 0.195
const TOP: V3 = [0, 2.08, ROPE_Z + 0.13]
const DRUM: V3 = [0, 0.34, ROPE_Z + 0.13]
const RW = 0.13
const pts: [number, number][] = []
for (let i = 0; i < 60; i++) pts.push([TOP[1] + ((DRUM[1] - TOP[1]) * i) / 60, ROPE_Z])
for (let i = 0; i < 20; i++) { const a = (i / 20) * Math.PI; pts.push([DRUM[1] - Math.sin(a) * RW, DRUM[2] - Math.cos(a) * RW]) }
for (let i = 0; i < 60; i++) pts.push([DRUM[1] + ((TOP[1] - DRUM[1]) * i) / 60, ROPE_Z + 2 * RW])
for (let i = 0; i < 20; i++) { const a = (i / 20) * Math.PI; pts.push([TOP[1] + Math.sin(a) * RW, TOP[2] + Math.cos(a) * RW]) }
const PATH = loopPath(pts, -1)
const MARKS = 44
const TRAVEL = (PATH.length / MARKS) * 11
const THICK = 0.019

/** Hand over hand: take the rope high, pull it down past the chest, let go, reach up round the other hand. */
const HIGH = 1.5
const HOLD = 0.57
const hand = (time: number): HandOn => {
  const t = time - Math.floor(time)
  let y = HIGH - TRAVEL * t
  let out = 0
  if (t > HOLD) {
    const u = (t - HOLD) / (1 - HOLD)
    y += TRAVEL * (u * u * u * (10 - 15 * u + 6 * u * u))
    out = Math.sin(Math.PI * u) ** 2
  }
  return { hand: [0.004 + 0.13 * out, y, ROPE_Z - 0.09 * out], axis: [0, 1, 0], palm: [-1, 0, -0.6], elbow: [0.5, -1, -0.25], r: THICK, close: 1 - 0.75 * out }
}

function Machine() {
  const back = DRUM[2] + 0.12
  return (
    <>
      <FloorBar from={[-0.32, back + 0.26]} to={[0.32, back + 0.26]} />
      <FloorBar from={[-0.32, -0.5]} to={[0.32, -0.5]} />
      <Beam from={[0, 0.06, -0.5]} to={[0, 0.06, back + 0.26]} w={0.09} d={0.07} face={[0, 1, 0]} />
      <Both>{(s) => <group key={s}>
        <Beam from={[s * 0.1, 0.06, DRUM[2] + 0.03]} to={[s * 0.1, 2.2, DRUM[2] + 0.03]} w={0.045} d={0.09} />
        <Beam from={[s * 0.1, 0.08, back + 0.24]} to={[s * 0.1, 0.9, DRUM[2] + 0.06]} w={0.035} d={0.05} />
        <Tube from={[s * 0.02, TOP[1], TOP[2]]} to={[s * 0.1, TOP[1], TOP[2]]} r={0.022} finish="steel" solid="ignore" />
        <Tube from={[s * 0.024, TOP[1], TOP[2]]} to={[s * 0.034, TOP[1], TOP[2]]} r={RW + 0.022} finish="accent" solid="ignore" segments={44} />
        <Tube from={[s * 0.03, DRUM[1], DRUM[2]]} to={[s * 0.16, DRUM[1], DRUM[2]]} r={0.2} finish="dark" solid="ignore" segments={52} />
        <Ring at={[s * 0.16, DRUM[1], DRUM[2]]} r={0.19} tube={0.009} finish="accent" />
        <Tube from={[s * 0.16, DRUM[1], DRUM[2]]} to={[s * 0.175, DRUM[1], DRUM[2]]} r={0.05} finish="steel" solid="ignore" />
        <Beam from={[s * 0.04, 0.075, 0.16]} to={[s * 0.22, 0.12, 0.3]} w={0.05} d={0.04} face={[0, 1, 0]} />
        <FootPlate at={[s * 0.24, 0.165, 0.33]} normal={[0, 0.88, -0.47]} long={[0, 0.47, 0.88]} size={[0.13, 0.3]} />
        <Tube from={[s * 0.2, 0.12, 0.3]} to={[s * 0.24, 0.14, 0.335]} r={0.02} />
      </group>}</Both>
      <Beam from={[-0.12, 2.2, DRUM[2] + 0.03]} to={[0.12, 2.2, DRUM[2] + 0.03]} w={0.09} d={0.06} face={[0, 0, 1]} />
      {/* the thick rope, and bands on it that show it running */}
      <Bent points={pts.filter((_, i) => i % 4 === 0).map(([y, z]) => [0, y, z] as V3)} r={THICK} finish="touch" closed tension={0.5} segments={220} name="rope" />
      <Riders path={PATH} count={MARKS} travel={(t) => t * TRAVEL}>{(i) => <Tube from={[0, -0.004, -0.009]} to={[0, 0.004, 0.009]} r={THICK + 0.0016} finish={i % 11 === 0 ? 'red' : 'wood'} solid="ignore" />}</Riders>
      <Block at={[0, 1.02, DRUM[2] + 0.1]} size={[0.16, 0.12, 0.05]} radius={0.01} finish="dark" name="resistance box" />
      <Tube from={[0.1, 1.02, DRUM[2] - 0.02]} to={[0.16, 1.02, DRUM[2] - 0.02]} r={0.028} finish="red" />
      <Beam from={[-0.12, 1.66, DRUM[2] + 0.02]} to={[-0.3, 1.66, DRUM[2] - 0.02]} w={0.03} d={0.03} />
      <Console at={[-0.33, 1.66, DRUM[2] - 0.04]} normal={[0.4, 0.05, -1]} size={[0.2, 0.15]} />
      {/* seat */}
      <Beam from={[0, 0.08, -0.14]} to={[0, 0.43, -0.12]} w={0.08} d={0.08} />
      <Cushion {...seatPad(HIPS, 0.03)} size={[0.36, 0.36]} thick={0.075} name="seat" />
    </>
  )
}

export const demos = [defineDemo({
  id: 'rope_pull',
  name: { en: 'Hand-over-hand rope pull', de: 'Seilziehen Hand über Hand', fr: 'Tirage de corde main sur main', ar: 'سحب الحبل يدًا بعد يد' },
  cycle: 1.7,
  phases: ['pull'],
  view: 56,
  bounds: [[-0.45, 0, -0.56], [0.45, 2.28, 0.82]],
  muscles: { lats: 1, biceps: 0.85, forearms: 0.8, mid_back: 0.8, rear_delts: 0.5, abs: 0.4 },
  pose: (_, t) => {
    const s = Math.cos((t - 0.02) * 2 * Math.PI) // left hand high: that shoulder lifts and turns a little
    return {
      hips: HIPS,
      pelvis: { pitch: PITCH },
      spine: { yaw: -5 * s, roll: -4 * s },
      head: { pitch: -4, yaw: 3 * s },
      legs: { foot: [0.24, 0.17, 0.335], up: [0, 0.88, -0.47], forward: [0.08, 0.47, 0.88], knee: [0.3, 1, 0.6] },
      arms: armsApart(hand, t),
    }
  },
  expect: [
    { joint: 'elbow', side: 'left', start: [15, 60], end: [95, 135] },
    { joint: 'elbow', side: 'right', start: [95, 135], end: [15, 60] },
    { joint: 'shoulder', side: 'left', start: [105, 150], end: [15, 60] },
    { joint: 'trunk', start: [-12, 4], end: [-12, 4] },
  ],
  Machine,
})]
