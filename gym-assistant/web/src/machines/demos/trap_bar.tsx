import { Bent, Both, Handle, Tube } from '../kit'
import { defineDemo, lerpN, type V3 } from '../demo'
import { At, hipsUnder, Loaded, PlateTree, Platform } from '../shared/weights'
import { feetOn } from '../shared/body'

// Standing inside the hexagon, holding the raised side handles with the palms facing in.
// Hips and shoulders rise together as the legs push the floor away.
const pitch = (k: number): number => lerpN(46, 3, k)
const hand = (k: number): V3 => [0.33, lerpN(0.33, 0.766, k), 0]
const hips = (k: number): V3 => hipsUnder([0, hand(k)[1] + lerpN(0.618, 0.632, k), 0.025], pitch(k))
/** The frame hangs this far under the handles; its plates then start on the floor. */
const DROP = 0.105

function TrapBar() {
  const y = -DROP
  return (
    <group>
      <Bent points={[[0.36, y, 0.14], [0.19, y, 0.43], [-0.19, y, 0.43], [-0.36, y, 0.14], [-0.36, y, -0.14], [-0.19, y, -0.43], [0.19, y, -0.43], [0.36, y, -0.14]]} closed r={0.024} finish="accent" tension={0.04} segments={240} />
      <Both>{(s) => <group key={s}>
        {[-0.095, 0.095].map((z) => <Tube key={z} from={[s * 0.345, y, z]} to={[s * 0.33, 0, z]} r={0.016} finish="accent" solid="ignore" />)}
        <Handle from={[s * 0.33, 0, -0.095]} to={[s * 0.33, 0, 0.095]} />
        <Tube from={[s * 0.36, y, 0]} to={[s * 0.43, y, 0]} r={0.042} finish="steel" />
        <Tube from={[s * 0.43, y, 0]} to={[s * 0.72, y, 0]} r={0.025} finish="steel" />
      </group>}</Both>
      <group position={[0, y, 0]}><Loaded from={0.435} count={2} r={0.22} thick={0.045} /></group>
    </group>
  )
}

function Machine() {
  return (
    <>
      <Platform width={2.3} depth={1.5} />
      <PlateTree at={[-1.1, -0.5]} />
      <At at={(k) => [0, hand(k)[1], 0]}><TrapBar /></At>
    </>
  )
}

export const demos = [defineDemo({
  id: 'trap_bar_deadlift',
  name: { en: 'Trap-bar deadlift', de: 'Kreuzheben mit der Trap-Bar', fr: 'Soulevé de terre à la trap bar', ar: 'الرفعة المميتة بالبار السداسي' },
  phases: ['lift', 'lower'],
  tempo: { out: 1.3, hold: 0.35, back: 1.6, rest: 0.4 },
  view: 62,
  elevation: 16,
  bounds: [[-1.4, 0, -0.85], [0.8, 1.75, 0.6]],
  muscles: { quads: 1, glutes: 1, hamstrings: 0.7, upper_traps: 0.5, mid_back: 0.4 },
  pose: (k) => ({
    hips: hips(k),
    pelvis: { pitch: pitch(k) },
    head: { pitch: lerpN(-20, 0, k) },
    legs: { ...feetOn(0.14, -0.02, 10), knee: [0.2, 0, 1] },
    arms: { hand: hand(k), axis: [0, 0, 1], palm: [-1, 0, 0], elbow: [0.3, -0.3, -1] },
  }),
  expect: [
    { joint: 'knee', start: [65, 100], end: [0, 15] },
    { joint: 'hip', start: [85, 120], end: [0, 15] },
    { joint: 'elbow', start: [0, 35], end: [0, 35] },
  ],
  Machine,
})]
