import { Beam, Both, FloorBar, Tube } from '../kit'
import { defineDemo, lerpN, type V3 } from '../demo'
import { At, Platform } from '../shared/weights'
import { feetOn } from '../shared/body'

// Upright row with a short fixed-weight bar: it rises close to the body, elbows leading and
// staying above the hands, to the lower chest.
const bar = (k: number): V3 => [0, lerpN(0.775, 1.25, k), lerpN(0.155, 0.19, k)]

/** A short bar with a permanent twelve-sided head at each end, its weight on the cap. */
function Fixed({ head = 0.095 }: { head?: number }) {
  return (
    <group>
      <Tube from={[-0.44, 0, 0]} to={[0.44, 0, 0]} r={0.015} finish="steel" solid="soft" />
      <Both>{(s) => <group key={s}>
        <Tube from={[s * 0.405, 0, 0]} to={[s * 0.44, 0, 0]} r={0.032} finish="steel" solid="ignore" />
        <Tube from={[s * 0.44, 0, 0]} to={[s * 0.54, 0, 0]} r={head} finish="iron" segments={12} name="head" />
        <Tube from={[s * 0.54, 0, 0]} to={[s * 0.546, 0, 0]} r={head * 0.62} finish="accent" solid="ignore" />
        <Tube from={[s * 0.546, 0, 0]} to={[s * 0.55, 0, 0]} r={head * 0.2} finish="dark" solid="ignore" />
      </group>}</Both>
    </group>
  )
}

const RACK_X = -1.05
/** The A-frame the set lives on: five cradles a side, light at the top. */
function AFrame() {
  return (
    <group position={[RACK_X, 0, -0.35]} rotation={[0, Math.PI / 2, 0]}>
      <Both>{(s) => <group key={s}>
        <Beam from={[s * 0.3, 0.03, -0.28]} to={[s * 0.3, 1.3, 0]} w={0.05} d={0.05} />
        <Beam from={[s * 0.3, 0.03, 0.28]} to={[s * 0.3, 1.3, 0]} w={0.05} d={0.05} />
        <FloorBar from={[s * 0.3, -0.34]} to={[s * 0.3, 0.34]} />
      </group>}</Both>
      <Beam from={[-0.3, 1.3, 0]} to={[0.3, 1.3, 0]} w={0.05} d={0.05} face={[0, 1, 0]} />
      {[0.3, 0.6, 0.9].flatMap((y, i) => [1, -1].map((f) => {
        const z = f * (0.28 * (1 - y / 1.3) + 0.1)
        return (
          <group key={`${y} ${f}`}>
            <Both>{(s) => <Beam key={s} from={[s * 0.3, y - 0.09, z - f * 0.1]} to={[s * 0.3, y - 0.085, z + f * 0.02]} w={0.04} d={0.04} />}</Both>
            <group position={[0, y, z]}><Fixed head={0.085 - i * 0.012} /></group>
          </group>
        )
      }))}
    </group>
  )
}

function Machine() {
  return (
    <>
      <Platform width={1.6} depth={1.2} />
      <AFrame />
      <At at={bar}><Fixed head={0.09} /></At>
    </>
  )
}

export const demos = [defineDemo({
  id: 'upright_row',
  name: { en: 'Upright row with a fixed barbell', de: 'Aufrechtes Rudern mit der Kompakthantel', fr: 'Rowing menton avec barre fixe', ar: 'التجديف العمودي ببار ثابت الوزن' },
  phases: ['row', 'lower'],
  view: 30,
  bounds: [[-1.4, 0, -0.85], [0.7, 1.75, 0.55]],
  muscles: { side_delts: 1, front_delts: 0.6, upper_traps: 0.8, biceps: 0.4 },
  pose: (k) => ({
    hips: [0, 0.932, -0.01],
    head: { pitch: 2 },
    girdle: { up: lerpN(0, 0.035, k) },
    legs: feetOn(0.14, -0.01, 10),
    arms: { hand: [0.14, bar(k)[1], bar(k)[2]], axis: [1, 0, 0], palm: [0, 0, -1], elbow: [1, lerpN(-0.3, 0.3, k), -0.1] },
  }),
  expect: [
    { joint: 'blades_up', start: [-1, 1], end: [2, 5] },
    { joint: 'elbow', start: [0, 35], end: [95, 140] },
    { joint: 'shoulder_out', start: [-10, 20], end: [45, 90] },
    { joint: 'shoulder', start: [0, 35], end: [60, 100] },
  ],
  Machine,
})]
