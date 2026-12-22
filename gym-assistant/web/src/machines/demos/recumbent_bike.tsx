import { Beam, Bent, Block, Both, Console, Cushion, FloorBar, Handle, Tube } from '../kit'
import { defineDemo, type V3 } from '../demo'
import { backPad, seatPad } from '../shared/body'
import { CrankSet, legsApart, pedalStroke, Ring } from '../shared/cardio'

const HIPS: V3 = [0, 0.55, -0.4]
const PITCH = -24
const CRANK: V3 = [0, 0.43, 0.4]
/** t = 0 with the left pedal nearest the seat, half a turn later it is furthest away. The toes point up. */
const foot = pedalStroke({ centre: CRANK, r: 0.165, from: -84, sole: 52, rock: 9 })
const HAND: V3 = [0.29, 0.56, -0.17]

function Machine() {
  return (
    <>
      <FloorBar from={[-0.3, -0.82]} to={[0.3, -0.82]} />
      <FloorBar from={[-0.3, 0.92]} to={[0.3, 0.92]} />
      <Beam from={[0, 0.07, -0.82]} to={[0, 0.07, 0.92]} w={0.12} d={0.08} face={[0, 1, 0]} />
      <Beam from={[0, 0.27, -0.78]} to={[0, 0.27, -0.1]} w={0.07} d={0.06} face={[0, 1, 0]} finish="steel" />
      <Beam from={[0, 0.08, -0.76]} to={[0, 0.27, -0.72]} w={0.08} d={0.06} />
      <Beam from={[0, 0.08, 0.0]} to={[0, 0.27, -0.12]} w={0.08} d={0.06} />
      <Block at={[0, 0.32, -0.4]} size={[0.17, 0.06, 0.24]} radius={0.015} finish="accent" name="seat carriage" />
      <Tube from={[0.08, 0.32, -0.3]} to={[0.21, 0.35, -0.26]} r={0.01} finish="steel" />
      <Tube from={[0.19, 0.345, -0.266]} to={[0.24, 0.357, -0.25]} r={0.015} finish="red" />
      <Cushion {...seatPad(HIPS, 0.03)} size={[0.44, 0.42]} thick={0.08} name="seat" />
      <Cushion {...backPad(HIPS, PITCH, 0.3)} size={[0.42, 0.52]} thick={0.07} name="backrest" />
      <Beam from={[0, 0.34, -0.5]} to={[0, 0.98, -0.83]} w={0.09} d={0.04} />
      <Both>{(s) => <group key={s}>
        <Bent points={[[s * 0.1, 0.36, -0.46], [s * 0.27, 0.39, -0.46], [s * 0.29, 0.46, -0.45], [s * 0.29, 0.53, -0.37], [s * 0.29, 0.551, -0.22], [s * 0.29, 0.58, -0.06]]} r={0.016} finish="frame" tension={0.3} />
        <Handle from={[s * 0.29, 0.5476, -0.24]} to={[s * 0.29, 0.58, -0.06]} r={0.0185} />
        <Tube from={[s * 0.06, CRANK[1], 0.52]} to={[s * 0.077, CRANK[1], 0.52]} r={0.2} finish="frame" solid="ignore" segments={52} />
        <Ring at={[s * 0.077, CRANK[1], 0.52]} r={0.2} tube={0.007} finish="accent" />
      </group>}</Both>
      <Block at={[0, 0.4, 0.58]} size={[0.13, 0.56, 0.6]} radius={0.06} finish="dark" name="housing" />
      <Beam from={[0, 0.5, 0.76]} to={[0, 1.1, 0.64]} w={0.09} d={0.07} />
      <Bent points={[[0.21, 1.02, 0.48], [0.22, 1.03, 0.57], [0.14, 1.03, 0.65], [-0.14, 1.03, 0.65], [-0.22, 1.03, 0.57], [-0.21, 1.02, 0.48]]} r={0.016} finish="touch" />
      <Console at={[0, 1.2, 0.62]} normal={[0, 0.3, -1]} size={[0.36, 0.25]} />
      <CrankSet centre={CRANK} r={0.165} foot={foot} x={0.085} />
    </>
  )
}

export const demos = [defineDemo({
  id: 'cycling',
  name: { en: 'Recumbent cycling', de: 'Liegeradfahren', fr: 'Vélo semi-allongé', ar: 'ركوب الدراجة المائلة' },
  cycle: 1,
  phases: ['pedal'],
  view: 70,
  bounds: [[-0.36, 0, -0.95], [0.36, 1.36, 1.0]],
  muscles: { quads: 1, glutes: 0.75, hamstrings: 0.65, calves: 0.4, hip_flexors: 0.35 },
  pose: (_, t) => ({
    hips: HIPS,
    pelvis: { pitch: PITCH },
    head: { pitch: 14 },
    legs: legsApart(foot, t),
    arms: { hand: HAND, axis: [0, 0.18, 1], palm: [-1, -0.2, 0], elbow: [0.5, -0.6, -1], r: 0.0185 },
  }),
  expect: [
    { joint: 'knee', side: 'left', start: [80, 115], end: [12, 40] },
    { joint: 'knee', side: 'right', start: [12, 40], end: [80, 115] },
    { joint: 'trunk', start: [-35, -15], end: [-35, -15] },
    { joint: 'elbow', start: [15, 60], end: [15, 60] },
  ],
  Machine,
})]
