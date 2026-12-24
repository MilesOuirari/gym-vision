/**
 * The standing figure on its lit stage, with muscles that warm up one after another (main
 * movers first, 900 ms in all), a figure that turns on a spring to face what matters, and a
 * slow turntable drift. Reduced motion: no drift, no sweep, the figure simply faces the view.
 */
import { useFrame, useThree } from '@react-three/fiber'
import { type CSSProperties, type MouseEvent, useEffect, useMemo, useRef } from 'react'
import type { Group } from 'three'
import { MUSCLES, type MuscleId } from '../contracts/body'
import type { RigPose } from '../contracts/figure'
import { Figure, type FigureFrame, PRIORITY } from '../three/Figure'
import { solveRig } from '../three/rig'
import { Stage, type StageFocus, useStage } from '../three/Stage'

const DEG = Math.PI / 180
const STAND: RigPose = {
  leftShoulder: { abduct: 9, flex: 3 }, rightShoulder: { abduct: 9, flex: 3 },
  leftElbow: 14, rightElbow: 14,
  leftHip: { abduct: 3, rotate: 6 }, rightHip: { abduct: 3, rotate: 6 },
  head: { pitch: -2 },
}

export type Heat = Partial<Record<MuscleId, number>>

interface BodyProps { heat: Heat; yaw: number; sweep: boolean; drift: boolean; onYaw?: (deg: number) => void }

export function Body({ heat, yaw, sweep, drift, onYaw }: BodyProps) {
  const { reducedMotion, theme } = useStage()
  const invalidate = useThree((s) => s.invalidate)
  const solve = useMemo(() => solveRig(STAND), [])
  const live = useRef<FigureFrame>({ pose: solve.joints, hints: solve.hints, muscles: {} })
  const values = useRef<Partial<Record<MuscleId, number>>>({})
  const group = useRef<Group>(null)
  const t0 = useRef<number | null>(null)
  const turn = useRef({ angle: yaw * DEG, vel: 0 })
  const order = useMemo(() => {
    const ids = (Object.keys(heat) as MuscleId[]).filter((m) => (heat[m] ?? 0) > 0).sort((a, b) => (heat[b] ?? 0) - (heat[a] ?? 0))
    const delay = new Map<MuscleId, number>()
    ids.forEach((m, i) => delay.set(m, (i / Math.max(1, ids.length - 1)) * 0.45))
    return delay
  }, [heat])

  useEffect(() => { t0.current = null; invalidate() }, [heat, invalidate])
  useEffect(() => { invalidate() }, [yaw, invalidate])

  useFrame((state, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05)
    if (t0.current === null) t0.current = state.clock.elapsedTime
    const t = state.clock.elapsedTime - t0.current
    const instant = reducedMotion || !sweep
    let moving = false
    const v = values.current
    for (const id of MUSCLES) {
      const target = heat[id] ?? 0
      const cur = v[id] ?? 0
      const started = instant || t >= (order.get(id) ?? 0)
      const goal = started ? target : 0
      // a muscle warming up takes about 450 ms; cooling is quicker
      const next = instant ? goal : cur + (goal - cur) * (1 - Math.exp(-delta * (goal > cur ? 7 : 10)))
      if (Math.abs(next - goal) > 0.004) moving = true
      if (next > 0.004) v[id] = next
      else delete v[id]
    }
    live.current.muscles = v

    // turn on the figure spring (stiffness 120, damping 20)
    const s = turn.current
    const want = yaw * DEG
    if (reducedMotion) { s.angle = want; s.vel = 0 }
    else {
      // take the short way round
      let d = want - s.angle
      d = Math.atan2(Math.sin(d), Math.cos(d))
      const acc = 120 * d - 20 * s.vel
      s.vel += acc * delta
      s.angle += s.vel * delta
      if (Math.abs(d) > 0.002 || Math.abs(s.vel) > 0.002) moving = true
    }
    const sway = drift && !reducedMotion ? Math.sin(state.clock.elapsedTime * 0.32) * 11 * DEG : 0
    if (group.current) group.current.rotation.y = s.angle + sway
    onYaw?.((s.angle + sway) / DEG)
    if (moving) invalidate()
  }, PRIORITY.POSE)

  return (
    <group ref={group}>
      <Figure pose={solve.joints} hints={solve.hints} live={live} theme={theme} />
    </group>
  )
}

export interface BodyStageProps {
  heat: Heat
  /** Degrees the figure is turned away from the viewer: 0 faces you, 180 shows the back. */
  yaw?: number
  /** Warm the muscles up one after another when the heat changes. */
  sweep?: boolean
  /** Slow turntable sway, and drawing every frame while it runs. */
  drift?: boolean
  orbit?: 'free' | 'horizontal' | false
  viewAngle?: number
  elevation?: number
  focus?: StageFocus
  reduced: boolean
  className?: string
  style?: CSSProperties
  label: string
  onYaw?: (deg: number) => void
  onTap?: (e: MouseEvent<HTMLDivElement>) => void
}

export function BodyStage({ heat, yaw = 0, sweep = true, drift = false, orbit = 'horizontal', viewAngle = 0, elevation = 7, focus, reduced, className, style, label, onYaw, onTap }: BodyStageProps) {
  return (
    <div className={`stage-box ${className ?? ''}`} style={style} role="img" aria-label={label} onClick={onTap}>
      <Stage viewAngle={viewAngle} elevation={elevation} focus={focus} orbit={orbit} paused={!drift} reducedMotion={reduced}>
        <Body heat={heat} yaw={yaw} sweep={sweep} drift={drift} onYaw={onYaw} />
      </Stage>
    </div>
  )
}
