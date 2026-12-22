import { Both, Carry, Handle, Tube } from '../kit'
import { defineDemo, opposite, type V3 } from '../demo'
import { Disc, onBall, SpringCollar, step, Track } from '../shared/weights'

// Farmer's walk: tall, shoulders back, arms straight, short quick steps, the handles steady.
// Walking on the spot, the floor running back underneath.
const CYCLE = 1.25
const STANCE = 0.62
const FRONT = 0.22
const BACK = -0.3
const TRAVEL = (FRONT - BACK) / STANCE
const X = 0.365
const bob = (t: number): number => 0.012 * Math.cos(4 * Math.PI * (t - 0.3))
const hand = (s: number, t: number): V3 => [s * X, 0.763 + bob(t), 0]

function leg(s: 1 | -1, t: number) {
  const f = step(t, FRONT, BACK, STANCE, 0.09, 28)
  return { ...onBall(s * 0.12, f.y, f.z + 0.07, f.heel, s * 0.08), knee: [s * 0.08, 0.1, 1] as V3 }
}

/** The long bar with its grip raised on two uprights and a plate at each end. Origin at the grip. */
function Implement() {
  const y = -0.165
  return (
    <group>
      <Tube from={[0, y, -0.34]} to={[0, y, 0.34]} r={0.032} finish="accent" />
      {[1, -1].map((s) => (
        <group key={s}>
          <Tube from={[0, y, s * 0.11]} to={[0, 0, s * 0.11]} r={0.02} finish="accent" solid="ignore" />
          <Tube from={[0, y, s * 0.34]} to={[0, y, s * 0.6]} r={0.025} finish="steel" />
          <Tube from={[0, y, s * 0.34]} to={[0, y, s * 0.365]} r={0.045} finish="steel" />
          <Disc at={[0, y, s * 0.395]} dir={[0, 0, 1]} r={0.2} thick={0.05} />
          <Disc at={[0, y, s * 0.45]} dir={[0, 0, 1]} r={0.165} thick={0.045} />
          <group position={[0, y, 0]} rotation={[0, Math.PI / 2, 0]}><SpringCollar x={s * 0.49} /></group>
        </group>
      ))}
      <Handle from={[0, 0, -0.12]} to={[0, 0, 0.12]} />
    </group>
  )
}

function Machine() {
  return (
    <>
      <Track width={1.2} from={-1.2} to={1.2} spacing={TRAVEL / 2} travel={TRAVEL} />
      <Both>{(s) => <Carry key={s} at={(_, t) => hand(s, t)}><Implement /></Carry>}</Both>
    </>
  )
}

export const demos = [defineDemo({
  id: 'farmers_walk',
  name: { en: "Farmer's walk", de: 'Farmer’s Walk (Kofferträgergang)', fr: 'Marche du fermier', ar: 'مشية المزارع' },
  phases: ['walk'],
  cycle: CYCLE,
  view: 40,
  path: false,
  bounds: [[-0.65, 0, -1.2], [0.65, 1.75, 1.2]],
  muscles: { forearms: 1, upper_traps: 0.9, abs: 0.7, quads: 0.4, glutes: 0.4, calves: 0.3 },
  pose: (_, t) => ({
    hips: [0.018 * Math.sin(2 * Math.PI * t), 0.905 + bob(t), -0.005],
    head: { pitch: 2 },
    girdle: { back: 0.012 },
    legs: { left: leg(1, t), right: leg(-1, opposite(t)) },
    arms: { hand: hand(1, t), axis: [0, 0, 1], palm: [-1, 0, 0], elbow: [0.3, -0.2, -1] },
  }),
  expect: [
    { joint: 'hip', start: [10, 40], end: [-20, 15] },
    { joint: 'elbow', start: [0, 35], end: [0, 35] },
    { joint: 'trunk', start: [-5, 6], end: [-5, 6] },
  ],
  Machine,
})]
