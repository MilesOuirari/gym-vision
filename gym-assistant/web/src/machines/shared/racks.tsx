/** Free-barbell lifts worked out from the bar, and the parts racks, stands and bar benches are made of. */
import type { ReactNode } from 'react'
import { add, DEG } from '../../three/vec'
import { BODY, type DemoPose, type HandOn, lerpN, turnedDir, type V3 } from '../demo'
import { Beam, Bent, Block, Both, Cable, Cushion, type Finish, FootPlate, Pivot, Plates, Pulley, Shift, Tube } from '../kit'

// ---------------------------------------------------------------- where the bar is on the body

const X: V3 = [1, 0, 0]
const pitched = (v: V3, pitch: number): V3 => turnedDir(v, X, pitch)

/** A point fixed to the chest: `local` metres from the middle of the shoulder line ([left, up the spine, out of the chest]). */
export function onChest(hips: V3, pitch: number, local: V3, spine = 0): V3 {
  const waist = add(hips, pitched([0, BODY.spineLow, 0], pitch))
  return add(waist, pitched([local[0], BODY.spineHigh[0] + local[1], BODY.spineHigh[1] + local[2]], pitch + spine))
}
/** Bar on the upper back (across the traps), on the rear shoulders (powerlifting), and on the front shoulders. */
export const HIGH_BAR: V3 = [0, 0.052, -0.088]
export const LOW_BAR: V3 = [0, -0.005, -0.112]
export const FRONT_BAR: V3 = [0, 0.05, 0.078]

/** Shoulder blades drawn together and held there, for every press on a bench. */
export const SET = { back: 0.015 } as const
/** Shoulder blades in a row: reaching forward with long arms, squeezed together at the end. */
export const squeeze = (k: number): { back: number } => ({ back: lerpN(-0.02, 0.03, k) })

export interface Lift { bar: (k: number) => V3; pose: (k: number) => DemoPose }

/**
 * A squat worked out from the bar: it stays over the middle of the foot (z = `z`), the hips go
 * down from `top` to `deep` and the trunk leans just as much as the bar needs. `floor` is what the figure stands on.
 */
export function squat({ carry, lean, top = 0.932, deep = 0.47, stance = 0.19, out = 20, z = 0, floor = 0, grip = 0.4, arms, spine = 0 }: {
  carry: V3; lean: readonly [number, number]; top?: number; deep?: number; stance?: number; out?: number; z?: number; floor?: number; grip?: number; spine?: number
  arms: (bar: V3, trunk: number, grip: number) => DemoPose['arms']
}): Lift {
  const at = (k: number): { hips: V3; pitch: number; bar: V3 } => {
    const pitch = lerpN(lean[0], lean[1], k) + 3 * Math.sin(Math.PI * k) // knees go forward early, then stay
    const y = floor + lerpN(top, deep, k)
    const free = onChest([0, y, 0], pitch, carry, spine)
    return { hips: [0, y, z + 0.02 - free[2]], pitch, bar: [0, free[1], z + 0.02] } // the middle of the whole foot is 2 cm ahead of FootOn's 'mid'
  }
  return {
    bar: (k) => at(k).bar,
    pose: (k) => {
      const { hips, pitch, bar } = at(k)
      const o = out * DEG
      return {
        hips,
        pelvis: { pitch },
        spine: { pitch: spine },
        head: { pitch: -pitch * 0.55 },
        legs: { foot: [stance, floor, z], forward: [Math.sin(o), 0, Math.cos(o)], knee: [Math.sin(o * 1.15), 0.25, Math.cos(o)] },
        arms: arms(bar, pitch + spine, grip),
      }
    },
  }
}
/** Hands on a bar lying on the back: palms forward, elbows down under the bar. */
export const behindBar = (bar: V3, trunk: number, grip: number): DemoPose['arms'] => ({
  hand: [grip, bar[1], bar[2]], axis: [1, 0, 0], palm: pitched([0, -0.25, 1], trunk), elbow: pitched([0.35, -1, -0.35], trunk),
})
/** Bar on the front shoulders, arms crossed over it: upper arms level, one forearm above the other, hands on top of the bar. */
export const crossed = (bar: V3, trunk: number, grip: number): DemoPose['arms'] => {
  const one = (s: 1 | -1, up: number, fwd: number): HandOn => ({
    hand: add([-s * grip, bar[1], bar[2]], pitched([0, 0.026 + up, 0.012 + fwd], trunk)), axis: [1, 0, 0], palm: pitched([0, -1, -0.25], trunk), elbow: pitched([s * 0.3, 0.05, 1], trunk), curl: 'relaxed',
  })
  return { left: one(1, 0.012, 0.024), right: one(-1, 0, -0.01) }
}

