import { Beam, Bent, Block, Both, FloorBar, Tube } from '../kit'
import { defineDemo, lerpN, type V3 } from '../demo'
import { OnBody, onTrunk } from '../shared/weights'

// Weighted pull-up: from a dead hang to chin over the bar, elbows drawn down to the ribs, the
// body quiet, the knees bent behind.
const BAR_Y = 2.24
const pitch = (k: number): number => lerpN(0, -11, k)
const hips = (k: number): V3 => [0, lerpN(1.14, 1.625, k), lerpN(0.0, -0.07, k)]
const origin = (k: number): V3 => onTrunk(hips(k), pitch(k), 0.3)

/** A plate carrier, drawn on the trunk: origin in the middle of the ribs, y up, z forward. */
function Vest() {
  return (
    <group>
      {/* front and back plate bags */}
      <Block at={[0, 0.005, 0.128]} size={[0.3, 0.29, 0.045]} radius={0.022} finish="dark" solid="ignore" />
      <Block at={[0, 0.03, -0.128]} size={[0.3, 0.32, 0.045]} radius={0.022} finish="dark" solid="ignore" />
      {/* weight pouches */}
      {[-0.092, 0, 0.092].map((x) => (
        <group key={x}>
          <Block at={[x, -0.075, 0.162]} size={[0.082, 0.11, 0.035]} radius={0.01} finish="iron" solid="ignore" />
          <Block at={[x, -0.022, 0.182]} size={[0.084, 0.022, 0.008]} radius={0.003} finish="touch" solid="ignore" />
          <Block at={[x, -0.04, -0.162]} size={[0.082, 0.15, 0.03]} radius={0.01} finish="iron" solid="ignore" />
        </group>
      ))}
      <Block at={[0, 0.085, 0.154]} size={[0.18, 0.06, 0.01]} radius={0.004} finish="red" solid="ignore" />
      <Both>{(s) => <group key={s}>
        {/* shoulder straps over the top */}
        <Bent points={[[s * 0.105, 0.12, 0.125], [s * 0.11, 0.2, 0.085], [s * 0.11, 0.225, 0.0], [s * 0.11, 0.2, -0.09], [s * 0.105, 0.14, -0.125]]} r={0.025} finish="dark" tension={0.5} />
        {/* side straps round the ribs */}
        {[-0.05, -0.11].map((y) => <Bent key={y} points={[[s * 0.13, y, 0.12], [s * 0.162, y, 0.06], [s * 0.17, y, -0.02], [s * 0.13, y, -0.12]]} r={0.016} finish="rubber" tension={0.5} />)}
      </group>}</Both>
    </group>
  )
}

function Machine() {
  return (
    <>
      <Both>{(s) => <group key={s}>
        <Beam from={[s * 0.72, 0, 0.02]} to={[s * 0.72, BAR_Y + 0.06, 0.02]} w={0.08} d={0.08} />
        <FloorBar from={[s * 0.72, -0.5]} to={[s * 0.72, 0.55]} />
        <Beam from={[s * 0.72, 0.5, 0.02]} to={[s * 0.72, 0.06, 0.4]} w={0.05} d={0.05} />
      </group>}</Both>
      <Tube from={[-0.74, BAR_Y, 0.02]} to={[0.74, BAR_Y, 0.02]} r={0.017} finish="steel" />
      <Both>{(s) => <Tube key={s} from={[s * 0.22, BAR_Y, 0.02]} to={[s * 0.45, BAR_Y, 0.02]} r={0.019} finish="touch" solid="ignore" />}</Both>
      <Beam from={[-0.72, 0.035, -0.4]} to={[0.72, 0.035, -0.4]} w={0.07} d={0.05} face={[0, 1, 0]} />
      <OnBody at={origin} pitch={pitch}><Vest /></OnBody>
    </>
  )
}

export const demos = [defineDemo({
  id: 'weighted_pull_up',
  name: { en: 'Weighted pull-up', de: 'Klimmzug mit Gewichtsweste', fr: 'Traction lestée', ar: 'العقلة بسترة أوزان' },
  phases: ['pull', 'lower'],
  tempo: { out: 1.3, hold: 0.35, back: 1.9, rest: 0.4 },
  view: 28,
  bounds: [[-0.8, 0, -0.65], [0.8, 2.5, 0.6]],
  muscles: { lats: 1, biceps: 0.7, mid_back: 0.6, abs: 0.3 },
  pose: (k) => ({
    hips: hips(k),
    pelvis: { pitch: pitch(k) },
    head: { pitch: lerpN(-4, -12, k) },
    girdle: { up: lerpN(0.03, -0.015, k), back: lerpN(0, 0.02, k) },
    legs: { flex: lerpN(4, 8, k), abduct: 3, bend: 88, ankle: 20 },
    arms: { hand: [0.34, BAR_Y, 0.02], axis: [1, 0, 0], palm: [0, 0, 1], elbow: [lerpN(1, 0.75, k), -0.5, lerpN(0.1, 0.65, k)] },
  }),
  expect: [
    { joint: 'elbow', start: [0, 35], end: [100, 145] },
    { joint: 'shoulder', start: [140, 180], end: [15, 60] },
    { joint: 'blades_up', start: [2, 4], end: [-3, -0.5] },
    { joint: 'knee', start: [75, 100], end: [75, 100] },
  ],
  Machine,
})]
