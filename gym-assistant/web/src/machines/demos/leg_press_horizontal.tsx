import { Beam, Block, Both, Cable, Cushion, FloorBar, FootPlate, Handle, Pulley, Shift, stackTop, Tube, WeightStack } from '../kit'
import { add } from '../../three/vec'
import { CONTACT, defineDemo, lerpN, type V3 } from '../demo'
import { backPad } from '../shared/body'
import { onTrunk } from '../shared/legs_a'

// Seated and slightly reclined, feet on an upright plate that rolls away on two level rods.
// Hips and back stay in the seat; the knees go from a right angle to almost straight.
const HIPS: V3 = [0, 0.56, -0.28]
const LEAN = -24
const NEAR = 0.62 // hips to sole, along the rods, at the start
const FAR = 0.945
const reachOf = (k: number): number => lerpN(NEAR, FAR, k)
const FOOT_Y = 0.63
const TILT = 8 // the plate leans a little away at the top
const c = Math.cos((TILT * Math.PI) / 180), s8 = Math.sin((TILT * Math.PI) / 180)
const N: V3 = [0, s8, -c] // out of the plate, toward the feet
const UPWARD: V3 = [0, c, s8]
const soleAt = (k: number): V3 => [0, FOOT_Y, HIPS[2] + reachOf(k)]
const P0 = soleAt(0)
const T = onTrunk(HIPS, LEAN)
const SEAT = HIPS[1] - CONTACT.hipToSeat
const STACK: readonly [number, number] = [-0.56, 0.32]
const H = 1.5
const RAIL_Y = 0.2
const Z0 = 0.16
const Z1 = 1.12

