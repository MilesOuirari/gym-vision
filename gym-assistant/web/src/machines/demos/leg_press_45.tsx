import { Beam, Both, Cushion, FloorBar, FootPlate, Handle, Plates, Shift, Tube } from '../kit'
import { add, addScaled } from '../../three/vec'
import { CONTACT, defineDemo, lerpN, type V3 } from '../demo'

// Lying back at 45°, feet shoulder-width on a sled that runs on rails at 45°. The knees bend
// to about a right angle without the pelvis rolling off the pad, then push the sled away.
const S = Math.SQRT1_2
const RAIL: V3 = [0, S, S] // the way the sled is pushed
const HIPS: V3 = [0, 0.44, -0.3]
const BACK = -52
const trunk: V3 = [0, Math.cos((BACK * Math.PI) / 180), Math.sin((BACK * Math.PI) / 180)]
const chest: V3 = [0, -trunk[2], trunk[1]] // out of the back pad
const NEAR = 0.685 // hips to plate at the bottom
const FAR = 0.905 // almost straight, never locked
// the feet stand high enough on the plate for the ankles
const FEET: V3 = addScaled(HIPS, [0, S, -S], 0.115)
const plateAt = (k: number): V3 => addScaled(FEET, RAIL, lerpN(FAR, NEAR, k))
const P0 = plateAt(0)
const railFrom = (x: number): V3 => [x, 0.16, -0.02]
const railTo = (x: number): V3 => [x, 1.42, 1.24]

function Machine() {
  const hub = addScaled(P0, RAIL, 0.055)
  return (
    <>
      <Cushion at={addScaled(addScaled(HIPS, trunk, 0.27), chest, -CONTACT.hipToBack)} normal={chest} long={trunk} size={[0.44, 0.62]} thick={0.08} />
      <Cushion at={addScaled(addScaled(HIPS, trunk, 0.68), chest, -0.01)} normal={chest} long={trunk} size={[0.26, 0.18]} thick={0.06} />
      <Cushion at={add(HIPS, [0, -0.072, 0.06])} normal={[0, 0.94, -0.34]} long={[0, 0.34, 0.94]} size={[0.44, 0.24]} thick={0.07} />
      <Beam from={[0, 0.06, -0.24]} to={[0, 0.3, -0.27]} w={0.1} d={0.1} />
      <Beam from={[0, 0.08, -0.84]} to={[0, 0.55, -0.74]} w={0.07} d={0.07} />
      <Beam from={[0, 0.26, -0.3]} to={addScaled(addScaled(HIPS, trunk, 0.6), chest, -0.2)} w={0.07} d={0.06} />
      <FloorBar from={[0, -0.9]} to={[0, 1.2]} w={0.08} />
      <FloorBar from={[-0.42, -0.84]} to={[0.42, -0.84]} />
      <FloorBar from={[-0.5, 1.2]} to={[0.5, 1.2]} />
      <Both>{(s) => <group key={s}>
        <Tube from={railFrom(s * 0.33)} to={railTo(s * 0.33)} r={0.022} finish="steel" />
        <Beam from={[s * 0.33, 0.03, 1.2]} to={[s * 0.33, 1.42, 1.24]} w={0.06} d={0.06} />
        <Beam from={[0, 0.08, -0.02]} to={[s * 0.33, 0.16, -0.02]} w={0.06} d={0.05} />
        <Tube from={[s * 0.05, 0.3, -0.27]} to={[s * 0.33, 0.33, -0.27]} r={0.016} />
        <Handle from={[s * 0.33, 0.33, -0.33]} to={[s * 0.33, 0.33, -0.17]} />
      </group>}</Both>
      <Beam from={[-0.36, 1.42, 1.24]} to={[0.36, 1.42, 1.24]} w={0.06} d={0.06} />
      <Shift by={(k) => addScaled([0, 0, 0], RAIL, lerpN(FAR, NEAR, k) - FAR)}>
        <FootPlate at={P0} normal={[0, -S, -S]} long={[0, S, -S]} size={[0.56, 0.46]} />
        <Beam from={add(hub, [-0.4, 0, 0])} to={add(hub, [0.4, 0, 0])} w={0.06} d={0.05} face={[0, S, S]} finish="accent" />
        <Both>{(s) => <group key={s}>
          <Beam from={addScaled(add(hub, [s * 0.33, 0, 0]), RAIL, -0.1)} to={addScaled(add(hub, [s * 0.33, 0, 0]), RAIL, 0.12)} w={0.075} d={0.075} finish="dark" />
          <Plates at={add(hub, [s * 0.43, 0, 0])} dir={[s, 0, 0]} count={2} r={0.215} />
        </group>}</Both>
      </Shift>
    </>
  )
}

export const demos = [defineDemo({
  id: 'leg_press',
  name: { en: 'Leg press', de: 'Beinpresse', fr: 'Presse à cuisses', ar: 'ضغط الساقين' },
  phases: ['lower', 'push'],
  tempo: { out: 2, hold: 0.25, back: 1.4, rest: 0.35 },
  view: 78,
  bounds: [[-0.62, 0, -0.95], [0.62, 1.55, 1.3]],
  muscles: { quads: 1, glutes: 0.8, hamstrings: 0.35, adductors: 0.3 },
  pose: (k) => ({
    hips: HIPS,
    pelvis: { pitch: BACK },
    head: { pitch: 14 },
    legs: { foot: add(plateAt(k), [0.13, 0, 0]), up: [0, -S, -S], forward: [0.12, S, -S], knee: [0.2, 1, -0.2] },
    arms: { hand: [0.33, 0.33, -0.25], axis: [0, 0, 1], palm: [-0.3, -1, 0], elbow: [0.6, -0.3, -1] },
  }),
  expect: [
    { joint: 'ankle', start: [-25, 5], end: [-40, -10] },
    { joint: 'knee', start: [5, 35], end: [85, 115] },
    { joint: 'hip', start: [70, 105], end: [105, 135] },
  ],
  Machine,
})]
