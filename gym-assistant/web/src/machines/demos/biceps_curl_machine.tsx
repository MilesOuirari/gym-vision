import { Beam, Both, Handle, Pivot, Swing, Tube } from '../kit'
import { defineDemo, lerpN, turned, type V3 } from '../demo'
import { ArmPad, CamDrive, elev, ElbowBearings, handleOf, leftShoulder, LongBase, SeatOnPost, upperArmAt } from '../shared/arms'

// Seated, chest against the arm pad, upper arms flat on its 35° slope. The yoke turns in line
// with the elbows: only the forearms move.
const HIPS: V3 = [0, 0.56, -0.08]
const LEAN = 9
const SLOPE = -35
const S = leftShoulder(HIPS, LEAN)
const ARM = upperArmAt(S, SLOPE)
const E = ARM.elbow
const START = 14
const END = 124
const bend = (k: number): number => lerpN(START, END, k)
const turn = (k: number): number => -(bend(k) - START)
const GRIP = handleOf(E, elev(SLOPE + START), [1, 0, 0], elev(SLOPE + START + 90))
const POST: V3 = [0, E[1] - 0.12, E[2] - 0.03]
const XP = 0.37 // the bearings, just outside the pad

function Machine() {
  return (
    <>
      <LongBase back={-0.3} front={0.62} />
      <SeatOnPost hips={HIPS} z={-0.06} />
      <Beam from={[0, 0.05, 0.4]} to={POST} w={0.08} d={0.08} />
      <ArmPad shoulder={S} elevation={SLOPE} />
      <ElbowBearings elbow={E} x={XP} post={POST} />
      <Swing pivot={E} angle={turn}>
        <Both>{(s) => <group key={s}>
          <Pivot at={[s * (XP + 0.045), E[1], E[2]]} r={0.05} width={0.03} />
          <Beam from={[s * (XP + 0.045), E[1], E[2]]} to={[s * (XP + 0.045), GRIP[1], GRIP[2]]} w={0.03} d={0.05} face={elev(SLOPE + START + 90)} finish="accent" />
          <Tube from={[s * (XP + 0.06), GRIP[1], GRIP[2]]} to={[s * 0.1, GRIP[1], GRIP[2]]} r={0.013} finish="steel" solid="ignore" />
          <Handle from={[s * (GRIP[0] + 0.065), GRIP[1], GRIP[2]]} to={[s * (GRIP[0] - 0.065), GRIP[1], GRIP[2]]} />
        </group>}</Both>
        <Tube from={[-0.1, GRIP[1], GRIP[2]]} to={[0.1, GRIP[1], GRIP[2]]} r={0.013} finish="steel" />
      </Swing>
      <CamDrive at={[-(XP + 0.085), E[1], E[2]]} stack={[-0.68, 0.3]} lift={(k) => 0.28 * k} />
    </>
  )
}

export const demos = [defineDemo({
  id: 'biceps_curl',
  name: { en: 'Machine biceps curl', de: 'Bizepscurl an der Maschine', fr: 'Curl biceps à la machine', ar: 'ثني العضلة ذات الرأسين على الجهاز' },
  phases: ['curl', 'lower'],
  tempo: { out: 1.3, hold: 0.45, back: 2.1 },
  view: 58,
  elevation: 14,
  bounds: [[-0.85, 0, -0.45], [0.5, 1.6, 0.75]],
  muscles: { biceps: 1, forearms: 0.4 },
  pose: (k) => ({
    hips: HIPS,
    pelvis: { pitch: LEAN },
    head: { pitch: -4 },
    legs: { foot: [0.2, 0, 0.36], forward: [0.2, 0, 1] },
    arms: { hand: turned(GRIP, E, [1, 0, 0], turn(k)), axis: [1, 0, 0], palm: elev(SLOPE + bend(k) + 90), elbow: ARM.dir },
  }),
  expect: [
    { joint: 'elbow', start: [5, 30], end: [110, 135] },
    { joint: 'shoulder', start: [50, 80], end: [50, 80] },
    { joint: 'trunk', start: [0, 20], end: [0, 20] },
  ],
  Machine,
})]
