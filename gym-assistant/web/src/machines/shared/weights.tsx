/** Parts and body placing shared by the free-weight and functional-training demonstrations. */
import type { ReactNode } from 'react'
import { add, addScaled, DEG, normalize, sub } from '../../three/vec'
import type { DemoSolve, V3 } from '../demo'
import { Beam, Bent, Block, Both, Carry, type Finish, Shift, Tube } from '../kit'

// ---------------------------------------------------------------- where the trunk is

export const trunkDirs = (pitch: number): { up: V3; front: V3 } => {
  const a = pitch * DEG
  return { up: [0, Math.cos(a), Math.sin(a)], front: [0, -Math.sin(a), Math.cos(a)] }
}
/** A point fixed to the trunk: `u` metres from the hips toward the head, `f` in front, `x` to the left. */
export function onTrunk(hips: V3, pitch: number, u: number, f = 0, x = 0): V3 {
  const { up, front } = trunkDirs(pitch)
  return add(addScaled(addScaled(hips, up, u), front, f), [x, 0, 0])
}
/** Where the hips must be for the middle of the shoulders to be at `s`. */
export function hipsUnder(s: V3, pitch: number): V3 {
  const { up, front } = trunkDirs(pitch)
  return sub(sub(s, [0, up[1] * 0.458, up[2] * 0.458]), [0, front[1] * 0.025, front[2] * 0.025])
}

// ---------------------------------------------------------------- plates and bars

export type PlateStyle = 'iron' | 'bumper' | 'studio'

/** One plate. `at` is its middle, `dir` the line of its hole. */
export function Disc({ at = [0, 0, 0], dir = [1, 0, 0], r = 0.2, thick = 0.035, style = 'iron', colour = 'red', solid = 'hard' }: {
  at?: V3; dir?: V3; r?: number; thick?: number; style?: PlateStyle; colour?: Finish; solid?: 'hard' | 'soft' | 'ignore'
}) {
  const d = normalize(dir)
  const across = (h: number): [V3, V3] => [addScaled(at, d, -h / 2), addScaled(at, d, h / 2)]
  const ring = (rr: number, h: number, f: Finish) => <Tube from={across(h)[0]} to={across(h)[1]} r={rr} finish={f} solid="ignore" segments={44} />
  const body: Finish = style === 'iron' ? 'iron' : style === 'bumper' ? 'rubber' : colour
  // grip slots, round the hole
  const u: V3 = Math.abs(d[1]) > 0.9 ? [1, 0, 0] : normalize([-d[1], d[0], 0])
  const v: V3 = normalize([u[1] * d[2] - u[2] * d[1], u[2] * d[0] - u[0] * d[2], u[0] * d[1] - u[1] * d[0]])
  return (
    <group>
      <Tube from={across(thick)[0]} to={across(thick)[1]} r={r} finish={body} segments={44} name="plate" solid={solid} />
      {style === 'iron' && <>
        {ring(r * 0.86, thick + 0.002, 'dark')}
        {ring(r * 0.36, thick + 0.012, 'iron')}
        {[90, 210, 330].map((a) => {
          const c = addScaled(addScaled(at, u, Math.cos(a * DEG) * r * 0.6), v, Math.sin(a * DEG) * r * 0.6)
          const t = addScaled(addScaled([0, 0, 0], u, -Math.sin(a * DEG)), v, Math.cos(a * DEG))
          return <Tube key={a} from={addScaled(c, t, -r * 0.2)} to={addScaled(c, t, r * 0.2)} r={Math.min(r * 0.085, thick / 2 + 0.003)} finish="rubber" solid="ignore" />
        })}
      </>}
      {style === 'bumper' && <>
        {ring(r * 0.8, thick + 0.003, colour)}
        {ring(r * 0.62, thick + 0.006, 'rubber')}
        {ring(r * 0.3, thick + 0.012, 'steel')}
      </>}
      {style === 'studio' && ring(r * 0.55, thick + 0.004, 'dark')}
      {ring(0.028, thick + 0.016, 'steel')}
    </group>
  )
}

