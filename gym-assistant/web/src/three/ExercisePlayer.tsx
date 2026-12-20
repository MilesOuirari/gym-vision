/**
 * Plays one exercise on the figure, with its equipment, on its own stage.
 *
 *   <ExercisePlayer animation={squat} />
 *
 * Muscles glow as far as the animation says each one works, and harder around the hardest
 * point of the rep. With `progress` set the figure shows exactly that moment (for scrubbing
 * and for still pictures); in reduced-motion mode it shows the hardest point of the rep, still.
 */
import { useFrame, useThree } from '@react-three/fiber'
import { type CSSProperties, useEffect, useMemo, useRef } from 'react'
import { type JointName, JOINTS, MUSCLES, type MuscleId } from '../contracts/body'
import type { ExerciseAnimation, PropKind } from '../contracts/figure'
import { Figure, type FigureFrame, PRIORITY } from './Figure'
import { ExerciseProp, propExtent } from './props'
import { repProfile, sampleRig } from './rig'
import { Stage, type StageFocus, type StageProps, useStage } from './Stage'
import type { FigureTheme } from './theme'

export interface ExercisePlayerProps {
  animation: ExerciseAnimation
  /** 1 = the animation's own pace. */
  speed?: number
  paused?: boolean
  /** Light up the working muscles (default true). */
  showMuscles?: boolean
  /** Where the camera starts; defaults to the animation's own best side. */
  viewAngle?: number
  /** Show exactly this moment of the rep, 0..1, instead of playing. */
  progress?: number
  /** Draw this equipment instead of the animation's own. */
  prop?: PropKind
  faultJoints?: ReadonlyArray<JointName>
  /** Called as the rep advances (not every frame while paused). */
  onProgress?: (t: number) => void
  elevation?: number
  orbit?: StageProps['orbit']
  zoom?: boolean
  shadows?: boolean
  reducedMotion?: boolean
  theme?: FigureTheme
  className?: string
  style?: CSSProperties
}

/** The box the whole rep happens in, with its equipment, for framing the camera. */
export function exerciseFocus(animation: ExerciseAnimation, prop: PropKind = animation.prop ?? 'none'): StageFocus {
  const lo = [Infinity, Infinity, Infinity]
  const hi = [-Infinity, -Infinity, -Infinity]
  for (let i = 0; i < 24; i++) {
    const joints = sampleRig(animation, i / 24).joints
    for (const name of JOINTS) {
      const p = joints[name]
      for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], p[k]); hi[k] = Math.max(hi[k], p[k]) }
    }
  }
  // Joints are inside the body: add the flesh around them, the top of the head, hands and feet.
  const pad = [0.17, 0.16, 0.2]
  for (let k = 0; k < 3; k++) { lo[k] -= pad[k]; hi[k] += pad[k] }
  lo[1] = 0
  const extra = propExtent(prop)
  const cx = (lo[0] + hi[0]) / 2
  if (extra.x) { lo[0] = Math.min(lo[0], cx - extra.x); hi[0] = Math.max(hi[0], cx + extra.x) }
  if (extra.top) hi[1] = Math.max(hi[1], extra.top)
  if (extra.front) hi[2] = Math.max(hi[2], extra.front)
  return {
    center: [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, (lo[2] + hi[2]) / 2],
    size: [hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]],
  }
}

interface SceneProps {
  animation: ExerciseAnimation
  speed: number
  showMuscles: boolean
  progress?: number
  prop: PropKind
  faultJoints?: ReadonlyArray<JointName>
  onProgress?: (t: number) => void
}

function Scene({ animation, speed, showMuscles, progress, prop, faultJoints, onProgress }: SceneProps) {
  const { reducedMotion, running, theme } = useStage()
  const invalidate = useThree((s) => s.invalidate)
  const profile = useMemo(() => repProfile(animation), [animation])
  const time = useRef(0)
  const muscles = useRef<Partial<Record<MuscleId, number>>>({})
  const first = useMemo(() => sampleRig(animation, 0), [animation])
  const live = useRef<FigureFrame>({ pose: first.joints, hints: first.hints })
  const shown = useRef(-1)

  useEffect(() => { time.current = 0; shown.current = -1 }, [animation])
  useEffect(() => { invalidate() }, [invalidate, animation, progress, showMuscles, reducedMotion, prop, faultJoints])

  useFrame((_, delta) => {
    let t: number
    if (progress !== undefined) t = progress
    else if (reducedMotion) t = profile.peakT
    else {
      if (running) time.current = (time.current + (Math.min(delta, 0.1) * 1000 * speed) / animation.durationMs) % 1
      t = time.current
    }
    const solve = sampleRig(animation, t)
    const m = muscles.current
    const effort = showMuscles ? 0.5 + 0.5 * profile.effort(t) : 0
    for (const id of MUSCLES) {
      const base = animation.muscles[id]
      if (base) m[id] = base * effort
      else delete m[id]
    }
    const frame = live.current
    frame.pose = solve.joints
    frame.hints = solve.hints
    frame.muscles = m
    if (onProgress && t !== shown.current) { shown.current = t; onProgress(t) }
  }, PRIORITY.POSE)

  return (
    <>
      <Figure pose={first.joints} live={live} faultJoints={faultJoints} theme={theme} />
      {prop !== 'none' && <ExerciseProp kind={prop} animation={animation} live={live} theme={theme} />}
    </>
  )
}

export function ExercisePlayer(props: ExercisePlayerProps) {
  const { animation, speed = 1, paused = false, showMuscles = true } = props
  const prop = props.prop ?? animation.prop ?? 'none'
  const focus = useMemo(() => exerciseFocus(animation, prop), [animation, prop])
  return (
    <Stage
      viewAngle={props.viewAngle ?? animation.viewAngle}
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
        animation={animation}
        speed={speed}
        showMuscles={showMuscles}
        progress={props.progress}
        prop={prop}
        faultJoints={props.faultJoints}
        onProgress={props.onProgress}
      />
    </Stage>
  )
}
