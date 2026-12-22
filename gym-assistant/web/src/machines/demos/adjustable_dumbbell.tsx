import { Beam, Block, Both, Carry, FloorBar, Tube } from '../kit'
import { defineDemo, lerpN, type V3 } from '../demo'
import { Bench } from '../shared/gear'
import { feetOn } from '../shared/body'

// Seated on a bench with the back upright: from just above the shoulders to nearly straight
// arms overhead. The cradles the dumbbells came out of stand on either side.
const HIPS: V3 = [0, 0.54, -0.02]
const hand = (k: number): V3 => [lerpN(0.45, 0.27, k), lerpN(1.17, 1.625, k), lerpN(0.07, 0.02, k)]

/** A selector dumbbell: a handle through two stacks of nested plates, an orange dial at each end. */
function Adjustable() {
  return (
    <group>
      <Tube from={[0, -0.075, 0]} to={[0, 0.075, 0]} r={0.016} finish="touch" solid="ignore" />
      {[1, -1].map((s) => (
        <group key={s}>
          {[0, 1, 2, 3, 4].map((i) => (
            <Block key={i} at={[0, s * (0.084 + i * 0.019), 0]} size={[0.14 - i * 0.008, 0.015, 0.14 - i * 0.008]} radius={0.006} finish="iron" solid="ignore" />
          ))}
          <Tube from={[0, s * 0.175, 0]} to={[0, s * 0.198, 0]} r={0.045} finish="red" solid="ignore" />
          <Tube from={[0, s * 0.198, 0]} to={[0, s * 0.205, 0]} r={0.018} finish="steel" solid="ignore" />
        </group>
      ))}
    </group>
  )
}

/** The tray each one docks in, with the plates it left behind. */
function Cradle({ x }: { x: number }) {
  return (
    <group>
      <Beam from={[x, 0.02, 0.05]} to={[x, 0.36, 0.05]} w={0.08} d={0.08} />
      <FloorBar from={[x, -0.2]} to={[x, 0.3]} />
      <Block at={[x, 0.375, 0.05]} size={[0.19, 0.03, 0.44]} finish="dark" name="tray" />
      {[1, -1].map((s) => (
        <group key={s}>
          <Block at={[x, 0.42, 0.05 + s * 0.21]} size={[0.19, 0.1, 0.02]} finish="accent" name="tray" />
          {[0, 1].map((i) => <Block key={i} at={[x, 0.455, 0.05 + s * (0.13 + i * 0.035)]} size={[0.14, 0.13, 0.018]} radius={0.006} finish="iron" solid="ignore" />)}
        </group>
      ))}
    </group>
  )
}

function Machine() {
  return (
    <>
      <Bench hinge={[0, 0.465, -0.1]} incline={84} back={0.8} seat={0.34} />
      <Both>{(s) => <Cradle key={s} x={s * 0.62} />}</Both>
      <Both>{(s) => (
        <Carry key={s} at={(k) => { const p = hand(k); return [s * p[0], p[1], p[2]] }} along={() => [1, 0, 0]}>
          <Adjustable />
        </Carry>
      )}</Both>
    </>
  )
}

export const demos = [defineDemo({
  id: 'shoulder_press',
  name: { en: 'Seated dumbbell shoulder press', de: 'Schulterdrücken mit Kurzhanteln', fr: 'Développé épaules assis', ar: 'ضغط الكتف بالدمبل جالسًا' },
  phases: ['press', 'lower'],
  view: 30,
  bounds: [[-0.85, 0, -0.6], [0.85, 1.75, 0.7]],
  muscles: { front_delts: 1, side_delts: 0.8, triceps: 0.6 },
  pose: (k) => ({
    hips: HIPS,
    pelvis: { pitch: -6 },
    head: { pitch: 4 },
    girdle: { back: 0.01 },
    legs: feetOn(0.22, 0.42, 14),
    arms: { hand: hand(k), axis: [1, 0, 0], palm: [0, 0, 1], elbow: [1, -0.55, 0.2] },
  }),
  expect: [
    { joint: 'elbow', start: [100, 145], end: [0, 35] },
    { joint: 'shoulder', start: [45, 90], end: [145, 180] },
  ],
  Machine,
})]
