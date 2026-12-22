import { Beam, Bent, Both, Tube } from '../kit'
import { defineDemo, type V3 } from '../demo'
import { BoltPlate, pullUp, Wall } from '../shared/cables'

// Hanging from a bar bolted to the wall in front, overhand and a little wider than the shoulders.
// The hands stay; the body rises until the chin is over the bar.
const Y = 2.36
const HALF = 0.31
const WALL = 0.68

function Machine() {
  return (
    <>
      <Wall z={WALL} width={1.9} height={2.75} front={-1} />
      <Tube from={[-0.5, Y, 0]} to={[0.5, Y, 0]} r={0.016} finish="touch" name="bar" />
      <Both>{(s) => <group key={s}>
        {/* angled ends for the wide grip */}
        <Bent points={[[s * 0.5, Y, 0], [s * 0.56, Y, 0], [s * 0.72, Y - 0.07, -0.03]]} r={0.016} finish="touch" tension={0.3} />
        <Tube from={[s * 0.72, Y - 0.07, -0.03]} to={[s * 0.735, Y - 0.077, -0.032]} r={0.021} finish="rubber" />
        {/* wall bracket: arm, brace and plate */}
        <Beam from={[s * 0.5, Y, WALL - 0.01]} to={[s * 0.5, Y, -0.03]} w={0.05} d={0.05} face={[0, 1, 0]} />
        <Beam from={[s * 0.5, Y - 0.42, WALL - 0.02]} to={[s * 0.5, Y - 0.02, 0.16]} w={0.04} d={0.04} />
        <BoltPlate at={[s * 0.5, Y - 0.2, WALL - 0.007]} normal={[0, 0, -1]} size={[0.12, 0.62]} />
        {/* parallel grips on the cross-bar behind */}
        <Bent points={[[s * 0.12, Y, 0.46], [s * 0.12, Y, 0.35], [s * 0.12, Y + 0.005, 0.25]] as V3[]} r={0.015} finish="touch" />
        <Tube from={[s * 0.12, Y + 0.005, 0.25]} to={[s * 0.12, Y + 0.005, 0.238]} r={0.02} finish="rubber" />
      </group>}</Both>
      <Beam from={[-0.5, Y, 0.46]} to={[0.5, Y, 0.46]} w={0.05} d={0.05} face={[0, 1, 0]} />
    </>
  )
}

export const demos = [defineDemo({
  id: 'pull_up',
  name: { en: 'Pull-up', de: 'Klimmzug', fr: 'Traction', ar: 'العقلة' },
  phases: ['pull', 'lower'],
  tempo: { out: 1.4, hold: 0.35, back: 2.1, rest: 0.45 },
  view: 142,
  elevation: 6,
  bounds: [[-0.95, 0, -0.35], [0.95, 2.78, 0.76]],
  muscles: { lats: 1, biceps: 0.75, mid_back: 0.6, rear_delts: 0.35, forearms: 0.5, abs: 0.3 },
  pose: (k) => pullUp([Y, 0], HALF, k),
  expect: [
    { joint: 'elbow', start: [0, 30], end: [115, 148] },
    { joint: 'shoulder', start: [150, 180], end: [10, 50] },
    { joint: 'blades_up', start: [2, 5], end: [-3, 0] },
    { joint: 'trunk', start: [-12, 6], end: [-25, -2] },
    { joint: 'knee', start: [0, 25], end: [0, 30] },
  ],
  Machine,
})]