/**
 * Standing overhead press: from the front of the shoulders straight up over the middle of the
 * foot. The body leans back a little to let the bar pass the face, then comes in under it.
 */
export function overheadPress({ grip = 0.36, stance = 0.13, floor = 0, reachUp = 0.616, low = 0.0, z = 0.03 }: { grip?: number; stance?: number; floor?: number; reachUp?: number; low?: number; z?: number } = {}): Lift {
  const pitchAt = (k: number): number => lerpN(-7, 1, ease(k, 0.3, 0.9))
  const spineAt = (k: number): number => lerpN(-3, 0, ease(k, 0.3, 0.9))
  const hipsAt = (k: number): V3 => [0, floor + 0.938, lerpN(0.0, -0.03, ease(k, 0.3, 0.9))]
  const from = onChest(hipsAt(0), pitchAt(0), [0, low, 0.13], spineAt(0))
  const to = onChest(hipsAt(1), pitchAt(1), [0, 0, 0], spineAt(1))
  const bar = (k: number): V3 => [0, lerpN(from[1], to[1] + reachUp, k), lerpN(from[2], z, k) + 0.03 * Math.sin(Math.PI * Math.min(1, k * 1.2))]
  return {
    bar,
    pose: (k) => {
      const b = bar(k)
      return {
        hips: hipsAt(k),
        pelvis: { pitch: pitchAt(k) },
        spine: { pitch: spineAt(k) },
        head: { pitch: lerpN(-8, 0, ease(k, 0.3, 0.8)) },
        legs: { foot: [stance, floor, 0], forward: [0.18, 0, 1] },
        arms: { hand: [grip, b[1], b[2]], axis: [1, 0, 0], palm: [0, lerpN(0.5, 0.8, k), 0.8], elbow: [lerpN(0.7, 0.8, k), -1, lerpN(1.1, 0.1, k)] },
      }
    },
  }
}
/** Smooth 0..1 between a and b. */
export const ease = (k: number, a: number, b: number): number => { const x = Math.min(1, Math.max(0, (k - a) / (b - a))); return x * x * (3 - 2 * x) }

/**
 * Pressing while lying or leaning on a bench: `pitch` −90 flat, −55 a 35° incline, −105 a decline.
 * The bar (or a dumbbell in each hand) comes from above the shoulders to `touch` on the chest and back.
 */
export function benchPress({ hips, pitch, spine = 0, touch, grip = 0.41, reachUp = 0.575, elbow = [0.75, -0.55, -0.6], head = 4, legs }: {
  hips: V3; pitch: number; spine?: number; /** Where it meets the chest: [up the breastbone from the shoulder line, out of the chest]. */ touch: readonly [number, number]
  grip?: number; reachUp?: number; elbow?: V3; head?: number; legs: DemoPose['legs']
}): Lift {
  const shoulders = onChest(hips, pitch, [0, 0, 0], spine)
  const top: V3 = [0, shoulders[1] + reachUp, shoulders[2] + 0.01]
  const low = onChest(hips, pitch, [0, touch[0], touch[1]], spine)
  const bar = (k: number): V3 => [0, lerpN(top[1], low[1], k), lerpN(top[2], low[2], Math.pow(k, 0.85))]
  return {
    bar,
    pose: (k) => {
      const b = bar(k)
      return {
        hips, pelvis: { pitch }, spine: { pitch: spine }, head: { pitch: head }, girdle: SET, legs,
        arms: { hand: [grip, b[1], b[2]], axis: [1, 0, 0], palm: [0, 1, 0.3], elbow: pitched(elbow, pitch + spine) },
      }
    },
  }
}

/**
 * A deadlift worked out from the bar and the knees: straight arms hang from the shoulders, which
 * start just in front of the bar; the knees open steadily, fastest at first, and the trunk leans
 * just as much as that leaves over. So the hips never shoot up and the bar passes the knees.
 */
