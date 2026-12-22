import { useRef } from 'react'
import type { Group } from 'three'
import { Beam, Bent, Block, Both, Console, FloorBar, Tube, useDrive } from '../kit'
import { defineDemo, type FootOn, type V3 } from '../demo'
import { ahead, bob, ease, legsApart, outOf } from '../shared/cardio'

// A real flight of stairs that runs down toward the climber: two steps go by in one cycle (left, right).
const RISE = 0.2
const RUN = 0.25
const LAND: readonly [number, number] = [0.68, 0.17] // height and place of the step the foot lands on
const SLOPE = RISE / RUN
const treadY = (z: number): number => LAND[0] + (z - LAND[1]) * SLOPE
const TOP = LAND[1] + 3 * RUN
const COUNT = 6
const HALF = 0.27

/** The left foot: lands at t = 0, rides its step down, then climbs over the next step onto the one above. */
const DUTY = 0.6
const foot = (time: number): FootOn => {
  const t = time - Math.floor(time)
  let z = LAND[1] - 2 * RUN * t
  let y = treadY(z)
  // Lands on the front of the foot, the heel comes down, and rises again over the toes before the step is left.
  const down = 12 * (1 - ease(t, 0, 0.14)) + 32 * ease(t, 0.45, 0.66) - 20 * ease(t, 0.7, 1)
  // the toes stay flat on the step; in the air they straighten in line with the foot
  const heel = down * (1 - ease(t, DUTY, 0.74) + ease(t, 0.9, 1))
  if (t > DUTY) {
    const u = (t - DUTY) / (1 - DUTY)
    // up first, then forward: each joins the moving steps at their own speed on both ends
    const smooth = (x: number): number => x * x * x * (10 - 15 * x + 6 * x * x)
    y += 2 * RISE * smooth(Math.min(1, u / 0.84)) + 0.1 * Math.sin(Math.PI * u) ** 2
    z += 2 * RUN * smooth(Math.max(0, (u - 0.06) / 0.94)) - 0.075 * Math.sin(Math.PI * Math.min(1, u / 0.7)) ** 2
  }
  const tilt = heel - down
  return { foot: [0.11, y, z + 0.06], at: 'ball', forward: ahead(tilt), up: outOf(tilt), heel, knee: [0.08, 0.3, 1] }
}

/** The side rails run up with the stairs, this far above the steps. */
const GRIP_UP = 0.75

function Stairs() {
  const g = useRef<Group>(null)
  useDrive(({ t }) => {
    g.current?.children.forEach((c, i) => {
      const z = TOP - (((i + 2 * t) % COUNT) + COUNT) % COUNT * RUN
      const y = treadY(z)
      const h = Math.min(1, Math.max(0.02, (y - 0.04) / RISE)) // the last steps flatten out into the base
      c.visible = y > 0.06
      c.position.set(0, y, z)
      c.scale.set(1, h, 1)
    })
  })
  return (
    <group ref={g}>{Array.from({ length: COUNT }, (_, i) => (
      <group key={i}>
        <Block at={[0, -RISE / 2, 0]} size={[HALF * 2, RISE, RUN - 0.004]} radius={0.008} finish="dark" name="step" />
        <Block at={[0, -0.007, -RUN / 2 + 0.02]} size={[HALF * 2 - 0.01, 0.018, 0.034]} radius={0.004} finish="touch" solid="ignore" />
        {[0.03, 0.07, 0.11, 0.15, 0.19].map((d) => <Block key={d} at={[0, 0.0005, -RUN / 2 + d + 0.025]} size={[HALF * 2 - 0.04, 0.003, 0.012]} radius={0.001} finish="frame" solid="ignore" />)}
      </group>
    ))}</group>
  )
}

