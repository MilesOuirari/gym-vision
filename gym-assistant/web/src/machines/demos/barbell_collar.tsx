import { Block, Both, Tube } from '../kit'
import { defineDemo, lerpN, type V3 } from '../demo'
import { Bench } from '../shared/gear'
import { At, Loaded, OlympicBar, onTrunk, SpringCollar } from '../shared/weights'
import { feetOn } from '../shared/body'

// Barbell hip thrust, upper back on the side of a bench, a collar holding the plates on each
// sleeve. The hips rise until the trunk is level and the shins are upright.
const EDGE: V3 = [0, 0.39, -0.4]
const ALONG = 0.37
const pitch = (k: number): number => lerpN(-48, -91, k)
const hips = (k: number): V3 => {
  const p = (pitch(k) * Math.PI) / 180
  return [0, EDGE[1] - ALONG * Math.cos(p) - 0.11 * Math.sin(p), EDGE[2] - ALONG * Math.sin(p) + 0.11 * Math.cos(p)]
}
const bar = (k: number): V3 => onTrunk(hips(k), pitch(k), 0.065, 0.168)

/** A clamp collar, big enough to see how it works: a red ring with a closing lever. */
function Clamp({ at }: { at: V3 }) {
  return (
    <group position={[at[0], at[1], at[2]]}>
      <Tube from={[-0.025, 0, 0]} to={[0.025, 0, 0]} r={0.062} finish="red" solid="ignore" />
      <Tube from={[-0.027, 0, 0]} to={[0.027, 0, 0]} r={0.028} finish="dark" solid="ignore" />
      <Block at={[0, 0.07, 0.02]} size={[0.04, 0.025, 0.1]} rot={[18, 0, 0]} finish="red" solid="ignore" />
    </group>
  )
}

function Machine() {
  return (
    <>
      {/* the bench stands across, so its long side takes the shoulder blades */}
      <group position={[0, 0, EDGE[2] - 0.1]} rotation={[0, Math.PI / 2, 0]}>
        <Bench hinge={[0, EDGE[1], 0.24]} back={0.8} seat={0.3} width={0.27} />
      </group>
      <At at={bar}>
        <OlympicBar solid="soft" />
        <Loaded from={0.66} count={1} r={0.225} thick={0.06} collar={false} />
        <Both>{(s) => <group key={s}><SpringCollar x={s * 0.748} r={0.033} finish="red" /></group>}</Both>
        <Tube from={[-0.17, 0, 0]} to={[0.17, 0, 0]} r={0.045} finish="pad" solid="soft" />
      </At>
      {/* a spare of each kind, on the floor in front */}
      <Clamp at={[0.78, 0.062, 0.42]} />
      <group position={[0, 0.036, 0.6]}><SpringCollar x={0.56} r={0.036} finish="red" /></group>
    </>
  )
}

export const demos = [defineDemo({
  id: 'hip_thrust',
  name: { en: 'Barbell hip thrust, collars fitted', de: 'Hip Thrust mit gesicherten Scheiben', fr: 'Hip thrust, disques verrouillés', ar: 'دفع الورك بالبار مع أقفال الأوزان' },
  phases: ['push', 'lower'],
  tempo: { out: 1.2, hold: 0.6, back: 1.6, rest: 0.4 },
  path: false,
  view: 55,
  elevation: 14,
  bounds: [[-1.15, 0, -1.0], [1.15, 1.15, 0.75]],
  muscles: { glutes: 1, hamstrings: 0.6, quads: 0.3 },
  pose: (k) => ({
    hips: hips(k),
    pelvis: { pitch: pitch(k) },
    head: { pitch: lerpN(14, 36, k) },
    legs: { ...feetOn(0.15, 0.39, 8), knee: [0.1, 1, 0.3] },
    arms: { hand: [0.36, bar(k)[1], bar(k)[2]], axis: [1, 0, 0], palm: [0, -0.7, 0.7], elbow: [1, -0.4, -0.3] },
  }),
  expect: [
    { joint: 'hip', start: [55, 100], end: [0, 20] },
    { joint: 'knee', start: [90, 130], end: [75, 105] },
  ],
  Machine,
})]
