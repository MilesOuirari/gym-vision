import { Beam, Bent, Block, Both, Carry, Console, Cushion, FloorBar, Handle, Pivot, Swing, Tube } from '../kit'
import { defineDemo, type FootOn, type HandOn, opposite, turned, type V3 } from '../demo'
import { add, addScaled } from '../../three/vec'
import { backPad, seatPad } from '../shared/body'
import { ahead, armsApart, FollowFeet, legsApart, outOf } from '../shared/cardio'

const HIPS: V3 = [0, 0.58, -0.42]
const PITCH = -16
/** The pedals stand on arms that swing from low in the housing; +1 pushed away, −1 drawn in. t = 0: left leg drawn in. */
const push = (t: number): number => -Math.cos(t * 2 * Math.PI)
const LEG_PIVOT: V3 = [0, 0.1, 0.368]
const LEG_ARM = 0.42
const legAngle = (t: number): number => 4 + 21 * push(t)
const heel = (t: number): V3 => turned(add(LEG_PIVOT, [0, LEG_ARM, 0]), LEG_PIVOT, [1, 0, 0], legAngle(t))
const TOES = 50
const foot = (t: number): FootOn => {
  const d = TOES - 6 * push(t)
  const p = addScaled(heel(t), outOf(d), 0.05)
  return { foot: [0.125, p[1], p[2]], forward: ahead(d), up: outOf(d), knee: [0.1, 0.4, 1] }
}
// Long arm levers beside the seat, linked so that each arm pushes with the opposite leg.
const ARM_PIVOT: V3 = [0, 0.16, 0.06]
const GRIP: V3 = [0.28, 0.99, -0.025]
const armAngle = (t: number): number => -9.5 * push(t)
const hand = (t: number): HandOn => ({ hand: turned(GRIP, ARM_PIVOT, [1, 0, 0], armAngle(t)), axis: turned([-0.35, 1, 0.1], [0, 0, 0], [1, 0, 0], armAngle(t)), palm: [-1, -0.2, 0.5], elbow: [0.5, -1, -0.3], r: 0.0185 })

