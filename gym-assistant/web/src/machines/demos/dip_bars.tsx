import { Beam, Bent, Both, FloorBar, Tube } from '../kit'
import { defineDemo, type V3 } from '../demo'
import { dip } from '../shared/cables'

// Between two parallel bars, hands fixed beside the hips. The body sinks, leaning slightly
// forward, until the upper arms are level with the floor, and is pressed up to straight arms.
const Y = 1.16
const HALF = 0.275

function Machine() {
  return (
    <>
      <Both>{(s) => <group key={s}>
        {/* one bent tube: up, along, and down again */}
        <Bent points={[[s * 0.4, 0.06, -0.36], [s * 0.35, Y - 0.12, -0.36], [s * HALF, Y, -0.34], [s * HALF, Y, -0.2], [s * HALF, Y, 0.26]] as V3[]} r={0.024} />
        <Bent points={[[s * 0.4, 0.06, 0.38], [s * 0.35, Y - 0.12, 0.38], [s * HALF, Y - 0.03, 0.31], [s * HALF, Y, 0.24]] as V3[]} r={0.024} />
        <Tube from={[s * HALF, Y, -0.2]} to={[s * HALF, Y, 0.2]} r={0.0255} finish="touch" name="handle" />
        <Tube from={[s * HALF, Y, -0.212]} to={[s * HALF, Y, -0.2]} r={0.031} finish="steel" />
        <Tube from={[s * HALF, Y, 0.2]} to={[s * HALF, Y, 0.212]} r={0.031} finish="steel" />
        <FloorBar from={[s * 0.4, -0.52]} to={[s * 0.4, 0.52]} />
        <Beam from={[s * 0.385, 0.42, -0.36]} to={[s * 0.385, 0.42, 0.38]} w={0.045} d={0.045} face={[0, 1, 0]} />
      </group>}</Both>
      <Beam from={[-0.385, 0.42, 0.38]} to={[0.385, 0.42, 0.38]} w={0.05} d={0.05} face={[0, 1, 0]} />
      <FloorBar from={[-0.4, 0.38]} to={[0.4, 0.38]} />
    </>
  )
}

export const demos = [defineDemo({
  id: 'dip',
  name: { en: 'Dip', de: 'Dips', fr: 'Dips', ar: 'الغطس على المتوازي' },
  phases: ['lower', 'press'],
  tempo: { out: 1.8, hold: 0.25, back: 1.3, rest: 0.45 },
  view: 58,
  bounds: [[-0.55, 0, -0.75], [0.55, 2.16, 0.65]],
  muscles: { chest: 0.9, triceps: 1, front_delts: 0.7, abs: 0.25, mid_back: 0.2 },
  pose: (k) => dip(Y, HALF, 0, k),
  expect: [
    { joint: 'elbow', start: [0, 25], end: [80, 112] },
    { joint: 'shoulder', start: [0, 25], end: [50, 85] },
    { joint: 'blades_up', start: [-3, 0], end: [1, 3] },
    { joint: 'trunk', start: [0, 15], end: [15, 38] },
  ],
  Machine,
})]