function Machine() {
  const hub: V3 = [0, 0.5, P0[2] + 0.06]
  return (
    <>
      <Cushion at={add(HIPS, [0, -CONTACT.hipToSeat, 0.1])} normal={[0, 1, -0.1]} long={[0, 0.1, 1]} size={[0.44, 0.44]} thick={0.08} />
      <Cushion {...backPad(HIPS, LEAN, 0.3)} size={[0.42, 0.62]} thick={0.08} />
      <Cushion at={T.p(0, 0.72, -0.045)} normal={T.front} long={T.up} size={[0.24, 0.17]} thick={0.06} name="head pad" />
      <Beam from={T.p(0, 0.02, -0.2)} to={T.p(0, 0.8, -0.2)} w={0.08} d={0.06} face={T.front} />
      <Block at={T.p(0, 0.72, -0.14)} size={[0.07, 0.07, 0.1]} solid="ignore" />
      <Beam from={[0, 0.05, -0.62]} to={T.p(0, 0.34, -0.22)} w={0.07} d={0.07} />
      <Beam from={[0, 0.05, -0.2]} to={[0, SEAT - 0.09, -0.2]} w={0.1} d={0.12} />
      <Beam from={[0, SEAT - 0.115, -0.4]} to={[0, SEAT - 0.095, 0]} w={0.09} d={0.05} face={[0, 1, 0]} />
      <FloorBar from={[0, -0.68]} to={[0, Z1 + 0.04]} w={0.09} />
      <FloorBar from={[-0.34, -0.62]} to={[0.34, -0.62]} />
      <FloorBar from={[-0.34, Z1]} to={[0.34, Z1]} />
      <FloorBar from={[-0.56, 0.2]} to={[0.26, 0.2]} />
      <Both>{(s) => <group key={s}>
        {/* the two level rods the plate rolls on */}
        <Tube from={[s * 0.16, RAIL_Y, Z0]} to={[s * 0.16, RAIL_Y, Z1]} r={0.021} finish="steel" />
        <Beam from={[s * 0.16, 0.04, Z1]} to={[s * 0.16, RAIL_Y + 0.03, Z1]} w={0.06} d={0.06} />
        <Beam from={[s * 0.16, 0.04, Z0]} to={[s * 0.16, RAIL_Y + 0.03, Z0]} w={0.06} d={0.06} />
        {/* side handles */}
        <Tube from={[s * 0.05, SEAT - 0.115, -0.2]} to={[s * 0.3, SEAT - 0.115, -0.2]} r={0.017} />
        <Tube from={[s * 0.3, SEAT - 0.115, -0.2]} to={[s * 0.3, SEAT + 0.03, -0.2]} r={0.017} />
        <Handle from={[s * 0.3, SEAT + 0.03, -0.22]} to={[s * 0.3, SEAT + 0.03, -0.07]} />
      </group>}</Both>
      <Shift by={(k) => [0, 0, reachOf(k) - NEAR]}>
        <FootPlate at={P0} normal={N} long={UPWARD} size={[0.56, 0.48]} />
        <Beam from={add(hub, [-0.2, 0.12, 0])} to={add(hub, [0.2, 0.12, 0])} w={0.07} d={0.05} finish="accent" />
        <Both>{(s) => <group key={s}>
          <Beam from={[s * 0.16, RAIL_Y + 0.02, P0[2] + 0.14]} to={[s * 0.16, 0.74, P0[2] + 0.07]} w={0.055} d={0.06} finish="accent" />
          <Beam from={[s * 0.16, RAIL_Y, P0[2] + 0.02]} to={[s * 0.16, RAIL_Y, P0[2] + 0.24]} w={0.075} d={0.075} face={[0, 1, 0]} finish="dark" name="slide" />
        </group>}</Both>
        <Beam from={[-0.16, RAIL_Y, P0[2] + 0.14]} to={[0.16, RAIL_Y, P0[2] + 0.14]} w={0.06} d={0.05} finish="accent" />
      </Shift>
      <WeightStack at={STACK} yaw={90} height={H} chosen={8} lift={(k) => 0.33 * k} />
      {/* the cover beside the seat */}
      <Block at={[STACK[0] - 0.1, 0.72, STACK[1]]} size={[0.02, 1.3, 0.34]} finish="dark" name="cover" />
      <Block at={[STACK[0] + 0.09, 0.98, STACK[1]]} size={[0.012, 0.86, 0.25]} finish="mat" solid="ignore" name="cover" />
      {/* cable: from the slide over the front pulley, under the stack tower and up to its top */}
      <Pulley at={[0, RAIL_Y - 0.01, Z0 + 0.02]} axis={[0, 1, 0]} r={0.05} />
      <Pulley at={[STACK[0], stackTop(H) + 0.01, STACK[1] + 0.05]} axis={[1, 0, 0]} />
      <Pulley at={[STACK[0], 0.2, Z0 - 0.02]} axis={[1, 0, 0]} r={0.05} />
      <Cable path={(k) => [[0, RAIL_Y, P0[2] + 0.14 + reachOf(k) - NEAR], [0, RAIL_Y, Z0 + 0.07], [0, RAIL_Y, Z0 - 0.03], [STACK[0], RAIL_Y, Z0 - 0.03]]} />
      <Cable path={() => [[STACK[0], RAIL_Y, Z0 - 0.07], [STACK[0], stackTop(H) + 0.02, STACK[1] - 0.005]]} />
    </>
  )
}

export const demos = [defineDemo({
  id: 'seated_leg_press',
  name: { en: 'Seated leg press', de: 'Beinpresse sitzend', fr: 'Presse à cuisses assise', ar: 'ضغط الساقين جالسًا' },
  phases: ['push', 'return'],
  tempo: { out: 1.4, hold: 0.3, back: 2, rest: 0.3 },
  view: 66,
  bounds: [[-0.76, 0, -0.85], [0.5, 1.55, 1.2]],
  muscles: { quads: 1, glutes: 0.8, hamstrings: 0.3, adductors: 0.3, calves: 0.2 },
  pose: (k) => {
    const foot = soleAt(k)
    return {
      hips: HIPS,
      pelvis: { pitch: LEAN },
      head: { pitch: 8 },
      legs: { foot: [0.14, foot[1], foot[2]], up: N, forward: [0.14, UPWARD[1], UPWARD[2]], knee: [0.18, 1, 0.3] },
      arms: { hand: [0.3, SEAT + 0.03, -0.15], axis: [0, 0, 1], palm: [-0.35, -1, 0], elbow: [0.6, -0.3, -1] },
    }
  },
  expect: [
    { joint: 'knee', start: [80, 110], end: [5, 35] },
    { joint: 'hip', start: [95, 130], end: [55, 85] },
    { joint: 'trunk', start: [-32, -12], end: [-32, -12] },
  ],
  Machine,
})]
