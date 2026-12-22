import { useRef } from 'react'
import type { Group } from 'three'
import { Beam, Bent, FloorBar, Tube, useDrive } from '../kit'
import { defineDemo, lerpN, type V3 } from '../demo'
import { At } from '../shared/weights'
import { feetOn } from '../shared/body'

// One hand: elbow at the side, wrist straight, the fingers squeeze until the handles meet,
// hold, and open slowly.
const HAND: V3 = [0.25, 1.11, 0.29]
const AXIS: V3 = [0, 1, 0]
/** How far apart the two handles are where the fingers are. */
const gap = (k: number): number => lerpN(0.075, 0.022, k)
const close = (k: number): number => lerpN(0.45, 1, k)

/** The coil on top, two knurled handles below it. Drawn around the fist; `front` is the finger side. */
function Gripper({ open }: { open: number }) {
  const top = 0.085
  const low = -0.085
  return (
    <group>
      {[-1, 1].map((s) => {
        const foot: V3 = [0, low, s * (open / 2) * 1.45]
        const head: V3 = [0, top - 0.018, s * 0.014]
        const at = (f: number): V3 => [0, head[1] + (foot[1] - head[1]) * f, head[2] + (foot[2] - head[2]) * f]
        return (
          <group key={s}>
            <Tube from={[0, top + 0.012, -s * 0.012]} to={head} r={0.0055} finish="steel" solid="ignore" />
            <Tube from={head} to={at(0.25)} r={0.0065} finish="steel" solid="ignore" />
            <Tube from={at(0.22)} to={foot} r={0.0125} finish={s > 0 ? 'red' : 'iron'} solid="ignore" />
          </group>
        )
      })}
      {[-0.008, 0, 0.008].map((x) => (
        <mesh key={x} position={[x, top + 0.022, 0]} rotation={[0, Math.PI / 2, 0]} userData={{ solid: 'ignore' }}>
          <torusGeometry args={[0.022, 0.0048, 10, 32]} />
          <meshStandardMaterial color="#c3ccd3" metalness={0.8} roughness={0.3} />
        </mesh>
      ))}
    </group>
  )
}

/** Moves with k: the two handles swing toward each other. */
function Held() {
  return (
    <At at={() => HAND}>
      <Closing />
    </At>
  )
}

function Closing() {
  return <>{Array.from({ length: 11 }, (_, i) => <Frame key={i} i={i} />)}</>
}

/** Eleven stills of the closing gripper; the one for this moment is shown. */
function Frame({ i }: { i: number }) {
  const ref = useRef<Group>(null)
  useDrive(({ k }) => { if (ref.current) ref.current.visible = Math.round(k * 10) === i })
  return <group ref={ref} visible={i === 0}><Gripper open={gap(i / 10)} /></group>
}

function Machine() {
  return (
    <>
      <Held />
      {/* heavier and lighter ones on a small stand */}
      <Beam from={[-0.62, 0.03, 0.1]} to={[-0.62, 0.82, 0.1]} w={0.05} d={0.05} />
      <FloorBar from={[-0.62, -0.14]} to={[-0.62, 0.34]} />
      <Tube from={[-0.78, 0.82, 0.1]} to={[-0.46, 0.82, 0.1]} r={0.012} />
      {[-0.74, -0.51].map((x, i) => (
        <group key={x} position={[x, 0.73, 0.1]} rotation={[0, Math.PI / 2, 0]}><Gripper open={0.075 - i * 0.012} /></group>
      ))}
      <Bent points={[[-0.62, 0.82, 0.1], [-0.62, 0.9, 0.1]]} r={0.012} />
    </>
  )
}

export const demos = [defineDemo({
  id: 'gripper_close',
  name: { en: 'Gripper close', de: 'Handtrainer zudrücken', fr: 'Fermeture de la pince de musculation', ar: 'إغلاق مقوّي القبضة' },
  phases: ['squeeze', 'release'],
  tempo: { out: 0.9, hold: 0.9, back: 1.6, rest: 0.4 },
  view: 14,
  path: false,
  works: 'left',
  frame: [[-0.12, 0.8, -0.1], [0.5, 1.42, 0.45]],
  bounds: [[-0.85, 0, -0.3], [0.55, 1.75, 0.45]],
  muscles: { forearms: 1 },
  pose: (k) => ({
    hips: [0, 0.932, 0],
    head: { pitch: 10, yaw: 10 },
    legs: feetOn(0.13, 0, 9),
    arms: {
      left: { hand: HAND, axis: AXIS, palm: [-1, 0.1, 0], elbow: [0.25, -1, -0.5], close: close(k) },
      right: { flex: 0, abduct: 7, bend: 10 },
    },
  }),
  expect: [
    { joint: 'fingers', start: [30, 60], end: [85, 100] },
    { joint: 'elbow', start: [70, 115], end: [70, 115] },
    { joint: 'wrist', start: [-8, 8], end: [-8, 8] },
  ],
  Machine,
})]
