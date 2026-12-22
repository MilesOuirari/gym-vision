import { type ReactNode, useRef } from 'react'
import type { Group } from 'three'
import { Beam, Cable, FloorBar, Mat, Tube, useDrive } from '../kit'
import { defineDemo, type V3 } from '../demo'
import { At, Disc } from '../shared/weights'
import { feetOn } from '../shared/body'

// Arms out at shoulder height: the wrists turn the bar hand over hand and the cord winds the
// plate up to it, then it is let down again under control.
const BAR: V3 = [0, 1.345, 0.59]
/** Five wrist strokes in one cycle: an odd number, so half way through they are reversed. */
const STROKES = 5
const stroke = (t: number): number => 32 * Math.cos(2 * Math.PI * STROKES * t)
const height = (t: number): number => 0.36 + 0.62 * (0.5 - 0.5 * Math.cos(2 * Math.PI * t))
const turnOf = (t: number): number => (height(t) - 0.36) / 0.024

/** The thick short handle; the stripes on its end caps show it turning. */
function Roller() {
  return (
    <group>
      <Tube from={[-0.24, 0, 0]} to={[0.24, 0, 0]} r={0.022} finish="steel" solid="ignore" />
      {[1, -1].map((s) => (
        <group key={s}>
          <Tube from={[s * 0.07, 0, 0]} to={[s * 0.22, 0, 0]} r={0.025} finish="rubber" solid="ignore" />
          <Tube from={[s * 0.24, 0, 0]} to={[s * 0.265, 0, 0]} r={0.036} finish="accent" solid="ignore" />
          <Tube from={[s * 0.268, -0.034, 0]} to={[s * 0.268, 0.034, 0]} r={0.006} finish="red" solid="ignore" />
        </group>
      ))}
    </group>
  )
}

function Machine() {
  return (
    <>
      <Mat at={[0, 0.05]} size={[1.0, 0.9]} />
      <group position={BAR}><Spin><Roller /></Spin></group>
      <Cable path={(_, t) => [[0, BAR[1] - 0.02, BAR[2] + 0.02], [0, height(t) + 0.13, BAR[2] + 0.02]]} r={0.006} finish="touch" />
      <At at={(_, t) => [0, height(t), BAR[2] + 0.02]}>
        <Disc dir={[0, 0, 1]} r={0.11} thick={0.04} />
        <Tube from={[0, 0.02, 0.028]} to={[0, 0.13, 0]} r={0.006} finish="touch" solid="ignore" />
        <Tube from={[0, 0.02, -0.028]} to={[0, 0.13, 0]} r={0.006} finish="touch" solid="ignore" />
      </At>
      {/* a second roller on its stand at the side */}
      <Beam from={[-0.9, 0.03, -0.1]} to={[-0.9, 1.2, -0.1]} w={0.06} d={0.06} />
      <FloorBar from={[-0.9, -0.35]} to={[-0.9, 0.2]} />
      <group position={[-0.9, 1.2, 0.02]}><Roller /></group>
      {/* its plate waiting on the floor */}
      <Disc at={[-0.9, 0.022, 0.2]} dir={[0, 1, 0]} r={0.11} thick={0.04} />
    </>
  )
}

function Spin({ children }: { children: ReactNode }) {
  const ref = useRef<Group>(null)
  useDrive(({ t }) => { if (ref.current) ref.current.rotation.x = turnOf(t) })
  return <group ref={ref}>{children}</group>
}

export const demos = [defineDemo({
  id: 'wrist_roll_up',
  name: { en: 'Wrist-roller wind-up', de: 'Aufwickeln mit dem Handgelenkroller', fr: 'Enroulement au rouleau de poignet', ar: 'لف بكرة المعصم' },
  phases: ['roll'],
  cycle: 7,
  view: 62,
  path: false,
  bounds: [[-1.05, 0, -0.45], [0.55, 1.75, 0.8]],
  muscles: { forearms: 1, front_delts: 0.4, side_delts: 0.2 },
  pose: (_, t) => ({
    hips: [0, 0.928, -0.035],
    head: { pitch: 8 },
    legs: feetOn(0.14, -0.02, 10),
    arms: {
      left: { hand: [0.16, BAR[1], BAR[2]], axis: [1, 0, 0], palm: [0, -1, 0], elbow: [0.6, -1, 0], flex: stroke(t) },
      right: { hand: [-0.16, BAR[1], BAR[2]], axis: [1, 0, 0], palm: [0, -1, 0], elbow: [-0.6, -1, 0], flex: -stroke(t) },
    },
  }),
  expect: [
    { joint: 'wrist', start: [20, 45], end: [-45, -20] },
    { joint: 'wrist', side: 'right', start: [-45, -20], end: [20, 45] },
    { joint: 'shoulder', start: [65, 100], end: [65, 100] },
    { joint: 'elbow', start: [0, 40], end: [0, 40] },
  ],
  Machine,
})]
