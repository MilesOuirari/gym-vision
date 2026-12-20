/**
 * Replays a rep as the camera saw it, on the figure, next to (or over) the ideal movement.
 *
 *   <Replay frames={rep.frames} ideal={squat} progress={scrub} faultJoints={['left_knee']} />
 *
 * "You" is the solid figure; the ideal is the glass one, time-aligned so both reach the
 * turning point of the rep together. The camera starts where the phone stood, which is the
 * one viewpoint where the replay is exactly what was recorded: from any other angle the depth
 * is an estimate (see replay.ts) — say so near the replay, e.g. "3D view estimated from one camera".
 */
import { useFrame, useThree } from '@react-three/fiber'
import { type CSSProperties, useEffect, useMemo, useRef } from 'react'
import type { Group } from 'three'
import type { JointName, Pose3D } from '../contracts/body'
import type { ExerciseAnimation } from '../contracts/figure'
import { Figure, type FigureFrame, PRIORITY } from './Figure'
import { type CameraFrame, type ReplayOptions, type ReplayTrack, framesToTrack, idealTime, sampleTrack } from './replay'
import { sampleRig } from './rig'
import { Stage, type StageFocus, type StageProps, useStage } from './Stage'
import type { FigureTheme } from './theme'

export interface ReplayProps {
  /** RepRecord.frames. */
  frames: ReadonlyArray<CameraFrame>
  /** The ideal movement to compare against, drawn as a glass figure. */
  ideal?: ExerciseAnimation
  /** 'overlay': the ideal stands in the same spot. 'side': the two stand next to each other. Default 'overlay'. */
  layout?: 'overlay' | 'side'
  /** Show exactly this moment, 0..1 (for a scrubber). Leave out to play in a loop. */
  progress?: number
  /** 1 = the pace it was recorded at. */
  speed?: number
  paused?: boolean
  faultJoints?: ReadonlyArray<JointName>
  /** Called as the replay advances. */
  onProgress?: (t: number) => void
  /** Camera picture details; see ReplayOptions. */
  camera?: ReplayOptions
  /** Start angle; defaults to where the phone camera stood. */
  viewAngle?: number
  elevation?: number
  orbit?: StageProps['orbit']
  zoom?: boolean
  shadows?: boolean
  reducedMotion?: boolean
  theme?: FigureTheme
  className?: string
  style?: CSSProperties
}

interface Framing { focus: StageFocus; gap: number }

/** What to keep in view, and how far apart the two figures stand in the side-by-side layout. */
function framing(track: ReplayTrack, ideal: ExerciseAnimation | undefined, side: boolean): Framing {
  const lo = [Infinity, 0, Infinity]
  const hi = [-Infinity, -Infinity, -Infinity]
  const take = (pose: Pose3D): void => {
    for (const p of Object.values(pose)) for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i], p[i]); hi[i] = Math.max(hi[i], p[i]) }
  }
  track.frames.forEach(take)
  if (ideal) for (let i = 0; i < 8; i++) take(sampleRig(ideal, i / 8).joints)
  if (!Number.isFinite(lo[0])) return { focus: { center: [0, 0.9, 0], size: [0.8, 1.85, 0.6] }, gap: 0.5 }
  const pad = 0.16
  const tall = hi[1] + 0.12
  if (!side) {
    return {
      focus: { center: [(lo[0] + hi[0]) / 2, tall / 2, (lo[2] + hi[2]) / 2], size: [hi[0] - lo[0] + pad * 2, tall, hi[2] - lo[2] + pad * 2] },
      gap: 0,
    }
  }
  // each figure turns in place, so give each a circle as wide as the movement reaches from its centre
  const reach = Math.max(Math.hypot(Math.max(-lo[0], hi[0]), Math.max(-lo[2], hi[2])), 0.3) + 0.08
  const gap = Math.min(1, Math.max(0.5, reach * 0.95))
  return { focus: { center: [0, tall / 2, 0], size: [gap * 2 + reach * 1.3, tall, gap * 2 + reach * 1.3], round: true }, gap }
}

interface SceneProps {
  track: ReplayTrack
  ideal?: ExerciseAnimation
  gap: number
  progress?: number
  speed: number
  faultJoints?: ReadonlyArray<JointName>
  onProgress?: (t: number) => void
}

function Scene({ track, ideal, gap, progress, speed, faultJoints, onProgress }: SceneProps) {
  const { reducedMotion, running, theme } = useStage()
  const invalidate = useThree((s) => s.invalidate)
  const time = useRef(0)
  const shown = useRef(-1)
  const first = useMemo(() => sampleTrack(track, 0), [track])
  const idealFirst = useMemo(() => (ideal ? sampleRig(ideal, 0) : null), [ideal])
  const you = useRef<FigureFrame | null>(first ? { pose: first } : null)
  const ghost = useRef<FigureFrame | null>(idealFirst ? { pose: idealFirst.joints, hints: idealFirst.hints } : null)
  const youGroup = useRef<Group>(null)
  const ghostGroup = useRef<Group>(null)

  useEffect(() => { time.current = 0; shown.current = -1 }, [track])
  useEffect(() => { invalidate() }, [invalidate, track, ideal, gap, progress, reducedMotion, faultJoints])

  useFrame(({ camera }, delta) => {
    let t: number
    if (progress !== undefined) t = progress
    else if (reducedMotion) t = track.peak
    else {
      if (running && track.durationMs > 0) time.current = (time.current + (Math.min(delta, 0.1) * 1000 * speed) / track.durationMs) % 1
      t = time.current
    }
    const pose = sampleTrack(track, t)
    if (pose && you.current) you.current.pose = pose
    if (ideal) {
      const solve = sampleRig(ideal, idealTime(track, ideal, t))
      if (ghost.current) { ghost.current.pose = solve.joints; ghost.current.hints = solve.hints }
    }
    // side by side: each figure stands to one side of the screen however the view is turned
    const e = camera.matrixWorld.elements
    const l = Math.hypot(e[0], e[2]) || 1
    const dx = (e[0] / l) * gap
    const dz = (e[2] / l) * gap
    youGroup.current?.position.set(-dx, 0, -dz)
    ghostGroup.current?.position.set(dx, 0, dz)
    if (onProgress && t !== shown.current) { shown.current = t; onProgress(t) }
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

export function Replay(props: ReplayProps) {
  const { frames, ideal, layout = 'overlay', speed = 1, paused = false, camera } = props
  const aspect = camera?.aspect, mirrored = camera?.mirrored, minConfidence = camera?.minConfidence, smoothingMs = camera?.smoothingMs
  const track = useMemo(
    () => framesToTrack(frames, { aspect, mirrored, minConfidence, smoothingMs }),
    [frames, aspect, mirrored, minConfidence, smoothingMs],
  )
  const side = layout === 'side' && !!ideal
  const { focus, gap } = useMemo(() => framing(track, ideal, side), [track, ideal, side])
  return (
    <Stage
      viewAngle={props.viewAngle ?? track.cameraAngle}
      elevation={props.elevation}
      focus={focus}
      paused={paused || props.progress !== undefined}
      orbit={props.orbit}
      zoom={props.zoom}
      shadows={props.shadows}
      reducedMotion={props.reducedMotion}
      theme={props.theme}
      className={props.className}
      style={props.style}
    >
      <Scene
        track={track}
        ideal={ideal}
        gap={gap}
        progress={props.progress}
        speed={speed}
        faultJoints={props.faultJoints}
        onProgress={props.onProgress}
      />
    </Stage>
  )
}