function Machine() {
  const front = 0.86
  return (
    <>
      <Stairs />
      <Both>{(s) => {
        const x = s * (HALF + 0.045)
        const rail = (z: number, up: number): V3 => [s * 0.335, treadY(z) + up, z]
        return (
          <group key={s}>
            <Beam from={[x, treadY(-0.16) - 0.3, -0.16]} to={[x, treadY(0.76) - 0.3, 0.76]} w={0.07} d={0.2} />
            <Block at={[x, 0.38, 0.62]} size={[0.069, 0.66, 0.4]} radius={0.02} name="side" />
            <Block at={[x, 0.27, 0.3]} size={[0.069, 0.46, 0.34]} radius={0.02} name="side" />
            <Block at={[x, 0.16, -0.05]} size={[0.069, 0.22, 0.46]} radius={0.02} name="side" />
            <Beam from={[x, 0.05, -0.7]} to={[x, 0.05, 0.92]} w={0.09} d={0.09} face={[0, 1, 0]} finish="dark" />
            <Bent points={[[s * 0.335, 0.08, -0.62], [s * 0.335, 0.62, -0.62], rail(-0.56, 0.68), rail(-0.45, GRIP_UP), rail(0.1, GRIP_UP), rail(0.44, GRIP_UP), [s * 0.335, 1.67, 0.56], [s * 0.33, 1.68, 0.8]]} r={0.021} finish="touch" tension={0.3} />
            <Beam from={[s * 0.33, 0.7, 0.8]} to={[s * 0.33, 1.72, 0.84]} w={0.07} d={0.08} />
            <Tube from={[s * 0.335, treadY(-0.36) - 0.02, -0.36]} to={rail(-0.36, GRIP_UP)} r={0.018} />
          </group>
        )
      }}</Both>
      <Block at={[0, 0.6, front + 0.08]} size={[0.6, 1.16, 0.28]} radius={0.05} finish="dark" name="front cover" />
      <Block at={[0, 1.24, 0.9]} size={[0.61, 0.22, 0.36]} radius={0.06} finish="frame" name="hood" />
      <Tube from={[-0.33, 1.66, 0.82]} to={[0.33, 1.66, 0.82]} r={0.03} />
      <Beam from={[0, 1.3, 0.88]} to={[0, 1.76, 0.84]} w={0.16} d={0.06} />
      <Console at={[0, 1.86, 0.8]} normal={[0, 0.35, -1]} size={[0.44, 0.3]} />
      <Block at={[0, 0.06, -0.68]} size={[0.6, 0.1, 0.12]} radius={0.03} finish="dark" name="base lip" />
      <FloorBar from={[-0.36, 1.0]} to={[0.36, 1.0]} />
    </>
  )
}

export const demos = [defineDemo({
  id: 'climb',
  name: { en: 'Climbing stairs', de: 'Treppensteigen', fr: 'Montée d’escalier', ar: 'صعود الدرج' },
  cycle: 1.5,
  phases: ['climb'],
  view: 114,
  bounds: [[-0.42, 0, -0.8], [0.42, 2.3, 1.12]],
  muscles: { glutes: 1, quads: 1, hamstrings: 0.7, calves: 0.7, hip_flexors: 0.4, abs: 0.3 },
  pose: (_, t) => ({
    hips: [0.015 * Math.sin((t - 0.05) * 2 * Math.PI), bob(t, 1.409, 0.014, 0.02), -0.04],
    pelvis: { pitch: 8 },
    head: { pitch: -4 },
    legs: legsApart(foot, t),
    arms: { hand: [0.335, treadY(0.27) + GRIP_UP, 0.27], axis: [0, SLOPE, 1], palm: [-1, -0.25, 0], elbow: [0.35, -0.8, -0.6], r: 0.021 },
  }),
  expect: [
    { joint: 'knee', side: 'left', start: [60, 95], end: [5, 35] },
    { joint: 'knee', side: 'right', start: [5, 35], end: [60, 95] },
    { joint: 'hip', side: 'left', start: [50, 85], end: [-5, 25] },
    { joint: 'trunk', start: [0, 15], end: [0, 15] },
  ],
  Machine,
})]
