/**
 * The replay scene: you in stone, the ideal in glass, side by side or overlaid, with the fault
 * angle pinned on the joint. Built from the same parts as three/Replay (track, ideal timing,
 * Figure, Stage), plus a label that follows the joint. Scrubbing writes the moment straight
 * into a ref, so the pose follows the finger with no easing; switching layout slides the ghost
 * over 600 ms.
 */
import { useFrame, useThree } from '@react-three/fiber'
import { type MutableRefObject, type ReactNode, useEffect, useMemo, useRef } from 'react'
import { type Group, Vector3 } from 'three'
import type { JointName, Pose3D } from '../../contracts/body'
import type { ExerciseAnimation } from '../../contracts/figure'
import { Figure, type FigureFrame, PRIORITY } from '../../three/Figure'
import { idealTime, type ReplayTrack, sampleTrack } from '../../three/replay'
import { sampleRig } from '../../three/rig'
import { Stage, type StageFocus, useStage } from '../../three/Stage'

export interface ReplayClock {
  /** 0..1 through the rep. */
  t: number
  playing: boolean
  /** Called on every advance while playing, to move the scrubber without re-rendering. */
  onTick?: (t: number) => void
  /** Set by the scene: ask for a redraw after changing t or playing from outside. */
  kick?: () => void
}

function framing(track: ReplayTrack, ideal: ExerciseAnimation | undefined, side: boolean): { focus: StageFocus; gap: number } {
  const lo = [Infinity, 0, Infinity]
  const hi = [-Infinity, -Infinity, -Infinity]
  const take = (pose: Pose3D): void => {
    for (const p of Object.values(pose)) for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i], p[i]); hi[i] = Math.max(hi[i], p[i]) }
  }
  track.frames.forEach(take)
  if (ideal) for (let i = 0; i < 8; i++) take(sampleRig(ideal, i / 8).joints)
  if (!Number.isFinite(lo[0])) return { focus: { center: [0, 0.9, 0], size: [0.8, 1.85, 0.6] }, gap: 0.5 }
  const tall = hi[1] + 0.14
  const reach = Math.max(Math.hypot(Math.max(-lo[0], hi[0]), Math.max(-lo[2], hi[2])), 0.3) + 0.08
  const gap = Math.min(0.95, Math.max(0.48, reach * 0.92))
  if (!side) return { focus: { center: [0, tall / 2, 0], size: [reach * 2.2, tall, reach * 2.2], round: true }, gap }
  return { focus: { center: [0, tall * 0.46, 0], size: [gap * 2 + reach * 2.1, tall * 0.92, gap * 2 + reach * 2.1], round: true }, gap }
}

interface SceneProps {
  track: ReplayTrack
  ideal?: ExerciseAnimation
  side: boolean
  gap: number
  clock: MutableRefObject<ReplayClock>
  faultJoints: JointName[]
  pin?: JointName
  youLabel?: ReactNode
  idealLabel?: ReactNode
}

interface Pins { you: MutableRefObject<HTMLDivElement | null>; ideal: MutableRefObject<HTMLDivElement | null> }

