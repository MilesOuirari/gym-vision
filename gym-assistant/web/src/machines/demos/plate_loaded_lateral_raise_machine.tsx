import { add, addScaled, normalize } from '../../three/vec'
import { Beam, Both, Cushion, FloorBar, Handle, Pivot, Plates, Swing, Tube } from '../kit'
import { BODY, CONTACT, defineDemo, lerpN, type V3 } from '../demo'
import { handleOf, leftShoulder, raiseAt, SeatOnPost } from '../shared/arms'
import { chestPad, trunkOf } from '../shared/body'

// Seated facing the machine, chest on the angled pad. Two short levers with elbow pads turn
// on shafts in front of the shoulders, in line with them; each carries its own small plates.
const HIPS: V3 = [0, 0.55, -0.22]
const LEAN = 17
const S = leftShoulder(HIPS, LEAN)
const F = trunkOf(LEAN).front
const LOW = 12
const HIGH = 86
const away = (k: number): number => lerpN(LOW, HIGH, k)
const A = raiseAt(S, F, LOW)
const AHEAD = 0.43 // the levers' plane, in front of the hands
const P = addScaled(S, F, AHEAD)
const PAD = chestPad(HIPS, LEAN, 0.33)
const mirror = (s: number, p: V3): V3 => [s * p[0], p[1], p[2]]

const handAt = (a: number) => {
  const r = raiseAt(S, F, a)
  const palm: V3 = [-r.out[0], -r.out[1], -r.out[2]]
  return { hand: handleOf(r.p(BODY.upperArm), F, r.along, palm, 0.017), axis: r.along, palm, elbow: r.along, r: 0.017 }
}
const G = handAt(LOW).hand

function Machine() {
  const side = CONTACT.upperArmSide + 0.004
  const railO = side + 0.085
  const bridge = addScaled(P, F, 0.07) // the crossbar with the bearings
  const top: V3 = [0, bridge[1], bridge[2]]
  const foot: V3 = [0, 0.05, 0.3]
  return (
    <>
      <FloorBar from={[0, -0.5]} to={[0, 0.5]} />
      <FloorBar from={[-0.28, -0.5]} to={[0.28, -0.5]} />
      <FloorBar from={[-0.36, 0.5]} to={[0.36, 0.5]} />
      <SeatOnPost hips={HIPS} z={-0.22} size={[0.34, 0.36]} forward={0.03} />
      <Beam from={foot} to={[0, 0.62, 0.26]} w={0.08} d={0.09} />
      <Beam from={[0, 0.58, 0.255]} to={add(top, [0, 0.02, 0])} w={0.07} d={0.07} />
      <Beam from={[0, 0.8, 0.27]} to={addScaled(PAD.at, F, 0.07)} w={0.05} d={0.05} face={[0, 1, 0]} />
      <Cushion {...PAD} size={[0.28, 0.36]} />
      <Beam from={[-S[0] - 0.05, top[1], top[2]]} to={[S[0] + 0.05, top[1], top[2]]} w={0.06} d={0.06} face={[0, 1, 0]} />
      <Both>{(s) => <group key={s}>
        <Pivot at={mirror(s, bridge)} axis={F} r={0.048} width={0.09} />
        <Swing pivot={mirror(s, P)} axis={F} angle={(k) => s * (away(k) - LOW)}>
          <Tube from={mirror(s, addScaled(P, F, -0.02))} to={mirror(s, addScaled(P, F, 0.02))} r={0.05} finish="accent" name="hub" />
          <Beam from={mirror(s, P)} to={mirror(s, A.p(0.14, railO, AHEAD))} w={0.05} d={0.03} face={F} finish="accent" />
          <Beam from={mirror(s, A.p(0.13, railO, AHEAD))} to={mirror(s, A.p(0.3, railO, AHEAD))} w={0.05} d={0.03} face={F} finish="accent" />
          <Tube from={mirror(s, A.p(0.245, railO, AHEAD))} to={mirror(s, A.p(0.245, railO, -0.08))} r={0.017} finish="accent" />
          <Cushion at={mirror(s, A.p(0.235, side, 0.04))} normal={mirror(s, [-A.out[0], -A.out[1], -A.out[2]])} long={F} size={[0.15, 0.28]} thick={0.05} name="elbow pad" />
          <Tube from={mirror(s, A.p(0.3, railO, 0.36))} to={mirror(s, addScaled(G, A.along, 0.068))} r={0.012} finish="accent" solid="ignore" />
          <Tube from={mirror(s, A.p(0.24, railO, 0.36))} to={mirror(s, A.p(0.3, railO, 0.36))} r={0.012} finish="accent" solid="ignore" />
          <Handle from={mirror(s, addScaled(G, A.along, -0.06))} to={mirror(s, addScaled(G, A.along, 0.075))} r={0.017} />
          <Plates at={mirror(s, A.p(0.28, railO, AHEAD + 0.045))} dir={normalize(F)} count={2} r={0.14} thick={0.03} />
        </Swing>
      </group>}</Both>
    </>
  )
}

export const demos = [defineDemo({
  id: 'lateral_raise',
  name: { en: 'Seated lateral raise', de: 'Seitheben im Sitzen', fr: 'Élévation latérale assise', ar: 'الرفع الجانبي جالسًا' },
  phases: ['raise', 'lower'],
  tempo: { out: 1.3, hold: 0.4, back: 2 },
  view: 140,
  elevation: 13,
  bounds: [[-0.85, 0, -0.55], [0.85, 1.4, 0.62]],
  muscles: { side_delts: 1, front_delts: 0.3, rear_delts: 0.35, upper_traps: 0.3 },
  pose: (k) => ({
    hips: HIPS,
    pelvis: { pitch: LEAN },
    head: { pitch: -10 },
    legs: { foot: [0.24, 0, 0.2], forward: [0.35, 0, 1], knee: [0.4, 0.3, 1] },
    arms: handAt(away(k)),
  }),
  expect: [
    { joint: 'shoulder_out', start: [0, 25], end: [70, 92] },
    { joint: 'shoulder', start: [5, 30], end: [70, 95] },
    { joint: 'elbow', start: [75, 105], end: [75, 105] },
    { joint: 'trunk', start: [8, 30], end: [8, 30] },
  ],
  Machine,
})]
