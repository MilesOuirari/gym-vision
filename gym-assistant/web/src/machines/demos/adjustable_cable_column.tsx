import { Beam, Tube } from '../kit'
import { type DemoPose, defineDemo, jointsOf, lerpN, mixV, STANDING_HIP, type V3 } from '../demo'
import { addScaled, normalize, sub } from '../../three/vec'
import { AdjustableColumn, BAR_RING, CableBar, drawn, exitAt, forearm, RopeEnds, ropeRing, swing } from '../shared/cables'
import { feetOn } from '../shared/body'

// One column with one stack, in front of the figure; its pulley at three heights for three movements.
const HEIGHT = 2.2

function Column({ z, pulley, end }: { z: number; pulley: number; end: (k: number) => V3 }) {
  const exit = exitAt([0, z], 180, pulley)
  return (
    <>
      <AdjustableColumn at={[0, z]} yaw={180} pulley={pulley} height={HEIGHT} lift={(k) => drawn(exit, end(0), end(k))} end={end} />
      <Beam from={[0, 0.031, z - 0.17]} to={[0, 0.031, z + 0.12]} w={0.08} d={0.05} face={[0, 1, 0]} />
      {/* pegs on the side for spare attachments */}
      {[1.0, 1.3].map((y) => <Tube key={y} from={[-0.17, y, z]} to={[-0.27, y + 0.02, z]} r={0.009} finish="steel" />)}
      <Tube from={[-0.225, 1.29, z]} to={[-0.225, 1.04, z + 0.02]} r={0.013} finish="touch" />
      <Tube from={[-0.225, 1.045, z + 0.02]} to={[-0.225, 1.015, z + 0.022]} r={0.024} finish="rubber" />
    </>
  )
}
const standing = (pitch: number, z = 0): DemoPose => ({
  hips: [0, STANDING_HIP - 0.012, z],
  pelvis: { pitch },
  head: { pitch: -pitch * 0.4 },
  legs: { ...feetOn(0.14, 0.045, 12), knee: [0.15, 0, 1] },
})
const shoulderOf = (b: DemoPose): V3 => jointsOf(b).left_shoulder as V3
/** Bar attachment: its middle at the height of the hands, hooked to the cable toward the pulley. */
const barUp = (bar: V3, exit: V3): V3 => normalize(sub(exit, bar))

// ---- pushdown: pulley at the top, elbows at the sides
const DOWN = standing(9, -0.03)
const DOWN_Z = 0.72
const DOWN_EXIT = exitAt([0, DOWN_Z], 180, 2.02)
const down = (k: number) => forearm(shoulderOf(DOWN), 8, 2, lerpN(102, 9, k), -1, 0.2)
const downBar = (k: number): V3 => { const h = down(k).hand; return [0, h[1], h[2]] }

// ---- face pull: pulley at face height, a rope, ends pulled apart beside the ears
const PULL = standing(-4, -0.02)
const PULL_Z = 1.62
const PULL_EXIT = exitAt([0, PULL_Z], 180, 1.62)
const pullHand = (k: number): V3 => mixV([0.075, 1.475, 0.585], [0.33, 1.645, 0.125], k)
const pullAxis = (k: number): V3 => swing([0.05, 0.9, -0.42], [0.8, 0.12, -0.6], k)
const pullRing = (k: number): V3 => ropeRing(addScaled(pullHand(k), pullAxis(k), -0.045), PULL_EXIT, 0.33)

// ---- curl: pulley at the bottom, underhand
const CURL = standing(-2, -0.02)
const CURL_Z = 0.78
const CURL_EXIT = exitAt([0, CURL_Z], 180, 0.2)
const curl = (k: number) => forearm(shoulderOf(CURL), 5, 4, lerpN(12, 128, k), 1, 0.23)
const curlBar = (k: number): V3 => { const h = curl(k).hand; return [0, h[1], h[2]] }

