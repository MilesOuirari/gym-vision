import { Beam, Both, FloorBar, Tube } from '../kit'
import { defineDemo, lerpN, type V3 } from '../demo'
import { At, Disc, onBall, onTrunk, SpringCollar } from '../shared/weights'
import { feetOn } from '../shared/body'

// Reverse lunge with the light class bar across the upper back: the right foot steps back onto
// its ball, both knees bend to about a right angle, the trunk stays upright.
const pitch = (k: number): number => lerpN(2, 9, k)
const hips = (k: number): V3 => [0, lerpN(0.93, 0.52, k), lerpN(-0.01, -0.36, k)]
const bar = (k: number): V3 => onTrunk(hips(k), pitch(k), 0.497, -0.085)
const backFoot = (k: number) => onBall(-0.13, 0.085 * Math.sin(Math.PI * k) ** 2, lerpN(0.09, -0.75, k), lerpN(0, 62, k))

const COLOURS = ['red', 'accent', 'touch'] as const

/** The thin bar: padded in the middle, two small coloured plates and a quick clip each side. */
function ClassBar({ length = 1.45, plates = true }: { length?: number; plates?: boolean }) {
  return (
    <group>
      <Tube from={[-length / 2, 0, 0]} to={[length / 2, 0, 0]} r={0.0125} finish="steel" solid="soft" />
      <Both>{(s) => <group key={s}>
        {plates && <>
          <Disc at={[s * 0.54, 0, 0]} r={0.15} thick={0.045} style="studio" colour="accent" />
          <Disc at={[s * 0.588, 0, 0]} r={0.112} thick={0.038} style="studio" colour="red" />
          <SpringCollar x={s * 0.626} r={0.022} finish="touch" />
        </>}
      </group>}</Both>
    </group>
  )
}

/** The mobile rack: plate pegs by colour and size, bars upright in a row on top, on castors. */
function Trolley() {
  return (
    <group position={[-1.15, 0, -0.5]}>
      <Both>{(s) => <group key={s}>
        <Beam from={[0, 0.09, s * 0.36]} to={[0, 0.98, s * 0.36]} w={0.05} d={0.05} />
        <FloorBar from={[-0.22, s * 0.36]} to={[0.22, s * 0.36]} />
        {[-0.19, 0.19].map((x) => <Tube key={x} from={[x - 0.02, 0.035, s * 0.36]} to={[x + 0.02, 0.035, s * 0.36]} r={0.035} finish="rubber" />)}
      </group>}</Both>
      {[0.3, 0.6, 0.93].map((y) => <Beam key={y} from={[0, y, -0.36]} to={[0, y, 0.36]} w={0.05} d={0.05} />)}
      {[0.3, 0.6].map((y, row) => [-0.2, 0.2].map((z, i) => (
        <group key={`${y} ${z}`}>
          <Tube from={[0, y, z]} to={[0.17, y, z]} r={0.012} finish="steel" />
          {[0, 1, 2].map((n) => <Disc key={n} at={[0.06 + n * 0.04, y, z]} r={0.15 - row * 0.038} thick={0.032} style="studio" colour={COLOURS[(row + i) % 3]} />)}
        </group>
      )))}
      {[1.03, 1.13].map((y, i) => <group key={y} position={[i * 0.09 - 0.06, y - 0.06, 0]} rotation={[0, Math.PI / 2, 0]}><ClassBar length={1.1} plates={false} /></group>)}
    </group>
  )
}

function Step() {
  return (
    <group position={[0.85, 0, -0.45]}>
      <Beam from={[0, 0.17, -0.45]} to={[0, 0.17, 0.45]} w={0.34} d={0.06} face={[0, 1, 0]} finish="rubber" />
      <Both>{(s) => <Beam key={s} from={[0, 0, s * 0.33]} to={[0, 0.14, s * 0.33]} w={0.3} d={0.14} finish="accent" />}</Both>
    </group>
  )
}

function Machine() {
  return (
    <>
      <Trolley />
      <Step />
      <At at={bar}>
        <ClassBar />
        <Tube from={[-0.21, 0, 0]} to={[0.21, 0, 0]} r={0.034} finish="pad" solid="ignore" />
      </At>
    </>
  )
}

export const demos = [defineDemo({
  id: 'reverse_lunge',
  name: { en: 'Barbell reverse lunge', de: 'Ausfallschritt rückwärts mit Langhantel', fr: 'Fente arrière avec barre', ar: 'الطعن الخلفي بالبار' },
  phases: ['step', 'stand'],
  tempo: { out: 1.3, hold: 0.3, back: 1.2, rest: 0.4 },
  path: false,
  view: 72,
  bounds: [[-1.45, 0, -1.1], [1.05, 1.75, 0.45]],
  muscles: { quads: 1, glutes: 1, hamstrings: 0.5, abs: 0.3 },
  pose: (k) => ({
    hips: hips(k),
    pelvis: { pitch: pitch(k) },
    head: { pitch: 0 },
    legs: { left: feetOn(0.13, 0.04, 4), right: { ...backFoot(k), knee: [-0.05, -0.6, 1] } },
    arms: { hand: [0.42, bar(k)[1], bar(k)[2]], axis: [1, 0, 0], palm: [0, 0, 1], elbow: [0.5, -1, -0.15] },
  }),
  expect: [
    { joint: 'knee', start: [0, 25], end: [80, 115] },
    { joint: 'knee', side: 'right', start: [0, 25], end: [80, 125] },
    { joint: 'trunk', start: [-3, 10], end: [0, 20] },
  ],
  Machine,
})]