export function deadlift({ from = 0.225, to = 0.76, bent = 78, grip = 0.27, stance = 0.13, out = 10, floor = 0 }: {
  from?: number; to?: number; /** Knee bend at the floor. */ bent?: number; grip?: number; stance?: number; out?: number; floor?: number
} = {}): Lift {
  const bar = (k: number): V3 => [0, floor + lerpN(from, to, k), 0.05 - 0.028 * Math.sin(Math.PI * Math.min(1, k / 0.8)) + 0.035 * ease(k, 0.55, 1)]
  const o = out * DEG
  const solve = (k: number): { hips: V3; pitch: number } => {
    const b = bar(k)
    const ahead = lerpN(0.05, -0.075, k)
    const hang = Math.sqrt(0.642 ** 2 - (grip - BODY.shoulderHalf) ** 2 - ahead ** 2)
    const knee = (bent * (1 - k) ** 1.5 + 7 * k) * DEG
    const leg = Math.sqrt(BODY.thigh ** 2 + BODY.shin ** 2 + 2 * BODY.thigh * BODY.shin * Math.cos(knee))
    const hipsAt = (pitch: number): V3 => {
      const free = onChest([0, 0, 0], pitch, [0, 0, 0])
      return [0, b[1] + hang - free[1], b[2] + ahead - free[2]]
    }
    let lo = -4
    let hi = 85
    for (let i = 0; i < 24; i++) {
      const mid = (lo + hi) / 2
      const h = hipsAt(mid)
      if (Math.hypot(h[1] - floor - BODY.ankleHeight, h[2] + 0.05) < leg) lo = mid
      else hi = mid
    }
    return { hips: hipsAt(lo), pitch: lo }
  }
  return {
    bar,
    pose: (k) => {
      const b = bar(k)
      const { hips, pitch } = solve(k)
      return {
        hips,
        pelvis: { pitch },
        head: { pitch: -pitch * 0.4 },
        legs: { foot: [stance, floor, 0], forward: [Math.sin(o), 0, Math.cos(o)], knee: [Math.sin(o * 1.4), 0.25, Math.cos(o)] },
        arms: { hand: [grip, b[1], b[2]], axis: [1, 0, 0], palm: [0, 0, -1], elbow: [0.5, 0, -1] },
      }
    },
  }
}

/** Bent-over barbell row: the trunk stays still at `pitch`, the bar comes from hanging arms to the lower ribs. */
export function bentRow({ pitch = 48, hips = 0.83, grip = 0.33, touch = [-0.31, 0.165], stance = 0.14, floor = 0, z = 0.06 }: {
  pitch?: number; hips?: number; grip?: number; touch?: readonly [number, number]; stance?: number; floor?: number; z?: number
} = {}): Lift {
  const free = onChest([0, 0, 0], pitch, [0, 0, 0])
  const H: V3 = [0, floor + hips, z - free[2] + 0.02]
  const sh = onChest(H, pitch, [0, 0, 0])
  const end = onChest(H, pitch, [0, touch[0], touch[1]])
  const bar = (k: number): V3 => [0, lerpN(sh[1] - 0.641, end[1], k), lerpN(z, end[2], k) + 0.035 * Math.sin(Math.PI * k)]
  return {
    bar,
    pose: (k) => {
      const b = bar(k)
      return {
        hips: H, pelvis: { pitch }, head: { pitch: -pitch * 0.35 }, girdle: squeeze(k),
        legs: { foot: [stance, floor, 0], forward: [0.17, 0, 1], knee: [0.15, 0.2, 1] },
        arms: { hand: [grip, b[1], b[2]], axis: [1, 0, 0], palm: [0, 0, -1], elbow: [0.25, 0.2, -1] },
      }
    },
  }
}

export interface Bells { at: (k: number) => V3; axis: (k: number) => V3; pose: (k: number) => DemoPose }

