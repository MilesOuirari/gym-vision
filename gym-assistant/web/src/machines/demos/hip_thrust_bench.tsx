import { Beam, Block, Both, Carry, Cushion, FloorBar, FootPlate, Plates, Tube } from '../kit'
import { add } from '../../three/vec'
import { type DemoPose, defineDemo, lerpN, mixV, type V3 } from '../demo'
import { HeldBarbell } from '../shared/gear'
import { hipCrease, thrustHips } from '../shared/legs_a'

// Upper back across a low bench, just below the shoulder blades, a padded barbell in the crease
// of the hips. The trunk turns over the edge of the bench until it is level with the thighs.
const TOP = 0.43
const ROUND = 0.03
const EDGE: V3 = [0, TOP - ROUND, -ROUND]
const LOW = -47
const HIGH = -92.5
const PLATE_Y = 0.045
const pitch = (k: number): number => lerpN(LOW, HIGH, k)
const FEET = { foot: [0.15, PLATE_Y, 0.79] as V3, forward: [0.2, 0, 1] as V3, knee: [0.18, 1, 0.4] as V3 }
const body = (k: number): DemoPose => ({
  hips: thrustHips(EDGE, ROUND + 0.084, 0.34, pitch(k)),
  pelvis: { pitch: pitch(k) },
  // the ribs stay down and the chin tucked: the head keeps looking forward over the bar
  spine: { pitch: lerpN(6, 2, k) },
  head: { pitch: lerpN(8, 30, k) },
  legs: FEET,
})
const PAD_R = 0.043
const POINTS = Array.from({ length: 41 }, (_, i) => hipCrease(body(i / 40), PAD_R))
const bar = (k: number): V3 => {
  const x = Math.min(Math.max(k, 0), 1) * 40
  const i = Math.min(Math.floor(x), 39)
  return mixV(POINTS[i], POINTS[i + 1], x - i)
}
const HAND_X = 0.33

function Machine() {
  return (
    <>
      <Cushion at={[0, TOP, -0.155]} normal={[0, 1, 0]} long={[0, 0, 1]} size={[0.92, 0.31]} thick={0.1} name="bench" />
      <Block at={[0, TOP - 0.125, -0.155]} size={[0.84, 0.035, 0.24]} />
      <Both>{(s) => <group key={s}>
        <Beam from={[s * 0.36, 0.05, -0.33]} to={[s * 0.36, TOP - 0.13, -0.21]} w={0.06} d={0.06} />
        <Beam from={[s * 0.36, 0.05, 0.0]} to={[s * 0.36, TOP - 0.13, -0.1]} w={0.06} d={0.06} />
        <FloorBar from={[s * 0.36, -0.52]} to={[s * 0.36, 1.02]} />
        {/* pegs for a band, beside the feet and beside the hips */}
        {[0.3, 0.62].map((z) => <group key={z}>
          <Tube from={[s * 0.39, 0.035, z]} to={[s * 0.47, 0.035, z]} r={0.014} finish="steel" />
          <Tube from={[s * 0.47, 0.035, z]} to={[s * 0.48, 0.035, z]} r={0.022} finish="dark" />
        </group>)}
        {/* plate storage at the back */}
        <Beam from={[s * 0.36, 0.05, -0.47]} to={[s * 0.36, 0.3, -0.47]} w={0.05} d={0.05} />
        <Plates at={[s * 0.4, 0.26, -0.47]} dir={[s, 0, 0]} count={1} r={0.18} />
      </group>}</Both>
      <Beam from={[-0.36, 0.26, -0.47]} to={[0.36, 0.26, -0.47]} w={0.05} d={0.05} />
      <FloorBar from={[-0.36, -0.33]} to={[0.36, -0.33]} />
      {/* foot plate */}
      <FootPlate at={[0, PLATE_Y, 0.79]} normal={[0, 1, 0]} long={[0, 0, 1]} size={[0.78, 0.44]} />
      <Beam from={[-0.36, 0.018, 0.62]} to={[0.36, 0.018, 0.62]} w={0.05} d={0.03} face={[0, 1, 0]} />
      <Beam from={[-0.36, 0.018, 0.96]} to={[0.36, 0.018, 0.96]} w={0.05} d={0.03} face={[0, 1, 0]} />
      <HeldBarbell at={bar} length={1.9} plate={0.2} count={2} />
      <Carry at={bar} along={() => [1, 0, 0]}>
        <Tube from={[0, -0.21, 0]} to={[0, 0.21, 0]} r={PAD_R} finish="rubber" solid="soft" name="bar pad" />
        <Both>{(s) => <Tube key={s} from={[0, s * 0.2, 0]} to={[0, s * 0.216, 0]} r={PAD_R + 0.002} finish="dark" solid="ignore" />}</Both>
      </Carry>
    </>
  )
}

export const demos = [defineDemo({
  id: 'barbell_hip_thrust',
  name: { en: 'Barbell hip thrust', de: 'Hip Thrust mit Langhantel', fr: 'Hip thrust à la barre', ar: 'دفع الورك بالبار' },
  phases: ['drive', 'lower'],
  tempo: { out: 1.2, hold: 0.7, back: 1.7, rest: 0.35 },
  view: 38,
  elevation: 15,
  bounds: [[-0.98, 0, -0.66], [0.98, 0.98, 1.06]],
  muscles: { glutes: 1, hamstrings: 0.5, quads: 0.3, abs: 0.25 },
  pose: (k) => ({
    ...body(k),
    arms: { hand: add(bar(k), [HAND_X, 0, 0]), axis: [1, 0, 0], palm: [0, -1, 0.3], elbow: [1, -0.1, -0.35], r: 0.014 },
  }),
  expect: [
    { joint: 'hip', start: [60, 95], end: [-8, 14] },
    { joint: 'knee', start: [90, 125], end: [75, 100] },
    { joint: 'trunk', start: [-55, -30], end: [-98, -78] },
  ],
  Machine,
})]
