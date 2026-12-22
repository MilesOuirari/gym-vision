import { Beam, Bent, Both, Handle, Plates, Tube } from '../kit'
import { defineDemo, opposite, type V3 } from '../demo'
import { onBall, step, Track } from '../shared/weights'

// High-handle sled push: a straight line from head to back heel, arms set, long driving steps.
// The push is on the spot; the turf runs back under the sled instead.
const CYCLE = 1.5
const FRONT = -0.02
const BACK = -0.72
const TRAVEL = (FRONT - BACK) / 0.6
const POLE: V3 = [0.28, 1.06, 0.73]

function leg(s: 1 | -1, t: number) {
  const f = step(t, FRONT, BACK, 0.6, 0.11, 30)
  // always on the ball of the foot, as in a sprint drive
  return { ...onBall(s * 0.14, f.y, f.z, 18 + f.heel), knee: [s * 0.12, 0.2, 1] as V3 }
}

/** Skis, a low frame, the plate post in the middle and two tall push poles at the back. */
function Sled() {
  const y = 0.09
  return (
    <group>
      <Both>{(s) => <group key={s}>
        <Bent points={[[s * 0.34, 0.035, 0.55], [s * 0.34, 0.03, 1.5], [s * 0.34, 0.06, 1.62], [s * 0.34, 0.13, 1.68]]} r={0.032} finish="steel" />
        <Beam from={[s * 0.3, y, 0.62]} to={[s * 0.3, y, 1.46]} w={0.06} d={0.05} face={[0, 1, 0]} />
        {[0.7, 1.36].map((z) => <Tube key={z} from={[s * 0.34, 0.04, z]} to={[s * 0.3, y, z]} r={0.022} />)}
        <Tube from={[s * POLE[0], y, POLE[2]]} to={[s * POLE[0], 1.34, POLE[2]]} r={0.024} finish="accent" />
        <Handle from={[s * POLE[0], 0.9, POLE[2]]} to={[s * POLE[0], 1.22, POLE[2]]} r={0.028} />
        <Beam from={[s * POLE[0], y, POLE[2]]} to={[s * 0.3, y, 0.66]} w={0.06} d={0.05} face={[0, 1, 0]} />
        <Tube from={[s * POLE[0], 0.55, POLE[2]]} to={[s * 0.12, y, 1.0]} r={0.018} finish="accent" />
      </group>}</Both>
      {[0.68, 1.05, 1.42].map((z) => <Beam key={z} from={[-0.3, y, z]} to={[0.3, y, z]} w={0.06} d={0.05} face={[0, 1, 0]} />)}
      <Plates at={[0, y + 0.03, 1.05]} dir={[0, 1, 0]} count={4} r={0.225} thick={0.045} />
    </group>
  )
}

function Machine() {
  return (
    <>
      <Track width={1.15} from={-1.25} to={1.95} spacing={TRAVEL / 3} travel={TRAVEL} />
      <Sled />
    </>
  )
}

export const demos = [defineDemo({
  id: 'sled_push',
  name: { en: 'Sled push', de: 'Schlittenschieben', fr: 'Poussée de traîneau', ar: 'دفع الزلاجة' },
  phases: ['drive'],
  cycle: CYCLE,
  path: false,
  view: 82,
  bounds: [[-0.65, 0, -1.25], [0.65, 1.6, 1.95]],
  muscles: { quads: 1, glutes: 1, calves: 0.8, abs: 0.4, front_delts: 0.3 },
  pose: (_, t) => ({
    hips: [0, 0.785 + 0.012 * Math.cos(4 * Math.PI * t), -0.2],
    pelvis: { pitch: 44, roll: 2 * Math.sin(2 * Math.PI * t) },
    head: { pitch: -30 },
    legs: { left: leg(1, t), right: leg(-1, opposite(t)) },
    arms: { hand: POLE, axis: [0, 1, 0], palm: [-0.4, 0, 1], elbow: [0.5, -1, -0.2] },
  }),
  expect: [
    { joint: 'knee', start: [65, 110], end: [15, 55] },
    { joint: 'trunk', start: [35, 55], end: [35, 55] },
    { joint: 'elbow', start: [0, 45], end: [0, 45] },
  ],
  Machine,
})]
