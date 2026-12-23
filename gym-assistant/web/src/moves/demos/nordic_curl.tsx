import { BODY, lerpN, type V3 } from '../../machines/demo'
import { Block, Tube } from '../../machines/kit'
import { trunkOf } from '../../machines/shared/body'
import { addScaled } from '../../three/vec'
import { defineMove } from '../demo'

// Kneeling on a cushion, the ankles held down under the front of a sofa. Knees to head stays one
// straight line that tips forward as slowly as the hamstrings can hold it; hands ready to catch.
const KNEE: V3 = [0, 0.086, 0]
const lean = (k: number): number => lerpN(1, 66, k)
const SOFA_FRONT = -0.36
const UNDER = 0.172

/** A plain sofa without arms: the frame on short legs, leaving room for the ankles under its front edge. */
function Sofa() {
  const deep = 0.72, z = SOFA_FRONT - deep / 2
  return (
    <group>
      <Block at={[0, UNDER + 0.085, z]} size={[1.0, 0.17, deep]} radius={0.035} finish="pad" solid="soft" name="sofa frame" />
      {[-0.248, 0.248].map((x) => <Block key={x} at={[x, UNDER + 0.215, z + 0.08]} size={[0.49, 0.11, deep - 0.18]} radius={0.045} finish="pad" solid="soft" name="sofa cushion" />)}
      <Block at={[0, UNDER + 0.4, SOFA_FRONT - deep + 0.09]} size={[1.0, 0.46, 0.18]} radius={0.07} finish="pad" solid="soft" name="sofa back" />
      {[-0.46, 0.46].map((x) => [SOFA_FRONT - 0.05, SOFA_FRONT - deep + 0.05].map((lz) => <Tube key={`${x}${lz}`} from={[x, 0, lz]} to={[x, UNDER + 0.01, lz]} r={0.022} finish="wood" />))}
    </group>
  )
}

function Machine() {
  return (
    <>
      <Block at={[0, 0.006, 0.45]} size={[0.7, 0.012, 1.5]} radius={0.004} finish="mat" solid="ignore" name="mat" />
      <Block at={[0, 0.022, -0.005]} size={[0.46, 0.028, 0.24]} radius={0.02} finish="touch" solid="soft" name="knee cushion" />
      <Sofa />
    </>
  )
}

export const demo = defineMove('nordic_curl', {
  phases: ['lower', 'pull'],
  tempo: { out: 3.2, hold: 0.25, back: 2, rest: 0.5 },
  view: 78,
  elevation: 7,
  bounds: [[-0.55, 0, -1.1], [0.55, 1.45, 1.25]],
  muscles: { hamstrings: 1, glutes: 0.5, calves: 0.35, lower_back: 0.35, abs: 0.3 },
  pose: (k) => ({
    hips: addScaled(KNEE, trunkOf(lean(k)).up, BODY.thigh),
    pelvis: { pitch: lean(k) },
    head: { pitch: lerpN(0, -16, k) },
    legs: { flex: 0, abduct: 0, bend: 93 - lean(k), ankle: 66 },
    arms: { flex: lerpN(12, 90, k), abduct: 14, bend: lerpN(122, 60, k), axis: [1, 0, 0], palm: [0, -0.2, 1] },
  }),
  expect: [
    { joint: 'knee', start: [82, 98], end: [15, 40] },
    { joint: 'hip', start: [-5, 8], end: [-5, 8] },
    { joint: 'trunk', start: [-3, 8], end: [55, 80] },
    { joint: 'spine', start: [-5, 6], end: [-5, 6] },
  ],
  Machine,
})