/** Plates on both sleeves of a bar lying along x around the origin; `from` is the distance of the first plate from the middle. */
export function Loaded({ from, count = 1, r = 0.225, thick = 0.05, style = 'bumper', colours = ['red', 'accent'] as Finish[], collar = true }: {
  from: number; count?: number; r?: number; thick?: number; style?: PlateStyle; colours?: Finish[]; collar?: boolean
}) {
  return (
    <Both>{(s) => <group key={s}>
      {Array.from({ length: count }, (_, i) => <Disc key={i} at={[s * (from + thick / 2 + i * (thick + 0.004)), 0, 0]} r={r - i * 0.012} thick={thick} style={style} colour={colours[i % colours.length]} />)}
      {collar && <SpringCollar x={s * (from + count * (thick + 0.004) + 0.012)} />}
    </group>}</Both>
  )
}

/** A spring clip on a sleeve at `x`: the coil and its two handles. */
export function SpringCollar({ x, r = 0.031, finish = 'steel' }: { x: number; r?: number; finish?: Finish }) {
  const coil: V3[] = Array.from({ length: 33 }, (_, i) => {
    const a = (i / 32) * Math.PI * 4 + 2.2
    return [x + (i / 32 - 0.5) * 0.024, Math.cos(a) * r, Math.sin(a) * r]
  })
  return (
    <group>
      <Bent points={coil} r={0.0055} finish={finish} segments={90} tension={0.5} />
      {[0, 32].map((i) => <Tube key={i} from={coil[i]} to={[coil[i][0], coil[i][1] * 2.6, coil[i][2] * 2.6]} r={0.0055} finish={finish} solid="ignore" />)}
    </group>
  )
}

/** A straight Olympic bar along x: thin shaft, thick rotating sleeves. */
export function OlympicBar({ length = 2.2, solid = 'hard' }: { length?: number; solid?: 'hard' | 'soft' | 'ignore' }) {
  const shoulder = length / 2 - 0.42
  return (
    <group>
      <Tube from={[-shoulder, 0, 0]} to={[shoulder, 0, 0]} r={0.0145} finish="steel" solid={solid} />
      <Both>{(s) => <group key={s}>
        {[0.2, 0.41].map((x) => <Tube key={x} from={[s * x, 0, 0]} to={[s * (x + 0.012), 0, 0]} r={0.0152} finish="dark" solid="ignore" />)}
        <Tube from={[s * shoulder, 0, 0]} to={[s * (shoulder + 0.035), 0, 0]} r={0.04} finish="steel" />
        <Tube from={[s * (shoulder + 0.035), 0, 0]} to={[(s * length) / 2, 0, 0]} r={0.025} finish="steel" />
      </group>}</Both>
    </group>
  )
}

/** Children drawn around the origin, moved to `at` (and turned: local y along `along`, local z toward `front`). */
export function At({ at, children }: { at: (k: number, t: number, s: DemoSolve | null) => V3; children: ReactNode }) {
  return <Carry at={at}>{children}</Carry>
}
/** Children drawn in the trunk's own frame (x left, y up the spine, z out of the chest), origin where `at` says. */
export function OnBody({ at, pitch, children }: { at: (k: number, t: number) => V3; pitch: (k: number, t: number) => number; children: ReactNode }) {
  return <Carry at={at} along={(k, t) => trunkDirs(pitch(k, t)).up} front={(k, t) => trunkDirs(pitch(k, t)).front}>{children}</Carry>
}

// ---------------------------------------------------------------- floors

/** A lifting platform: boards to stand on, rubber where the plates land. */
export function Platform({ width = 2.4, depth = 1.5, z = 0 }: { width?: number; depth?: number; z?: number }) {
  return (
    <group>
      <Block at={[0, -0.006, z]} size={[0.95, 0.018, depth]} radius={0.003} finish="wood" solid="ignore" name="platform" />
      <Both>{(s) => <Block key={s} at={[s * (0.475 + (width - 0.95) / 4), -0.006, z]} size={[(width - 0.95) / 2, 0.018, depth]} radius={0.003} finish="mat" solid="ignore" name="platform" />}</Both>
    </group>
  )
}