function Scene({ track, ideal, side, gap, clock, faultJoints, pin, pins }: Omit<SceneProps, 'youLabel' | 'idealLabel'> & { pins: Pins }) {
  const { reducedMotion, theme } = useStage()
  const invalidate = useThree((s) => s.invalidate)
  const first = useMemo(() => sampleTrack(track, clock.current.t), [track, clock])
  const idealFirst = useMemo(() => (ideal ? sampleRig(ideal, 0) : null), [ideal])
  const you = useRef<FigureFrame | null>(first ? { pose: first } : null)
  const ghost = useRef<FigureFrame | null>(idealFirst ? { pose: idealFirst.joints, hints: idealFirst.hints } : null)
  const youGroup = useRef<Group>(null)
  const ghostGroup = useRef<Group>(null)
  const size = useThree((s) => s.size)
  const v = useMemo(() => new Vector3(), [])
  const offset = useRef(side ? gap : 0)
  const shown = useRef(-1)

  useEffect(() => { invalidate() }, [invalidate, side, track, ideal, pin])
  useEffect(() => { clock.current.kick = invalidate }, [clock, invalidate])

  useFrame(({ camera }, raw) => {
    const delta = Math.min(raw, 0.05)
    const c = clock.current
    if (c.playing && track.durationMs > 0) {
      c.t = (c.t + (delta * 1000) / track.durationMs) % 1
      c.onTick?.(c.t)
    }
    const t = c.t
    const pose = sampleTrack(track, t)
    if (pose && you.current) you.current.pose = pose
    let idealPose: Pose3D | null = null
    if (ideal && ghost.current) {
      const solve = sampleRig(ideal, idealTime(track, ideal, t))
      ghost.current.pose = solve.joints
      ghost.current.hints = solve.hints
      idealPose = solve.joints
    }
    // the ghost slides between beside you and onto you (about 600 ms)
    const want = side ? gap : 0
    offset.current = reducedMotion ? want : offset.current + (want - offset.current) * (1 - Math.exp(-delta * 7))
    const moving = Math.abs(want - offset.current) > 1e-3
    const e = camera.matrixWorld.elements
    const l = Math.hypot(e[0], e[2]) || 1
    const dx = (e[0] / l) * offset.current
    const dz = (e[2] / l) * offset.current
    youGroup.current?.position.set(-dx, 0, -dz)
    ghostGroup.current?.position.set(dx, 0, dz)
    // labels are plain elements over the canvas, moved to where the joint is on screen
    const place = (el: HTMLDivElement | null, p: readonly number[] | undefined, ox: number, oz: number, visible: boolean): void => {
      if (!el) return
      if (!p || !visible) { el.style.opacity = '0'; return }
      v.set(p[0] + ox, p[1], p[2] + oz).project(camera)
      const x = ((v.x + 1) / 2) * size.width
      el.style.opacity = '1'
      el.style.transform = `translate(${x}px, ${((1 - v.y) / 2) * size.height}px)`
      // keep the label on screen: near the right edge it hangs to the left of the joint
      el.classList.toggle('flip', x > size.width - 120)
    }
    place(pins.you.current, pin && pose ? pose[pin] : undefined, -dx, -dz, true)
    place(pins.ideal.current, pin && idealPose ? idealPose[pin] : undefined, dx, dz, offset.current > gap * 0.6)
    if (moving || c.playing || t !== shown.current) { shown.current = t; invalidate() }
  }, PRIORITY.POSE)

  if (!first) return null
  return (
    <>
      <group ref={youGroup}>
        <Figure pose={first} live={you} faultJoints={faultJoints} theme={theme} />
      </group>
      {idealFirst && (
        <group ref={ghostGroup}>
          <Figure pose={idealFirst.joints} hints={idealFirst.hints} live={ghost} variant="ghost" theme={theme} />
        </group>
      )}
    </>
  )
}

export function ReplayStage(props: Omit<SceneProps, 'gap'> & { reduced: boolean; className?: string; label: string }) {
  const { track, ideal, side } = props
  const { focus, gap } = useMemo(() => framing(track, ideal, side), [track, ideal, side])
  const you = useRef<HTMLDivElement | null>(null)
  const idealEl = useRef<HTMLDivElement | null>(null)
  const pins = useMemo(() => ({ you, ideal: idealEl }), [])
  const { youLabel, idealLabel, ...rest } = props
  return (
    <div className={`stage-box ${props.className ?? ''}`} role="img" aria-label={props.label}>
      <Stage viewAngle={track.cameraAngle} elevation={6} focus={focus} orbit="horizontal" paused reducedMotion={props.reduced}>
        <Scene {...rest} gap={gap} pins={pins} />
      </Stage>
      <div className="pin-layer" aria-hidden="true">
        {youLabel && <div ref={you} className="pin-at" style={{ opacity: 0 }}>{youLabel}</div>}
        {idealLabel && <div ref={idealEl} className="pin-at" style={{ opacity: 0 }}>{idealLabel}</div>}
      </div>
    </div>
  )
}
