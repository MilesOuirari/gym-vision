import { defineDemo, jointsOf, lerpN, mixV, type V3, type DemoPose } from '../demo'
import { Block, Shift, Tube } from '../kit'
import { add, addScaled } from '../../three/vec'
import { Gloves, GUARD, knock, smooth, stance, stanceFeet } from '../shared/functional'

// The rear-leg roundhouse: the supporting foot pivots so the hips can turn over, the trunk leans
// away, and the shin meets the pad. The hands stay up.
const TEMPO = { out: 0.8, hold: 0.12, back: 0.8, rest: 0.9 }
const SECONDS = 2.62
const HIT = 0.77 / SECONDS
// shield: centre of its face, turned to meet the shin coming round from the figure's right
const PAD: V3 = [0.11, 1.0, 0.87]
const N: V3 = [-0.95, 0, -0.3]
const ALONG: V3 = [-0.3, 0, 0.95]

function Machine() {
  const back = addScaled(PAD, N, -0.17)
  return (
    <>
      <Shift by={(_, t) => addScaled([0, 0, 0], N, -0.05 * knock(t, HIT, SECONDS, 1.4))}>
        <Block at={addScaled(PAD, N, -0.07)} size={[0.32, 0.58, 0.14]} rot={[0, -107.5, 0]} radius={0.065} finish="red" solid="soft" name="shield" />
        <Block at={addScaled(PAD, N, -0.004)} size={[0.24, 0.09, 0.012]} rot={[0, -107.5, 0]} radius={0.005} finish="touch" solid="ignore" />
        {[1, -1].map((s) => {
          const c = addScaled(addScaled(PAD, ALONG, s * 0.085), N, -0.14)
          return (
            <group key={s}>
              <Tube from={add(c, [0, -0.09, 0])} to={addScaled(add(c, [0, -0.06, 0]), N, -0.05)} r={0.012} finish="dark" solid="ignore" />
              <Tube from={add(c, [0, 0.09, 0])} to={addScaled(add(c, [0, 0.06, 0]), N, -0.05)} r={0.012} finish="dark" solid="ignore" />
              <Tube from={addScaled(add(c, [0, -0.06, 0]), N, -0.05)} to={addScaled(add(c, [0, 0.06, 0]), N, -0.05)} r={0.018} finish="touch" solid="ignore" />
            </group>
          )
        })}
      </Shift>
      <Tube from={[back[0], 0.99, back[2]]} to={addScaled([back[0], 0.99, back[2]], N, -0.1)} r={0.025} finish="steel" />
      <Tube from={addScaled([back[0], 0.05, back[2]], N, -0.1)} to={addScaled([back[0], 1.02, back[2]], N, -0.1)} r={0.035} />
      <Tube from={addScaled([back[0], 0.025, back[2]], N, -0.12)} to={addScaled([back[0], 0.06, back[2]], N, -0.12)} r={0.27} finish="iron" solid="ignore" segments={40} />
      <Gloves />
    </>
  )
}

export const demos = [defineDemo({
  id: 'roundhouse',
  name: { en: 'Roundhouse kick', de: 'Roundhouse-Kick', fr: 'Coup de pied circulaire', ar: 'ركلة دائرية' },
  tempo: TEMPO,
  phases: ['swing', 'return'],
  view: 250,
  elevation: 14,
  bounds: [[-0.8, 0, -0.6], [0.8, 1.85, 1.35]],
  muscles: { glutes: 1, quads: 0.8, abs: 0.9, abductors: 0.6, calves: 0.4 },
  pose: (k) => {
    const feet = stanceFeet()
    const e = smooth(k)
    const p = stance(-30 + 112 * e, { hips: mixV([0, 0.875, 0.02], [0.08, 0.93, 0.14], e), chest: -4 - 4 * e })
    // the supporting foot pivots on its ball until the heel points at the target
    const turn = (-15 + 145 * e) * (Math.PI / 180)
    const knee = (-15 + 120 * e) * (Math.PI / 180)
    const rise = 0.22 * e
    const support = {
      foot: [0.14, 0, 0.26] as V3, at: 'ball' as const,
      forward: [Math.sin(turn) * Math.cos(rise), -Math.sin(rise), Math.cos(turn) * Math.cos(rise)] as V3,
      up: [Math.sin(turn) * Math.sin(rise), Math.cos(rise), Math.cos(turn) * Math.sin(rise)] as V3,
      knee: [Math.sin(knee), 0.2, Math.cos(knee)] as V3,
    }
    // the kicking foot goes out to the side of the body, knee leading, then across into the pad
    const a: V3 = [-0.2, 0, -0.14]
    const via: V3 = [-0.72, 0.6, 0.35]
    const b: V3 = [-0.02, 0.98, 1.13]
    const foot = mixV(mixV(a, via, k), mixV(via, b, k), k)
    const body: DemoPose = {
      ...p,
      pelvis: { yaw: p.pelvis?.yaw, pitch: 3 - 6 * e, roll: 26 * e },
      spine: { yaw: p.spine?.yaw, pitch: 8 - 4 * e, roll: 8 * e },
      head: { yaw: -(p.pelvis?.yaw ?? 0) * 0.7, pitch: 4 + 12 * e },
      legs: {
        left: support,
        right: {
          foot, at: 'mid',
          up: mixV(feet.right.up ?? [0, 1, 0], [0.92, 0.38, 0.05], e),
          forward: mixV(feet.right.forward ?? [0, 0, 1], [-0.1, -0.15, 0.98], e),
          knee: mixV(mixV([-0.75, 0.15, 0.65], [0, 0.6, 0.8], k), mixV([0, 0.6, 0.8], [0.9, 0.3, 0.2], k), k),
        },
      },
    }
    // the lead glove stays at the chin as the body turns and leans; the kicking-side arm swings
    // down and back as a counterbalance
    const q = jointsOf(body)
    return {
      ...body,
      arms: {
        left: { hand: mixV(GUARD.left, add(q.nose, [0.09, -0.11, 0.07]), e), axis: [0, 1, 0], palm: [-1, 0, 0], elbow: [0.3, -1, 0], curl: 'fist' },
        right: { flex: lerpN(42, -52, e), abduct: lerpN(4, 2, e), rotate: lerpN(25, 0, e), bend: lerpN(135, 15, e), palm: [1, 0, 0], axis: [0, 1, 0], curl: 'fist' },
      },
    }
  },
  expect: [
    { joint: 'hip', side: 'right', start: [0, 30], end: [50, 95] },
    { joint: 'knee', side: 'right', start: [10, 55], end: [0, 45] },
    { joint: 'hip_out', side: 'right', start: [-5, 25], end: [50, 90] },
  ],
  Machine,
})]