/** Dumbbell press lying on a bench: from beside the chest (k = 0 up, 1 down) with the forearms upright all the way. */
export function dumbbellPress({ hips, pitch, wide = 0.45, close = 0.2, down = 0.17, toFeet = 0.1, reachUp = 0.6, elbow = [0.8, -0.6, -0.55], head = 5, legs }: {
  hips: V3; pitch: number; /** Half the distance between the hands, low and high. */ wide?: number; close?: number; /** Hands above the shoulder line when low. */ down?: number
  /** How far the hands move toward the feet when low. */ toFeet?: number; reachUp?: number; elbow?: V3; head?: number; legs: DemoPose['legs']
}): Bells {
  const sh = onChest(hips, pitch, [0, 0, 0])
  const at = (k: number): V3 => [lerpN(close, wide, Math.sin((k * Math.PI) / 2)), sh[1] + lerpN(reachUp, down, k), sh[2] + lerpN(0.01, toFeet, k)]
  const axis = (k: number): V3 => [1, 0, lerpN(0, -0.25, k)]
  return {
    at, axis,
    pose: (k) => ({
      hips, pelvis: { pitch }, head: { pitch: head }, girdle: SET, legs,
      arms: { hand: at(k), axis: axis(k), palm: [0, 0.3, 1], elbow: pitched(elbow, pitch) },
    }),
  }
}

// ---------------------------------------------------------------- parts

export const POST = 0.07
/** A rack post with its rows of holes. `holes` = height of the first and last. */
export function Post({ x, z, height, holes = [0.45, height - 0.2], step = 0.1, tilt = 0 }: { x: number; z: number; height: number; holes?: readonly [number, number]; step?: number; tilt?: number }) {
  const n = Math.max(0, Math.floor((holes[1] - holes[0]) / step))
  return (
    <group>
      <Beam from={[x, 0, z]} to={[x, height, z + tilt]} w={POST} d={POST} />
      <Block at={[x, 0.008, z]} size={[0.13, 0.014, 0.13]} finish="dark" solid="ignore" />
      {Array.from({ length: n + 1 }, (_, i) => {
        const y = holes[0] + i * step
        const dz = z + (tilt * y) / height
        return <Tube key={i} from={[x, y, dz - 0.0365]} to={[x, y, dz + 0.0365]} r={0.011} finish="dark" solid="ignore" segments={12} />
      })}
    </group>
  )
}

/** A J-hook on a post at [x, z]: carries a bar whose centre is `y` high, on the side of the post `side` (−1 toward −z). */
export function JHook({ x, y, z, side = -1 }: { x: number; y: number; z: number; side?: 1 | -1 }) {
  const face = z + side * (POST / 2)
  return (
    <group>
      <Block at={[x, y + 0.02, face + side * 0.006]} size={[0.074, 0.17, 0.012]} radius={0.004} finish="accent" name="hook" />
      <Block at={[x, y - 0.03, face + side * 0.05]} size={[0.05, 0.026, 0.1]} radius={0.006} finish="accent" name="hook" />
      <Block at={[x, y - 0.0165, face + side * 0.045]} size={[0.05, 0.008, 0.075]} radius={0.003} finish="rubber" solid="ignore" />
      <Block at={[x, y + 0.002, face + side * 0.096]} size={[0.05, 0.07, 0.014]} radius={0.005} finish="accent" name="hook" />
    </group>
  )
}
/** Middle of the bar when it rests on a JHook. */
export const HOOK_REST = POST / 2 + 0.045

/** A welded bar catch on a post: a short arm with an upturned tip. [x, y, z] is the middle of a bar lying in it, `side` the way it sticks out. */
export function Catch({ x, y, z, side = -1, deep = 0.1, finish = 'steel' }: { x: number; y: number; z: number; side?: 1 | -1; deep?: number; finish?: Finish }) {
  return (
    <group>
      <Beam from={[x, y - 0.006, z - side * deep]} to={[x, y - 0.03, z + side * 0.012]} w={0.05} d={0.022} face={[0, 1, 0]} finish={finish} name="catch" />
      <Beam from={[x, y - 0.034, z + side * 0.008]} to={[x, y + 0.04, z + side * 0.045]} w={0.05} d={0.018} finish={finish} name="catch" />
    </group>
  )
}

/** The raised step behind a bar bench where the helper stands. */
export function SpotterStep({ z, y = 0.2, width = 0.62, depth = 0.32 }: { z: number; y?: number; width?: number; depth?: number }) {
  return (
    <group>
      <FootPlate at={[0, y, z]} normal={[0, 1, 0]} long={[0, 0, 1]} size={[width, depth]} />
      <Pair>{(s) => <>
        <Beam from={[s * (width / 2 - 0.03), 0, z - depth / 2 + 0.03]} to={[s * (width / 2 - 0.03), y - 0.026, z - depth / 2 + 0.03]} w={0.05} d={0.05} />
        <Beam from={[s * (width / 2 - 0.03), y - 0.045, z - depth / 2]} to={[s * (width / 2 - 0.03), y - 0.045, z + depth / 2]} w={0.05} d={0.04} face={[0, 1, 0]} />
      </>}</Pair>
    </group>
  )
}

