import { Ball, Beam, FloorBar, Mat, Tube } from '../kit'
import { defineDemo, lerpN, mixV, type V3 } from '../demo'
import { At, onTrunk } from '../shared/weights'
import { feetOn } from '../shared/body'

// Wall-ball shot: a full squat with the ball under the chin, then the leg drive carries it
// through the arms to the target; it is caught on the way down straight into the next squat.
const R = 0.175
const WALL = 0.86
const TARGET = 2.72
const smooth = (x: number): number => { const c = Math.min(1, Math.max(0, x)); return c * c * (3 - 2 * c) }
/** The body finishes its drive at 0.72; the rest is the ball's flight. */
const drive = (k: number): number => Math.min(1, k / 0.72)
const flight = (k: number): number => Math.max(0, (k - 0.66) / 0.34)
const pitch = (k: number): number => lerpN(30, 3, smooth(drive(k)))
const hips = (k: number): V3 => mixV([0, 0.455, -0.23], [0, 0.937, 0.0], smooth(drive(k)))
/** Hands stay at the chest while the legs drive, then push up. */
const push = (k: number): number => smooth((drive(k) - 0.45) / 0.55)
const hand = (k: number): V3 => {
  const low = onTrunk(hips(k), pitch(k), 0.37, 0.29)
  const high = onTrunk(hips(k), pitch(k), 1.05, 0.18)
  return [lerpN(0.14, 0.15, k), lerpN(low[1], high[1], push(k)), lerpN(low[2], high[2], push(k))]
}
const held = (k: number): V3 => [0, hand(k)[1] + 0.13, hand(k)[2] + 0.06]
const ball = (k: number): V3 => {
  const f = flight(k)
  if (f <= 0) return held(k)
  const from = held(0.66)
  return [0, lerpN(from[1], TARGET, Math.sin((f * Math.PI) / 2)), lerpN(from[2], WALL - R - 0.005, f)]
}

function Machine() {
  return (
    <>
      <Mat at={[0, 0]} size={[1.2, 0.9]} />
      {/* a rig with a target plate: two uprights and the bar the plate hangs from */}
      {[-0.55, 0.55].map((x) => (
        <group key={x}>
          <Beam from={[x, 0, WALL + 0.06]} to={[x, TARGET + 0.3, WALL + 0.06]} w={0.08} d={0.08} />
          <FloorBar from={[x, WALL - 0.12]} to={[x, WALL + 0.3]} />
        </group>
      ))}
      {[TARGET - 0.27, TARGET + 0.27].map((y) => <Beam key={y} from={[-0.55, y, WALL + 0.06]} to={[0.55, y, WALL + 0.06]} w={0.06} d={0.06} face={[0, 0, 1]} />)}
      <Beam from={[0, TARGET - 0.27, WALL + 0.03]} to={[0, TARGET + 0.27, WALL + 0.03]} w={0.1} d={0.03} />
      <Tube from={[0, TARGET, WALL - 0.002]} to={[0, TARGET, WALL - 0.01]} r={0.23} finish="red" solid="ignore" />
      <Tube from={[0, TARGET, WALL - 0.004]} to={[0, TARGET, WALL - 0.014]} r={0.14} finish="touch" solid="ignore" />
      <Tube from={[0, TARGET, WALL - 0.006]} to={[0, TARGET, WALL - 0.018]} r={0.05} finish="red" solid="ignore" />
      <At at={ball}><Ball r={R} finish="pad" solid="soft" seams /></At>
    </>
  )
}

export const demos = [defineDemo({
  id: 'wall_ball_shot',
  name: { en: 'Wall-ball shot', de: 'Wall-Ball-Wurf', fr: 'Wall-ball vers la cible', ar: 'رمي الكرة على الحائط من القرفصاء' },
  phases: ['throw', 'catch'],
  tempo: { out: 1.4, hold: 0.08, back: 1.4, rest: 0.25 },
  path: false,
  view: 76,
  bounds: [[-0.7, 0, -0.65], [0.7, 3.1, 1.18]],
  muscles: { quads: 1, glutes: 0.9, front_delts: 0.8, side_delts: 0.5, triceps: 0.4 },
  pose: (k) => ({
    hips: hips(k),
    pelvis: { pitch: pitch(k) },
    head: { pitch: lerpN(-22, -22, k) },
    legs: { ...feetOn(0.2, 0.0, 16), knee: [0.3, 0, 1] },
    arms: { hand: hand(k), axis: [0.8, 0, -0.6], palm: [-0.45, 0.85, 0.25], elbow: [0.45, -1, 0.15], close: 0.2 },
  }),
  expect: [
    { joint: 'knee', start: [100, 140], end: [0, 20] },
    { joint: 'hip', start: [95, 135], end: [0, 15] },
    { joint: 'shoulder', start: [25, 65], end: [140, 180] },
    { joint: 'elbow', start: [100, 145], end: [0, 40] },
  ],
  Machine,
})]
