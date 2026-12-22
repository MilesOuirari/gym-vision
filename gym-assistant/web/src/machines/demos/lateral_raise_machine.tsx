import { add } from '../../three/vec'
import { Beam, Both, Cushion, FloorBar, Handle, Pivot, Swing, Tube, WeightStack } from '../kit'
import { BODY, CONTACT, defineDemo, lerpN, type V3 } from '../demo'
import { handleOf, leftShoulder, raiseAt, RaiseCams, SeatOnPost } from '../shared/arms'
import { backPad } from '../shared/body'

// Seated with the back supported, elbows bent at a right angle. The two padded arms turn on
// shafts in line with the shoulder joints and lie against the outside of the upper arms.
const HIPS: V3 = [0, 0.55, 0.06]
const LEAN = -3
const S = leftShoulder(HIPS, LEAN)
const F: V3 = [0, 0, 1]
const LOW = 11
const HIGH = 86
const away = (k: number): number => lerpN(LOW, HIGH, k)
const A = raiseAt(S, F, LOW)
const BACK = backPad(HIPS, LEAN, 0.27)
const REAR = -0.21 // the levers swing behind the back pad
const P: V3 = [S[0], S[1], S[2] + REAR]
const COLUMN = P[2] - 0.08
const STACK_Z = -0.62
const HEIGHT = 1.42
const TOP = HEIGHT - 0.01
const mirror = (s: number, p: V3): V3 => [s * p[0], p[1], p[2]]

/** The left hand on its handle when the arm is `a` degrees from hanging. */
const handAt = (a: number) => {
  const r = raiseAt(S, F, a)
  const palm: V3 = [-r.out[0], -r.out[1], -r.out[2]]
  return { hand: handleOf(r.p(BODY.upperArm), F, r.along, palm, 0.017), axis: r.along, palm, elbow: r.along, r: 0.017 }
}
const G = handAt(LOW).hand

function Machine() {
  const side = CONTACT.upperArmSide + 0.004
  const railO = side + 0.085
  const onHandle = (d: number): V3 => add(G, [A.along[0] * d, A.along[1] * d, 0])
  return (
    <>
      <FloorBar from={[0, STACK_Z]} to={[0, 0.34]} />
      <FloorBar from={[-0.32, 0.28]} to={[0.32, 0.28]} />
      <FloorBar from={[-0.36, COLUMN]} to={[0.36, COLUMN]} />
      <SeatOnPost hips={HIPS} z={0.1} size={[0.38, 0.4]} forward={0.08} />
      <Cushion {...BACK} size={[0.3, 0.6]} />
      <Beam from={[0, 0.05, COLUMN]} to={[0, TOP - 0.02, COLUMN]} w={0.09} d={0.07} />
      <Beam from={add(BACK.at, [0, 0, -0.07])} to={[0, BACK.at[1], COLUMN]} w={0.06} d={0.05} face={[0, 1, 0]} />
      <Beam from={[-S[0] - 0.05, S[1], COLUMN]} to={[S[0] + 0.05, S[1], COLUMN]} w={0.07} d={0.05} face={[0, 1, 0]} />
      <Both>{(s) => <group key={s}>
        <Pivot at={[s * S[0], S[1], COLUMN + 0.02]} axis={F} r={0.05} width={0.08} />
        <Swing pivot={mirror(s, P)} axis={F} angle={(k) => s * (away(k) - LOW)}>
          <Tube from={mirror(s, add(P, [0, 0, -0.02]))} to={mirror(s, add(P, [0, 0, 0.025]))} r={0.05} finish="accent" name="hub" />
          <Beam from={mirror(s, P)} to={mirror(s, A.p(0.12, railO, REAR))} w={0.05} d={0.03} face={F} finish="accent" />
          <Beam from={mirror(s, A.p(0.11, railO, REAR))} to={mirror(s, A.p(0.26, railO, REAR))} w={0.05} d={0.03} face={F} finish="accent" />
          <Tube from={mirror(s, A.p(0.25, railO, REAR - 0.012))} to={mirror(s, A.p(0.25, railO, 0.3))} r={0.017} finish="accent" />
          <Cushion at={mirror(s, A.p(0.235, side, 0.045))} normal={mirror(s, [-A.out[0], -A.out[1], 0])} long={F} size={[0.15, 0.3]} thick={0.05} name="arm pad" />
          <Tube from={mirror(s, A.p(0.25, railO, 0.3))} to={mirror(s, onHandle(0.065))} r={0.013} finish="accent" solid="ignore" />
          <Handle from={mirror(s, onHandle(-0.06))} to={mirror(s, onHandle(0.075))} r={0.017} />
        </Swing>
      </group>}</Both>
      <RaiseCams shaft={[S[0], S[1], COLUMN - 0.06]} top={TOP} stackZ={STACK_Z} angle={(k) => away(k) - LOW} />
      <WeightStack at={[0, STACK_Z]} yaw={180} height={HEIGHT} lift={(k) => 0.13 * k} chosen={4} />
    </>
  )
}

export const demos = [defineDemo({
  id: 'lateral_raise',
  name: { en: 'Seated lateral raise', de: 'Seitheben im Sitzen', fr: 'Élévation latérale assise', ar: 'الرفع الجانبي جالسًا' },
  phases: ['raise', 'lower'],
  tempo: { out: 1.3, hold: 0.4, back: 2 },
  view: 28,
  elevation: 10,
  bounds: [[-0.72, 0, -0.76], [0.72, 1.45, 0.55]],
  muscles: { side_delts: 1, front_delts: 0.35, upper_traps: 0.3 },
  pose: (k) => ({
    hips: HIPS,
    pelvis: { pitch: LEAN },
    head: { pitch: 3 },
    legs: { foot: [0.18, 0, 0.5], forward: [0.2, 0, 1] },
    arms: handAt(away(k)),
  }),
  expect: [
    { joint: 'shoulder_out', start: [0, 25], end: [70, 92] },
    { joint: 'shoulder', start: [5, 30], end: [70, 95] },
    { joint: 'elbow', start: [75, 105], end: [75, 105] },
  ],
  Machine,
})]