/**
 * The free-standing adjustable bench: seat and long backrest on a hinge, a strut from the backrest
 * into a notched ladder, wheels under the head end and a handle at the foot end.
 */
export function LadderBench({ hinge, incline, seatTilt = 0, back = 0.84, seat = 0.34 }: { hinge: V3; incline: number; seatTilt?: number; back?: number; seat?: number }) {
  const a = incline * DEG
  const t = seatTilt * DEG
  const up: V3 = [0, Math.sin(a), -Math.cos(a)]
  const face: V3 = [0, Math.cos(a), Math.sin(a)]
  const fwd: V3 = [0, Math.sin(t), Math.cos(t)]
  const along = (p: V3, d: V3, m: number): V3 => [p[0] + d[0] * m, p[1] + d[1] * m, p[2] + d[2] * m]
  const y = hinge[1]
  const z = hinge[2]
  const under = y - 0.13
  const front = z + 0.27
  const rear = z - 0.78
  const strutTop = along(along(hinge, up, 0.46), face, -0.12)
  const notch = Math.min(5, Math.max(0, Math.round((85 - incline) / 15)))
  const slot = (i: number): V3 => [0, 0.135, z - 0.24 - i * 0.075]
  return (
    <group>
      <Cushion at={along(hinge, up, back / 2 + 0.012)} normal={face} long={up} size={[0.28, back]} name="bench back" />
      <Cushion at={along(hinge, fwd, seat / 2 + 0.012)} normal={[0, Math.cos(t), -Math.sin(t)]} long={fwd} size={[0.3, seat]} name="bench seat" />
      <Beam from={along(along(hinge, up, 0.02), face, -0.115)} to={along(along(hinge, up, back * 0.86), face, -0.115)} w={0.06} d={0.045} face={face} finish="accent" />
      <Beam from={along([0, y - 0.108, z], fwd, 0)} to={along([0, y - 0.108, z], fwd, seat * 0.85)} w={0.06} d={0.04} face={[0, 1, 0]} finish="accent" />
      <Pivot at={[0, under, z]} r={0.036} width={0.1} />
      {/* base: post to the hinge, floor rail, notched ladder with the strut in one of its slots */}
      <Beam from={[0, 0.09, z + 0.17]} to={[0, under, z]} w={0.07} d={0.08} />
      <Beam from={[0, 0.07, front]} to={[0, 0.07, rear]} w={0.075} d={0.06} face={[0, 1, 0]} />
      {[1, -1].map((s) => <Beam key={s} from={[s * 0.045, 0.125, z - 0.18]} to={[s * 0.045, 0.125, z - 0.66]} w={0.012} d={0.07} face={[0, 1, 0]} finish="dark" name="ladder" />)}
      {Array.from({ length: 6 }, (_, i) => <Tube key={i} from={[-0.052, slot(i)[1] + 0.02, slot(i)[2] - 0.02]} to={[0.052, slot(i)[1] + 0.02, slot(i)[2] - 0.02]} r={0.007} finish="steel" solid="ignore" />)}
      <Beam from={slot(notch)} to={strutTop} w={0.05} d={0.035} finish="steel" name="strut" />
      <Tube from={[-0.075, slot(notch)[1], slot(notch)[2]]} to={[0.075, slot(notch)[1], slot(notch)[2]]} r={0.012} finish="steel" />
      <Tube from={[-0.05, strutTop[1], strutTop[2]]} to={[0.05, strutTop[1], strutTop[2]]} r={0.018} finish="dark" />
      <Beam from={[-0.25, 0.045, front]} to={[0.25, 0.045, front]} w={0.07} d={0.06} face={[0, 1, 0]} />
      {[1, -1].map((s) => <Beam key={s} from={[s * 0.235, 0.035, front]} to={[s * 0.27, 0.035, front]} w={0.082} d={0.07} face={[0, 1, 0]} finish="rubber" />)}
      <Beam from={[-0.21, 0.07, rear]} to={[0.21, 0.07, rear]} w={0.06} d={0.05} face={[0, 1, 0]} />
      {[1, -1].map((s) => (
        <group key={s}>
          <Tube from={[s * 0.22, 0.062, rear]} to={[s * 0.252, 0.062, rear]} r={0.062} finish="rubber" name="wheel" segments={32} />
          <Tube from={[s * 0.218, 0.062, rear]} to={[s * 0.256, 0.062, rear]} r={0.026} finish="steel" solid="ignore" />
        </group>
      ))}
      <Bent points={[[-0.055, 0.07, front], [-0.055, 0.1, front + 0.07], [-0.03, 0.115, front + 0.095], [0.03, 0.115, front + 0.095], [0.055, 0.1, front + 0.07], [0.055, 0.07, front]]} r={0.012} finish="touch" name="carry handle" />
    </group>
  )
}

