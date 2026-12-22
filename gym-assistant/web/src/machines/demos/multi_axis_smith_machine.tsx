import { Beam, Block, Pulley, Shift, Tube } from '../kit'
import { defineDemo, type V3 } from '../demo'
import { Bench } from '../shared/gear'
import { feetOn } from '../shared/body'
import { benchPress, bentRow, Pair, SmithBar } from '../shared/racks'

// The two upright rods stand on a carriage that rolls forward and back on rails at the top and
// the bottom of the cage. In the bench press this lets the bar follow its natural curve: from
// over the shoulders down and forward to the lower chest.
const RAIL = 0.62
const POST = 0.72
const H = 2.2
const Z0 = -0.72
const Z1 = 0.72

function Cage({ bar, stop, plates }: { bar: (k: number) => V3; stop: number; plates: number }) {
  const [, y0, z0] = bar(0)
  return (
    <>
      <Pair>{(s) => <>
        {[Z0, Z1].map((z) => <Beam key={z} from={[s * POST, 0, z]} to={[s * POST, H, z]} w={0.075} d={0.075} />)}
        <Beam from={[s * POST, 0.04, Z0]} to={[s * POST, 0.04, Z1]} w={0.08} d={0.07} face={[0, 1, 0]} />
        <Beam from={[s * POST, H - 0.035, Z0]} to={[s * POST, H - 0.035, Z1]} w={0.08} d={0.07} face={[0, 1, 0]} />
        {/* horizontal rails, top and bottom, that the carriage rolls on */}
        {[0.17, H - 0.16].map((y) => (
          <group key={y}>
            <Tube from={[s * RAIL, y, Z0 + 0.02]} to={[s * RAIL, y, Z1 - 0.02]} r={0.019} finish="steel" name="horizontal rail" />
            {[Z0, Z1].map((z) => <Beam key={z} from={[s * POST, y, z]} to={[s * (RAIL - 0.03), y, z]} w={0.05} d={0.06} />)}
          </group>
        ))}
        <Shift by={(k) => [0, 0, bar(k)[2] - z0]}>
          {/* rolling carriage: a truck on each rail, joined by the guide rod and a slotted strip */}
          {[0.17, H - 0.16].map((y) => (
            <group key={y}>
              <Block at={[s * RAIL, y, z0 - 0.045]} size={[0.075, 0.085, 0.26]} radius={0.012} finish="accent" name="carriage" />
              {[-0.13, 0.04].map((d) => <Pulley key={d} at={[s * (RAIL - 0.045), y, z0 + d]} r={0.028} />)}
            </group>
          ))}
          <Tube from={[s * RAIL, 0.2, z0]} to={[s * RAIL, H - 0.19, z0]} r={0.016} finish="steel" name="guide rod" />
          <Beam from={[s * RAIL, 0.2, z0 - 0.12]} to={[s * RAIL, H - 0.19, z0 - 0.12]} w={0.05} d={0.03} finish="accent" name="hook strip" />
          {Array.from({ length: 13 }, (_, i) => <Tube key={i} from={[s * RAIL, 0.4 + i * 0.12, z0 - 0.11]} to={[s * RAIL, 0.415 + i * 0.12, z0 - 0.055]} r={0.01} finish="steel" solid="ignore" name="hook peg" segments={10} />)}
          <Block at={[s * RAIL, stop - 0.045, z0]} size={[0.065, 0.06, 0.07]} finish="red" name="safety stop" />
        </Shift>
        <Shift by={(k) => [0, bar(k)[1] - y0, bar(k)[2] - z0]}>
          <Beam from={[s * RAIL, y0 - 0.01, z0 - 0.02]} to={[s * RAIL, y0 + 0.05, z0 - 0.075]} w={0.03} d={0.016} finish="accent" name="turning hook" />
        </Shift>
      </>}</Pair>
      {[Z0, Z1].map((z) => <Beam key={z} from={[-POST, H - 0.035, z]} to={[POST, H - 0.035, z]} w={0.075} d={0.07} face={[0, 1, 0]} />)}
      <Beam from={[-POST, 0.04, Z0]} to={[POST, 0.04, Z0]} w={0.075} d={0.07} face={[0, 1, 0]} />
      <Shift by={(k) => [0, bar(k)[1] - y0, bar(k)[2] - z0]}>
        <SmithBar y={y0} z={z0} rail={RAIL} post={POST + 0.02} plates={plates} hooks={false} />
      </Shift>
    </>
  )
}

const TOP = 0.45
const HIPS: V3 = [0, TOP + 0.08, 0.42]
const press = benchPress({ hips: HIPS, pitch: -90, spine: -3, touch: [-0.17, 0.13], grip: 0.46, reachUp: 0.56, elbow: [0.75, -0.55, -0.6], legs: { ...feetOn(0.25, 0.8, 14), knee: [0.3, 1, 0.5] } })
const row = bentRow({ z: 0.05 })

export const demos = [defineDemo({
  id: 'multi_axis_bench_press',
  name: { en: 'Bench press on the 3D Smith machine', de: 'Bankdrücken an der 3D-Multipresse', fr: 'Développé couché à la Smith 3D', ar: 'ضغط الصدر على جهاز سميث متعدد المحاور' },
  phases: ['lower', 'press'],
  tempo: { out: 1.9, hold: 0.25, back: 1.3, rest: 0.4 },
  view: 68,
  elevation: 12,
  bounds: [[-1.12, 0, -0.8], [1.12, 2.25, 1.05]],
  muscles: { chest: 1, triceps: 0.7, front_delts: 0.6 },
  pose: press.pose,
  expect: [
    { joint: 'blades_back', start: [0.5, 2.5], end: [0.5, 2.5] },
    { joint: 'elbow', start: [0, 30], end: [85, 125] },
    { joint: 'shoulder', start: [70, 100], end: [30, 70] },
    { joint: 'knee', start: [75, 110], end: [75, 110] },
  ],
  Machine: () => <><Cage bar={press.bar} stop={press.bar(1)[1] - 0.05} plates={2} /><Bench hinge={[0, TOP, 0.46]} back={1.02} seat={0.2} width={0.29} /></>,
}), defineDemo({
  id: 'multi_axis_row',
  name: { en: 'Bent-over row on the 3D Smith machine', de: 'Vorgebeugtes Rudern an der 3D-Multipresse', fr: 'Rowing buste penché à la Smith 3D', ar: 'تجديف بانحناء على جهاز سميث متعدد المحاور' },
  phases: ['row', 'lower'],
  tempo: { out: 1.2, hold: 0.3, back: 1.7, rest: 0.35 },
  view: 118,
  bounds: [[-1.12, 0, -0.8], [1.12, 2.25, 0.8]],
  muscles: { mid_back: 1, lats: 0.9, rear_delts: 0.5, biceps: 0.5, lower_back: 0.4 },
  pose: row.pose,
  expect: [
    { joint: 'blades_back', start: [-3, -1], end: [2, 4] },
    { joint: 'elbow', start: [0, 30], end: [80, 120] },
    { joint: 'shoulder', start: [35, 65], end: [-1, 42] },
    { joint: 'trunk', start: [40, 60], end: [40, 60] },
    { joint: 'spine', start: [-5, 5], end: [-5, 5] },
    { joint: 'knee', start: [20, 50], end: [20, 50] },
  ],
  Machine: () => <Cage bar={row.bar} stop={row.bar(0)[1] - 0.06} plates={1} />,
})]
