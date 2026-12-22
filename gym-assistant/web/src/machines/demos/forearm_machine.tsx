import { add, addScaled } from '../../three/vec'
import { Beam, Both, Cable, Cushion, FloorBar, Handle, Pivot, Pulley, stackTop, Swing, Tube, WeightStack } from '../kit'
import { BODY, CONTACT, defineDemo, lerpN, STANDING_HIP, type V3 } from '../demo'
import { at, elev, handleOf, leftShoulder, upperArmAt } from '../shared/arms'

// Standing at the small unit with both forearms lying on its rest, palms up. The handles turn
// on shafts in line with the wrists, so only the hands move: down and open, then curled up.
const HIPS: V3 = [0, STANDING_HIP - 0.012, -0.04]
const LEAN = 3
const S = leftShoulder(HIPS, LEAN)
const ARM = upperArmAt(S, -72)
const FORE = -4 // the rest slopes a touch away
const E = ARM.elbow
const W = addScaled(E, elev(FORE), BODY.forearm) // the wrist joint, and the handles' shaft
const PALM = elev(FORE + 90)
const DOWN = -38
const UP = 42
const flex = (k: number): number => lerpN(DOWN, UP, k)
const grip = (k: number): V3 => handleOf(E, elev(FORE), [1, 0, 0], PALM, 0.016, flex(k))
const G = grip(0)
const XS = 0.33
const POST_Z = E[2] + 0.19
const STACK_Z = W[2] + 0.42
const HEIGHT = 1.36
const CAM = 0.06

function Machine() {
  const rest = addScaled([0, E[1], E[2]], elev(FORE), 0.128)
  const top = stackTop(HEIGHT)
  const hub = elev(FORE + DOWN)
  return (
    <>
      <FloorBar from={[0, 0.2]} to={[0, STACK_Z]} w={0.08} />
      <FloorBar from={[-0.27, 0.22]} to={[0.27, 0.22]} />
      <Beam from={[0, 0.05, POST_Z + 0.04]} to={[0, rest[1] - 0.14, POST_Z + 0.02]} w={0.1} d={0.1} />
      <Beam from={[0, rest[1] - 0.32, POST_Z + 0.02]} to={[0, rest[1] - 0.12, POST_Z + 0.02]} w={0.07} d={0.07} finish="steel" />
      <Tube from={[0.05, rest[1] - 0.24, POST_Z + 0.03]} to={[0.1, rest[1] - 0.24, POST_Z + 0.03]} r={0.012} finish="red" solid="ignore" />
      <Cushion at={addScaled(rest, PALM, -CONTACT.forearm + 0.004)} normal={PALM} long={elev(FORE)} size={[0.58, 0.19]} thick={0.055} name="forearm rest" />
      {/* bracket under the rest that carries the two bearings beside the wrists */}
      <Beam from={[-XS, rest[1] - 0.12, POST_Z + 0.02]} to={[XS, rest[1] - 0.12, POST_Z + 0.02]} w={0.06} d={0.045} face={[0, 1, 0]} />
      <Both>{(s) => <group key={s}>
        <Beam from={[s * XS, rest[1] - 0.13, POST_Z + 0.02]} to={at(s * XS, W)} w={0.03} d={0.045} />
        <Pivot at={at(s * XS, W)} r={0.036} width={0.05} />
      </group>}</Both>
      <Swing pivot={W} angle={(k) => DOWN - flex(k)}>
        <Both>{(s) => <group key={s}>
          <Tube from={at(s * (XS + 0.03), W)} to={at(s * (XS + 0.055), W)} r={0.04} finish="accent" name="hub" />
          <Beam from={at(s * (XS + 0.042), W)} to={at(s * (XS + 0.042), addScaled(G, hub, 0.012))} w={0.02} d={0.036} face={elev(FORE + DOWN + 90)} finish="accent" />
          <Tube from={at(s * (XS + 0.05), G)} to={at(s * (G[0] - 0.075), G)} r={0.012} finish="steel" solid="ignore" />
          <Handle from={at(s * (G[0] + 0.065), G)} to={at(s * (G[0] - 0.065), G)} />
        </group>}</Both>
        <Tube from={at(-G[0] + 0.075, G)} to={at(G[0] - 0.075, G)} r={0.012} finish="steel" solid="ignore" />
        <Tube from={at(-XS - 0.085, W)} to={at(-XS - 0.065, W)} r={CAM} finish="accent" segments={36} name="cam" />
        <Tube from={at(-XS - 0.09, W)} to={at(-XS - 0.03, W)} r={0.02} finish="steel" solid="ignore" />
      </Swing>
      <Cable path={() => [at(-XS - 0.075, add(W, [0, CAM, 0])), [-XS - 0.075, W[1] + CAM, STACK_Z - 0.04]]} />
      <Beam from={[-XS - 0.09, W[1] + CAM + 0.045, STACK_Z]} to={[-0.12, W[1] + CAM + 0.045, STACK_Z]} w={0.05} d={0.035} face={[0, 1, 0]} />
      <Pulley at={[-XS - 0.035, W[1] + CAM, STACK_Z - 0.03]} axis={[0, 1, 0]} r={0.04} />
      <Cable path={() => [[-XS - 0.035, W[1] + CAM, STACK_Z + 0.01], [0, W[1] + CAM, STACK_Z + 0.01]]} />
      <Pulley at={[0, W[1] + CAM + 0.03, STACK_Z + 0.01]} axis={[0, 0, 1]} r={0.03} />
      <Beam from={[0, top + 0.03, STACK_Z]} to={[0, W[1] + CAM, STACK_Z]} w={0.03} d={0.03} finish="dark" />
      <WeightStack at={[0, STACK_Z]} height={HEIGHT} width={0.2} plates={12} chosen={3} lift={(k) => 0.09 * k} />
    </>
  )
}

export const demos = [defineDemo({
  id: 'wrist_curl',
  name: { en: 'Machine wrist curl', de: 'Handgelenkbeugen an der Maschine', fr: 'Flexion des poignets à la machine', ar: 'ثني الرسغ على الجهاز' },
  phases: ['curl', 'lower'],
  tempo: { out: 1.1, hold: 0.4, back: 1.5 },
  view: 62,
  elevation: 14,
  bounds: [[-0.5, 0, -0.25], [0.45, 1.76, 0.95]],
  muscles: { forearms: 1 },
  pose: (k) => ({
    hips: HIPS,
    pelvis: { pitch: LEAN },
    head: { pitch: 16 },
    legs: { foot: [0.15, 0, -0.03], forward: [0.2, 0, 1] },
    arms: { hand: grip(k), axis: [1, 0, 0], palm: PALM, elbow: ARM.dir, flex: flex(k) },
  }),
  expect: [
    { joint: 'wrist', start: [-55, -25], end: [35, 65] },
    { joint: 'elbow', start: [55, 90], end: [55, 90] },
    { joint: 'shoulder', start: [5, 35], end: [5, 35] },
    { joint: 'trunk', start: [-5, 12], end: [-5, 12] },
  ],
  Machine,
})]
