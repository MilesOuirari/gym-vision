/** Equipment that turns up in many demonstrations: benches, cable columns, racks, bars and bells in the hands. */
import type { ReactNode } from 'react'
import { add, addScaled, DEG, sub } from '../../three/vec'
import type { DemoSolve, V3 } from '../demo'
import { BarbellShape, Beam, Block, Both, Cable, Carry, Cushion, DumbbellShape, FloorBar, Pivot, Pulley, stackTop, Tube, WeightStack } from '../kit'

/**
 * A weight bench. The back pad starts at `hinge` (the top surface, where seat and back meet) and
 * runs backwards (−z); `incline` 0 is flat, 90 upright. The seat runs forward from the hinge.
 */
export function Bench({ hinge, incline = 0, back = 0.86, seat = 0.32, seatTilt = 0, width = 0.28, thick = 0.075 }: {
  hinge: V3; incline?: number; back?: number; seat?: number; seatTilt?: number; width?: number; thick?: number
}) {
  const a = incline * DEG
  const up: V3 = [0, Math.sin(a), -Math.cos(a)]
  const face: V3 = [0, Math.cos(a), Math.sin(a)]
  const s = seatTilt * DEG
  const fwd: V3 = [0, Math.sin(s), Math.cos(s)]
  const under = hinge[1] - thick - 0.03
  const headEnd = addScaled(addScaled(hinge, up, back * 0.8), face, -thick - 0.03)
  const x = hinge[0]
  const zf = hinge[2] + seat * 0.7
  const zb = hinge[2] - Math.max(0.3, Math.cos(a) * back * 0.86)
  return (
    <group>
      <Cushion at={addScaled(hinge, up, back / 2 + 0.008)} normal={face} long={up} size={[width, back]} thick={thick} name="bench back" />
      {seat > 0 && <Cushion at={addScaled(hinge, fwd, seat / 2 + 0.008)} normal={[0, Math.cos(s), -Math.sin(s)]} long={fwd} size={[width, seat]} thick={thick} name="bench seat" />}
      <Beam from={[x, under, hinge[2] - 0.12]} to={[x, under + Math.sin(s) * seat * 0.8, hinge[2] + seat * 0.8]} w={0.06} d={0.05} face={[0, 1, 0]} />
      <Beam from={[x, under, hinge[2] - 0.1]} to={headEnd} w={0.06} d={0.045} face={face} />
      <Beam from={[x, 0.05, zf]} to={[x, under, hinge[2] + seat * 0.45]} w={0.06} d={0.06} />
      {incline > 8
        ? <Beam from={[x, 0.07, hinge[2] - 0.28]} to={addScaled(addScaled(hinge, up, back * 0.5), face, -thick - 0.05)} w={0.045} d={0.045} finish="steel" />
        : <Beam from={[x, 0.05, zb]} to={[x, under, zb + 0.1]} w={0.06} d={0.06} />}
      <FloorBar from={[x, zb]} to={[x, zf]} />
      <FloorBar from={[x - 0.24, zf]} to={[x + 0.24, zf]} w={0.055} />
      <FloorBar from={[x - 0.28, zb]} to={[x + 0.28, zb]} w={0.055} />
      {incline > 8 && <Pivot at={[x, under, hinge[2] - 0.06]} r={0.03} width={0.1} />}
    </group>
  )
}

/**
 * A cable column: weight stack in a tower with a pulley carriage at height `pulley`, and the
 * cable running from it to `to` (normally a hand, taken from the solved body or your own path).
 * `at` is the middle of the tower on the floor, `yaw` the way it faces (0 = toward +z). The
 * cable leaves from `exitOf(at, yaw, pulley)`. The stack rises by itself as the cable is drawn out.
 */
