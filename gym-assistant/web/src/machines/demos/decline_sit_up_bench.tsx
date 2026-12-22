import { Beam, Block, Both, Cushion, FloorBar, Handle, Tube } from '../kit'
import { add } from '../../three/vec'
import { defineDemo, lerpN, type V3 } from '../demo'
import { easeInOut } from '../../three/rig'
import { armsCrossed, chestOf, declineHook, RollerPair } from '../shared/core'

// Head-down on the sloping board, knees over the upper rollers and feet under the lower ones.
// The spine curls up off the board first, then the hips fold until the trunk is upright.
const HIPS: V3 = [0, 0.66, 0.12]
const hook = declineHook(HIPS, 22, -138)
const { board, surface: S, upper: UPPER, lower: LOWER, r: RR, lie: LIE } = hook
const curl = (k: number): number => lerpN(3, 40, easeInOut(Math.min(1, k * 1.45)))
const pelvis = (k: number): number => lerpN(LIE, -30, k ** 1.35)
const POST_Z = 0.42

function Machine() {
  const under = board.at(0, -0.12, S - 0.12)
  const lowEnd = board.at(0, 0.78, S - 0.12)
  return (
    <>
      <Cushion at={board.at(0, 0.37, S)} normal={board.front} long={board.up} size={[0.31, 1.0]} thick={0.075} />
      <Beam from={lowEnd} to={[0, 0.66, POST_Z]} w={0.075} d={0.06} face={board.front} />
      <Beam from={[0, 0.05, POST_Z]} to={[0, 0.7, POST_Z]} w={0.075} d={0.075} />
      <Beam from={[0, 0.7, POST_Z]} to={UPPER} w={0.055} d={0.055} finish="accent" />
      <Beam from={add(UPPER, [0, 0, 0])} to={[0, LOWER[1] + 0.02, LOWER[2] + 0.03]} w={0.05} d={0.05} finish="accent" solid="ignore" />
      <Block at={UPPER} size={[0.06, 0.06, 0.06]} finish="dark" />
      <RollerPair at={UPPER} r={RR} half={0.12} length={0.19} />
      <RollerPair at={LOWER} r={RR} half={0.12} length={0.18} />
      <Beam from={[0, 0.05, lowEnd[2] + 0.06]} to={add(lowEnd, [0, 0, 0.06])} w={0.07} d={0.07} />
      <Beam from={[0, 0.06, -0.1]} to={under} w={0.05} d={0.05} />
      <FloorBar from={[0, lowEnd[2] - 0.02]} to={[0, 0.72]} w={0.08} />
      <FloorBar from={[-0.32, 0.68]} to={[0.32, 0.68]} />
      <FloorBar from={[-0.28, lowEnd[2] + 0.04]} to={[0.28, lowEnd[2] + 0.04]} />
      <Both>{(s) => <group key={s}>
        <Tube from={[0, 0.6, POST_Z]} to={[s * 0.27, 0.6, POST_Z]} r={0.016} />
        <Handle from={[s * 0.27, 0.56, POST_Z]} to={[s * 0.27, 0.72, POST_Z - 0.03]} />
      </group>}</Both>
    </>
  )
}

export const demos = [defineDemo({
  id: 'decline_sit_up',
  name: { en: 'Decline sit-up', de: 'Sit-up auf der Schrägbank', fr: 'Redressement assis sur banc décliné', ar: 'تمرين البطن على مقعد مائل' },
  phases: ['crunch', 'lower'],
  tempo: { out: 1.8, hold: 0.35, back: 2.3, rest: 0.4 },
  view: 72,
  bounds: [[-0.38, 0, -0.85], [0.38, 1.5, 0.85]],
  muscles: { abs: 1, hip_flexors: 0.6, obliques: 0.4 },
  pose: (k) => ({
    hips: HIPS,
    pelvis: { pitch: pelvis(k) },
    spine: { pitch: curl(k) },
    head: { pitch: 10 },
    legs: hook.legs(pelvis(k)),
    arms: armsCrossed(chestOf(HIPS, pelvis(k), curl(k))),
  }),
  expect: [
    { joint: 'spine', start: [-2, 12], end: [30, 50] },
    { joint: 'hip', start: [15, 45], end: [90, 125] },
    { joint: 'trunk', start: [-115, -95], end: [-25, 15] },
    { joint: 'knee', start: [80, 110], end: [80, 110] },
  ],
  Machine,
})]