function Machine() {
  return (
    <>
      <FloorBar from={[-0.34, -0.78]} to={[0.34, -0.78]} />
      <FloorBar from={[-0.34, 0.9]} to={[0.34, 0.9]} />
      <Beam from={[0, 0.07, -0.78]} to={[0, 0.07, 0.9]} w={0.16} d={0.08} face={[0, 1, 0]} />
      {/* wide swivel chair on its carriage */}
      <Block at={[0, 0.15, -0.44]} size={[0.24, 0.08, 0.4]} radius={0.02} finish="accent" name="carriage" />
      <Tube from={[0, 0.18, -0.44]} to={[0, 0.4, -0.44]} r={0.05} finish="steel" />
      <Tube from={[0, 0.375, -0.44]} to={[0, 0.41, -0.44]} r={0.13} finish="dark" segments={36} />
      <Cushion {...seatPad(HIPS, 0.03)} size={[0.48, 0.44]} thick={0.09} name="seat" />
      <Cushion {...backPad(HIPS, PITCH, 0.3)} size={[0.46, 0.56]} thick={0.08} name="backrest" />
      <Beam from={[0, 0.4, -0.56]} to={[0, 0.92, -0.8]} w={0.12} d={0.04} />
      <Both>{(s) => <group key={s}>
        <Bent points={[[s * 0.12, 0.4, -0.52], [s * 0.3, 0.42, -0.54], [s * 0.33, 0.52, -0.56], [s * 0.33, 0.72, -0.56], [s * 0.33, 0.75, -0.5], [s * 0.33, 0.75, -0.3]]} r={0.016} tension={0.3} />
        <Beam from={[s * 0.33, 0.762, -0.54]} to={[s * 0.33, 0.762, -0.3]} w={0.05} d={0.03} face={[0, 1, 0]} finish="pad" solid="ignore" />
        <Tube from={[s * 0.08, ARM_PIVOT[1], ARM_PIVOT[2]]} to={[s * 0.33, ARM_PIVOT[1], ARM_PIVOT[2]]} r={0.026} finish="frame" solid="ignore" />
        <Pivot at={[s * 0.3, ARM_PIVOT[1], ARM_PIVOT[2]]} r={0.05} width={0.06} />
        <Swing pivot={ARM_PIVOT} angle={(_, t) => armAngle(s === 1 ? t : opposite(t))}>
          <Bent points={[[s * 0.3, 0.16, 0.06], [s * 0.31, 0.5, 0.11], [s * 0.32, 0.78, 0.02], [s * 0.31, 0.89, -0.05], [s * 0.245, 1.09, -0.03]]} r={0.02} finish="accent" tension={0.35} />
          <Handle from={[s * 0.306, 0.915, -0.0475]} to={[s * 0.25, 1.075, -0.0315]} r={0.0215} />
        </Swing>
        <Pivot at={[s * 0.15, LEG_PIVOT[1] + 0.02, LEG_PIVOT[2]]} r={0.045} width={0.07} />
        <Swing pivot={LEG_PIVOT} angle={(_, t) => legAngle(s === 1 ? t : opposite(t))}>
          <Beam from={[s * 0.13, LEG_PIVOT[1], LEG_PIVOT[2]]} to={[s * 0.13, LEG_PIVOT[1] + LEG_ARM, LEG_PIVOT[2]]} w={0.045} d={0.06} finish="accent" solid="ignore" />
        </Swing>
        <Carry at={(_, t) => { const p = heel(s === 1 ? t : opposite(t)); return [s * 0.13, p[1], p[2]] }}><Tube from={[-0.045, 0, 0]} to={[0.045, 0, 0]} r={0.032} finish="dark" solid="ignore" /></Carry>
      </group>}</Both>
      <FollowFeet foot={foot}>{() => <>
        <Block at={[0, 0.015, -0.015]} size={[0.15, 0.34, 0.028]} radius={0.012} finish="touch" name="pedal" />
        <Block at={[0, -0.155, 0.012]} size={[0.15, 0.018, 0.05]} radius={0.008} finish="touch" solid="ignore" name="heel cup" />
        {[-0.09, -0.03, 0.03, 0.09, 0.15].map((y) => <Block key={y} at={[0, y, 0]} size={[0.12, 0.012, 0.003]} radius={0.001} finish="dark" solid="ignore" />)}
        <Block at={[0, -0.005, -0.038]} size={[0.07, 0.08, 0.03]} radius={0.008} finish="accent" solid="ignore" />
      </>}</FollowFeet>
      <Block at={[0, 0.34, 0.84]} size={[0.4, 0.52, 0.24]} radius={0.1} finish="dark" name="housing" />
      <Beam from={[0, 0.55, 0.84]} to={[0, 1.06, 0.76]} w={0.1} d={0.07} />
      <Console at={[0, 1.16, 0.74]} normal={[0, 0.3, -1]} size={[0.36, 0.25]} />
    </>
  )
}

export const demos = [defineDemo({
  id: 'recumbent_step',
  name: { en: 'Recumbent stepping', de: 'Stepper im Sitzen', fr: 'Stepper semi-allongé', ar: 'الخطوات من وضع الجلوس' },
  cycle: 1.5,
  phases: ['push'],
  view: 62,
  bounds: [[-0.4, 0, -0.95], [0.4, 1.42, 1.0]],
  muscles: { quads: 1, glutes: 0.8, hamstrings: 0.6, calves: 0.35, chest: 0.4, mid_back: 0.4, triceps: 0.35, biceps: 0.35 },
  pose: (_, t) => {
    const s = push(t) // the right arm goes forward with the left leg
    return {
      hips: HIPS,
      pelvis: { pitch: PITCH },
      spine: { yaw: 4 * s },
      head: { pitch: 8, yaw: -3 * s },
      legs: legsApart(foot, t),
      arms: armsApart(hand, t),
    }
  },
  expect: [
    { joint: 'knee', side: 'left', start: [70, 105], end: [10, 35] },
    { joint: 'knee', side: 'right', start: [10, 35], end: [70, 105] },
    { joint: 'elbow', side: 'left', start: [10, 45], end: [75, 115] },
    { joint: 'elbow', side: 'right', start: [75, 115], end: [10, 45] },
    { joint: 'trunk', start: [-28, -8], end: [-28, -8] },
  ],
  Machine,
})]