/** A strip of turf or floor whose cross-lines move backwards: the figure walks or pushes on the spot. */
export function Track({ width, from, to, spacing, travel }: { width: number; from: number; to: number; spacing: number; /** metres covered in one cycle, a whole number of spacings */ travel: number }) {
  const n = Math.floor((to - from) / spacing)
  return (
    <group>
      <Block at={[0, -0.005, (from + to) / 2]} size={[width, 0.012, to - from]} radius={0.003} finish="mat" solid="ignore" name="turf" />
      <Shift by={(_, t) => [0, 0, -((t * travel) % spacing)]}>
        {Array.from({ length: n }, (_, i) => <Block key={i} at={[0, 0.003, from + (i + 1) * spacing - 0.02]} size={[width * 0.96, 0.002, 0.025]} radius={0.0005} finish="touch" solid="ignore" />)}
      </Shift>
    </group>
  )
}

/**
 * One foot of a walk on the spot, u = 0..1 of its own cycle: on the ground from `front` to `back`
 * for the first `stance` of it, then swung forward, `lift` high. Heel rises by `toe` degrees at the back.
 */
export function step(u: number, front: number, back: number, stance = 0.6, lift = 0.1, toe = 25): { z: number; y: number; heel: number } {
  const s = u - Math.floor(u)
  const sm = (x: number): number => x * x * (3 - 2 * x)
  if (s < stance) {
    const f = s / stance
    return { z: front + (back - front) * f, y: 0, heel: toe * sm(Math.max(0, (f - 0.6) / 0.4)) }
  }
  const f = (s - stance) / (1 - stance)
  // leaves and lands at the speed of the ground, so nothing jumps
  const m = ((back - front) / stance) * (1 - stance)
  const z = back + m * f + (front - back - m) * (3 * f * f - 2 * f * f * f)
  return { z, y: lift * Math.sin(Math.PI * f) ** 2, heel: toe * (1 - sm(Math.min(1, f * 1.4))) }
}
/** A foot on its ball at this point with the heel `heel` degrees up; the toes stay flat on the floor. */
export function onBall(x: number, y: number, z: number, heel: number, out = 0): { foot: V3; at: 'ball'; forward: V3; heel: number } {
  return { foot: [x, y, z], at: 'ball', forward: [out, 0, 1], heel }
}

/** An A-frame or two-post stand with round pegs, for spare plates. `at` is the middle of its foot. */
export function PlateTree({ at, face = [1, 0, 0], style = 'iron' }: { at: readonly [number, number]; face?: V3; style?: PlateStyle }) {
  const [x, z] = at
  const f = normalize(face)
  const pegs: [number, number, number][] = [[0.27, 0.2, 2], [0.62, 0.16, 2], [0.91, 0.11, 2]]
  return (
    <group>
      <Beam from={[x, 0.03, z]} to={[x, 1.08, z]} w={0.07} d={0.07} />
      <Beam from={[x, 0.035, z - 0.3]} to={[x, 0.035, z + 0.3]} w={0.07} d={0.06} face={[0, 1, 0]} />
      <Beam from={[x - 0.22, 0.035, z]} to={[x + 0.22, 0.035, z]} w={0.07} d={0.06} face={[0, 1, 0]} />
      {pegs.map(([y, r, n]) => {
        const root: V3 = [x, y, z]
        return (
          <group key={y}>
            <Tube from={root} to={addScaled(root, f, 0.06 + n * 0.04)} r={0.022} finish="steel" />
            {Array.from({ length: n }, (_, i) => <Disc key={i} at={addScaled(root, f, 0.058 + i * 0.038)} dir={f} r={r} thick={0.032} style={style} colour={y > 0.5 ? 'accent' : 'red'} />)}
          </group>
        )
      })}
    </group>
  )
}