export function CableColumn({ at, yaw = 0, pulley, height = 2.15, to, start, ratio = 0.5, slim = false }: {
  at: readonly [number, number]; yaw?: number; pulley: number; height?: number
  to: (k: number, t: number, s: DemoSolve | null) => V3
  /** Where `to` is at the start of the rep, to work out how much cable is drawn. */
  start: V3
  /** Metres the stack rises per metre of cable (dual pulleys: 0.5). */
  ratio?: number
  slim?: boolean
}) {
  const exit = exitOf(at, yaw, pulley)
  const len = (p: V3): number => Math.hypot(...sub(p, exit))
  const rest = len(start)
  const f: V3 = [Math.sin(yaw * DEG), 0, Math.cos(yaw * DEG)]
  const side: V3 = [f[2], 0, -f[0]]
  const rail = (s: number, y: number): V3 => add(add([at[0], y, at[1]], addScaled([0, 0, 0], f, 0.15)), addScaled([0, 0, 0], side, s * 0.075))
  return (
    <group>
      <WeightStack at={at} yaw={yaw} height={height} width={slim ? 0.2 : 0.24} lift={(k, t) => Math.max(0, (len(to(k, t, null)) - rest) * ratio)} />
      {[1, -1].map((s) => <Tube key={s} from={rail(s, 0.04)} to={rail(s, height)} r={0.019} finish="steel" />)}
      <Beam from={rail(1, height)} to={rail(-1, height)} w={0.05} d={0.05} face={[0, 1, 0]} />
      <Beam from={[at[0], height, at[1]]} to={addScaled([at[0], height, at[1]], f, 0.17)} w={0.05} d={0.05} face={[0, 1, 0]} />
      <Beam from={[at[0], 0.03, at[1]]} to={addScaled([at[0], 0.03, at[1]], f, 0.2)} w={0.2} d={0.05} face={[0, 1, 0]} />
      <Block at={addScaled([at[0], pulley, at[1]], f, 0.165)} size={[0.2, 0.1, 0.07]} rot={[0, yaw, 0]} finish="accent" name="carriage" />
      <Pulley at={addScaled(exit, f, -0.045)} axis={side} r={0.042} />
      <Pulley at={addScaled([at[0], stackTop(height) + 0.02, at[1]], f, 0.06)} axis={side} r={0.045} />
      <Cable path={(k, t, s) => [exit, to(k, t, s)]} />
    </group>
  )
}
/** Where the cable of a CableColumn leaves its pulley. */
export function exitOf(at: readonly [number, number], yaw: number, pulley: number): V3 {
  return [at[0] + Math.sin(yaw * DEG) * 0.255, pulley, at[1] + Math.cos(yaw * DEG) * 0.255]
}

/** A power rack: four uprights, `z` from its middle, with J-hooks at `hooks` and safety arms at `safeties`. */
export function Rack({ z = 0, width = 1.14, depth = 1.1, height = 2.2, hooks, safeties, half = false }: { z?: number; width?: number; depth?: number; height?: number; hooks?: number; safeties?: number; half?: boolean }) {
  const x = width / 2
  const front = z + depth / 2
  const back = z - depth / 2
  return (
    <group>
      <Both>{(s) => <group key={s}>
        <Beam from={[s * x, 0, back]} to={[s * x, height, back]} w={0.07} d={0.07} />
        {!half && <Beam from={[s * x, 0, front]} to={[s * x, height, front]} w={0.07} d={0.07} />}
        <Beam from={[s * x, 0.035, back]} to={[s * x, 0.035, front]} w={0.07} d={0.06} face={[0, 1, 0]} />
        {!half && <Beam from={[s * x, height, back]} to={[s * x, height, front]} w={0.07} d={0.06} face={[0, 1, 0]} />}
        {Array.from({ length: 14 }, (_, i) => <Tube key={i} from={[s * (x - 0.037), 0.5 + i * 0.11, half ? back : front]} to={[s * (x + 0.037), 0.5 + i * 0.11, half ? back : front]} r={0.01} finish="dark" solid="ignore" segments={10} />)}
        {hooks !== undefined && <Block at={[s * x, hooks - 0.04, (half ? back : front) - (half ? -0.07 : 0.07)]} size={[0.06, 0.05, 0.09]} finish="accent" name="hook" />}
        {safeties !== undefined && <Beam from={[s * x, safeties, back]} to={[s * x, safeties, half ? back + 0.6 : front]} w={0.05} d={0.05} face={[0, 1, 0]} finish="accent" />}
      </group>}</Both>
      <Beam from={[-x, height, back]} to={[x, height, back]} w={0.07} d={0.06} face={[0, 1, 0]} />
      {!half && <Tube from={[-x, height, front]} to={[x, height, front]} r={0.018} finish="steel" />}
      <Beam from={[-x, 0.035, back]} to={[x, 0.035, back]} w={0.07} d={0.06} face={[0, 1, 0]} />
    </group>
  )
}

/** Anything that sits centred between both hands and runs from one to the other: drawn around the origin along local Y. */
export function Between({ at, front = [0, 1, 0], children }: { at: (k: number, t: number) => V3; front?: V3; children: ReactNode }) {
  return <Carry at={at} along={() => [1, 0, 0]} front={() => front}>{children}</Carry>
}
/** A barbell whose middle is at `at(k, t)`, lying left to right. */
export function HeldBarbell({ at, ...shape }: { at: (k: number, t: number) => V3; length?: number; plate?: number; count?: number; r?: number }) {
  return <Between at={at}><BarbellShape {...shape} /></Between>
}
/** A pair of dumbbells: `at` and `axis` for the left one, the right one mirrored. */
export function HeldDumbbells({ at, axis, ...shape }: { at: (k: number, t: number) => V3; axis: (k: number, t: number) => V3; head?: number; headLength?: number; grip?: number; hex?: boolean }) {
  return (
    <Both>{(s) => (
      <Carry key={s} at={(k, t) => { const p = at(k, t); return [s * p[0], p[1], p[2]] }} along={(k, t) => { const a = axis(k, t); return [s * a[0], a[1], a[2]] }}>
        <DumbbellShape {...shape} />
      </Carry>
    )}</Both>
  )
}