/** Weight plates stored on pegs that stick out sideways from a post. */
export function Storage({ x, z, heights, r = 0.2, count = 2 }: { x: number; z: number; heights: readonly number[]; r?: number; count?: number }) {
  return <Both>{(s) => <group key={s}>{heights.map((y) => <Plates key={y} at={[s * (x + POST / 2 + 0.02), y, z]} dir={[s, 0, 0]} count={count} r={r} />)}</group>}</Both>
}

/**
 * A Smith machine: the bar runs in bearings on two upright rails (at `z`), with a slotted hook
 * strip beside each rail, adjustable stops, and counterweights over pulleys at the top.
 */
export function SmithMachine({ z, bar, stop, height = 2.15, plates = 2 }: { z: number; bar: (k: number) => V3; stop: number; height?: number; plates?: number }) {
  const rail = 0.62
  const post = 0.72
  const y0 = bar(0)[1]
  const back = z - 0.62
  const front = z + 0.55
  return (
    <group>
      <Pair>{(s) => <>
        {/* frame: rear post, slotted front post just behind the rail, floor and top runners */}
        <Beam from={[s * post, 0.03, back]} to={[s * post, height, back]} w={0.07} d={0.07} />
        <Beam from={[s * post, 0.03, z - 0.13]} to={[s * post, height, z - 0.13]} w={0.07} d={0.07} />
        <Beam from={[s * post, 0.045, back - 0.04]} to={[s * post, 0.045, front]} w={0.08} d={0.075} face={[0, 1, 0]} />
        <Beam from={[s * post, 0.045, front - 0.03]} to={[s * post, 0.045, front + 0.012]} w={0.09} d={0.085} face={[0, 1, 0]} finish="rubber" />
        <Beam from={[s * post, height - 0.03, back - 0.03]} to={[s * post, height - 0.03, z + 0.09]} w={0.07} d={0.07} face={[0, 1, 0]} />
        {/* guide rail */}
        <Tube from={[s * rail, 0.09, z]} to={[s * rail, height - 0.05, z]} r={0.016} finish="steel" name="guide rail" />
        <Block at={[s * (rail + 0.05), 0.095, z]} size={[0.15, 0.05, 0.08]} finish="dark" />
        <Block at={[s * (rail + 0.05), height - 0.045, z]} size={[0.15, 0.05, 0.08]} finish="dark" />
        {/* row of hook pegs along the post */}
        {Array.from({ length: 13 }, (_, i) => (
          <Tube key={i} from={[s * post, 0.5 + i * 0.115, z - 0.1]} to={[s * post, 0.515 + i * 0.115, z - 0.035]} r={0.011} finish="steel" solid="ignore" name="hook peg" segments={10} />
        ))}
        {/* safety stop on the rail */}
        <Block at={[s * rail, stop - 0.05, z]} size={[0.07, 0.07, 0.075]} finish="red" name="safety stop" />
        <Tube from={[s * rail, stop - 0.016, z]} to={[s * rail, stop, z]} r={0.03} finish="rubber" solid="ignore" />
        <Pulley at={[s * rail, height + 0.03, z]} r={0.045} />
        <Pulley at={[s * rail, height + 0.03, back + 0.06]} r={0.045} />
        <Beam from={[s * (rail + 0.05), height + 0.02, back]} to={[s * (rail + 0.05), height + 0.02, z + 0.03]} w={0.02} d={0.05} face={[0, 1, 0]} finish="dark" />
        <Cable path={(k) => [[s * rail, bar(k)[1] + 0.06, z], [s * rail, height + 0.03, z + 0.02], [s * rail, height + 0.075, z], [s * rail, height + 0.075, back + 0.06], [s * rail, height + 0.03, back + 0.015], [s * rail, 0.75 + y0 - bar(k)[1] + 0.12, back + 0.015]]} r={0.004} />
        <Shift by={(k) => [0, y0 - bar(k)[1], 0]}>
          <Tube from={[s * rail, 0.4, back + 0.015]} to={[s * rail, 0.87, back + 0.015]} r={0.032} finish="iron" name="counterweight" />
        </Shift>
      </>}</Pair>
      <Beam from={[-post, height - 0.03, back]} to={[post, height - 0.03, back]} w={0.07} d={0.07} face={[0, 1, 0]} />
      <Beam from={[-post, height - 0.03, z - 0.13]} to={[post, height - 0.03, z - 0.13]} w={0.07} d={0.07} face={[0, 1, 0]} />
      <Beam from={[-post, 0.045, back]} to={[post, 0.045, back]} w={0.07} d={0.07} face={[0, 1, 0]} />
      <Shift by={(k) => [0, bar(k)[1] - y0, 0]}>
        <SmithBar y={y0} z={z} rail={rail} post={post} plates={plates} />
      </Shift>
    </group>
  )
}
/** The bar of a Smith machine at the height it has at the start: bearings on the rails, turning hooks, plate horns outside the frame. */
export function SmithBar({ y, z, rail, post, plates, r = 0.2, hooks = true }: { y: number; z: number; rail: number; post: number; plates: number; r?: number; hooks?: boolean }) {
  return (
    <>
      <Tube from={[-post - 0.06, y, z]} to={[post + 0.06, y, z]} r={0.0145} finish="steel" />
      <Pair>{(s) => <>
        <Tube from={[s * rail, y - 0.055, z]} to={[s * rail, y + 0.055, z]} r={0.03} finish="accent" name="bearing" />
        <Tube from={[s * (rail - 0.045), y, z]} to={[s * (rail - 0.02), y, z]} r={0.024} finish="accent" solid="ignore" />
        {hooks && <>
          <Beam from={[s * post, y - 0.01, z]} to={[s * post, y + 0.045, z - 0.055]} w={0.03} d={0.016} finish="accent" name="turning hook" />
          <Beam from={[s * post, y + 0.045, z - 0.05]} to={[s * post, y + 0.02, z - 0.085]} w={0.03} d={0.014} finish="accent" name="turning hook" />
        </>}
        <Tube from={[s * (post + 0.045), y, z]} to={[s * (post + 0.075), y, z]} r={0.036} finish="steel" />
        <Tube from={[s * (post + 0.07), y, z]} to={[s * (post + 0.36), y, z]} r={0.025} finish="steel" name="plate horn" />
        <Plates at={[s * (post + 0.08), y, z]} dir={[s, 0, 0]} count={plates} r={r} peg={false} />
      </>}</Pair>
    </>
  )
}

/** Left and right of a machine that is the same on both sides. */
export function Pair({ children }: { children: (side: 1 | -1) => ReactNode }) {
  return <Both>{(s) => <group key={s}>{children(s)}</group>}</Both>
}

/** What every back squat must show. */
export const BACK_SQUAT = {
  id: 'back_squat',
  name: { en: 'Back squat', de: 'Kniebeuge', fr: 'Squat arrière', ar: 'القرفصاء بالبار' },
  phases: ['lower', 'press'],
  tempo: { out: 2, hold: 0.25, back: 1.4, rest: 0.5 },
  muscles: { quads: 1, glutes: 0.9, hamstrings: 0.4, lower_back: 0.35, abs: 0.25 },
  expect: [
    { joint: 'knee', start: [0, 25], end: [105, 130] },
    { joint: 'hip', start: [0, 25], end: [95, 130] },
    { joint: 'trunk', start: [0, 15], end: [25, 45] },
    { joint: 'spine', start: [-5, 5], end: [-5, 5] },
    { joint: 'ankle', start: [-15, 5], end: [-40, -15] },
  ],
} as const