export const demos = [
  defineDemo({
    id: 'triceps_pushdown',
    name: { en: 'Triceps pushdown', de: 'Trizepsdrücken am Kabel', fr: 'Extension des triceps à la poulie', ar: 'ضغط الترايسبس بالكابل' },
    phases: ['push', 'return'],
    view: 66,
    bounds: [[-0.5, 0, -0.3], [0.5, 2.25, 0.88]],
    muscles: { triceps: 1, forearms: 0.25, abs: 0.2 },
    pose: (k) => {
      const f = down(k)
      return { ...DOWN, arms: { hand: f.hand, axis: [1, 0, 0], palm: f.palm, elbow: sub(f.elbow, shoulderOf(DOWN)) } }
    },
    expect: [
      { joint: 'elbow', start: [85, 120], end: [0, 25] },
      { joint: 'shoulder', start: [5, 30], end: [5, 30] },
      { joint: 'trunk', start: [3, 20], end: [3, 20] },
    ],
    Machine: () => (
      <>
        <Column z={DOWN_Z} pulley={2.02} end={(k) => addScaled(downBar(k), barUp(downBar(k), DOWN_EXIT), BAR_RING)} />
        <CableBar at={downBar} up={(k) => barUp(downBar(k), DOWN_EXIT)} width={0.52} />
      </>
    ),
  }),
  defineDemo({
    id: 'face_pull',
    name: { en: 'Face pull', de: 'Face Pull', fr: 'Tirage vers le visage', ar: 'سحب الحبل نحو الوجه' },
    phases: ['pull', 'return'],
    tempo: { out: 1.3, hold: 0.5, back: 1.9, rest: 0.35 },
    view: 118,
    bounds: [[-0.62, 0, -0.3], [0.62, 2.25, 1.78]],
    muscles: { rear_delts: 1, mid_back: 0.85, side_delts: 0.4, upper_traps: 0.4, biceps: 0.3 },
    pose: (k) => ({
      ...PULL,
      girdle: { back: lerpN(-0.02, 0.03, k) },
      arms: { hand: pullHand(k), axis: pullAxis(k), palm: mixV([-1, 0, -0.1], [-0.55, 0.1, -0.8], k), elbow: mixV([0.9, -0.55, 0.1], [1, -0.32, -0.3], k), r: 0.014 },
    }),
    expect: [
      { joint: 'elbow', start: [0, 35], end: [90, 130] },
      { joint: 'shoulder', start: [70, 105], end: [65, 105] },
      { joint: 'shoulder_out', start: [-15, 25], end: [55, 90] },
      { joint: 'blades_back', start: [-4, -1], end: [2, 4] },
      { joint: 'trunk', start: [-12, 8], end: [-12, 8] },
    ],
    Machine: () => (
      <>
        <Column z={PULL_Z} pulley={1.62} end={pullRing} />
        <RopeEnds ring={pullRing} left={pullHand} end={pullAxis} />
      </>
    ),
  }),
  defineDemo({
    id: 'cable_curl',
    name: { en: 'Cable curl', de: 'Bizepscurl am Kabel', fr: 'Curl à la poulie basse', ar: 'ثني البايسبس بالكابل' },
    phases: ['curl', 'lower'],
    view: 66,
    bounds: [[-0.5, 0, -0.3], [0.5, 2.25, 0.94]],
    muscles: { biceps: 1, forearms: 0.45, front_delts: 0.2 },
    pose: (k) => {
      const f = curl(k)
      return { ...CURL, arms: { hand: f.hand, axis: [1, 0, 0], palm: f.palm, elbow: sub(f.elbow, shoulderOf(CURL)) } }
    },
    expect: [
      { joint: 'elbow', start: [0, 30], end: [110, 145] },
      { joint: 'shoulder', start: [0, 25], end: [0, 25] },
      { joint: 'trunk', start: [-8, 8], end: [-8, 8] },
    ],
    Machine: () => (
      <>
        <Column z={CURL_Z} pulley={0.2} end={(k) => addScaled(curlBar(k), barUp(curlBar(k), CURL_EXIT), BAR_RING)} />
        <CableBar at={curlBar} up={(k) => barUp(curlBar(k), CURL_EXIT)} width={0.56} />
      </>
    ),
  }),
]
