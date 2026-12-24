/**
 * The coach you talk with: it leans in and turns its head when you speak, looks down for a
 * moment to think, and talks with its hands, as loud as its voice is. The muscles it is talking
 * about warm up on its body.
 */
import { useFrame, useThree } from '@react-three/fiber'
import { type RefObject, useEffect, useMemo, useRef } from 'react'
import type { Group } from 'three'
import { bestSide } from '../../app/catalogue'
import type { LiveState } from '../../contracts/bridge'
import { MUSCLES, type MuscleId } from '../../contracts/body'
import type { RigPose } from '../../contracts/figure'
import { Figure, type FigureFrame, PRIORITY } from '../../three/Figure'
import { solveRig } from '../../three/rig'
import { Stage, useStage } from '../../three/Stage'

export interface Levels { mic: number; voice: number }
type Manner = 'rest' | 'hear' | 'think' | 'speak'
const MANNER: Record<LiveState, Manner> = { loading: 'think', listening: 'rest', hearing: 'hear', thinking: 'think', speaking: 'speak', closed: 'rest' }
const MANNERS: readonly Manner[] = ['rest', 'hear', 'think', 'speak']

/** How the body stands while it does each, before breath and gestures. */
const LOOK: Record<Manner, { lean: number; nod: number; turn: number; sway: number; arm: number; elbow: number; open: number }> = {
  rest: { lean: 0, nod: -2, turn: 0, sway: 0, arm: 3, elbow: 14, open: 0 },
  hear: { lean: 7, nod: 3, turn: 9, sway: 2, arm: 4, elbow: 18, open: 0 },
  think: { lean: 2, nod: 13, turn: -13, sway: -1.5, arm: 4, elbow: 20, open: 0 },
  speak: { lean: 3, nod: -1, turn: 0, sway: 0, arm: 12, elbow: 66, open: 1 },
}

function poseAt(t: number, w: Record<Manner, number>, voice: number, beat: number): RigPose {
  const mix = (k: keyof (typeof LOOK)['rest']): number => MANNERS.reduce((a, m) => a + LOOK[m][k] * w[m], 0)
  const breath = Math.sin(t * 1.5)
  const open = mix('open')
  // Two slow waves that never line up: one hand leads, then the other.
  const left = Math.sin(beat * 1.15) * 0.5 + 0.5
  const right = Math.sin(beat * 0.83 + 2.1) * 0.5 + 0.5
  const push = open * voice
  const arm = mix('arm'); const elbow = mix('elbow')
  return {
    pelvis: { yaw: Math.sin(t * 0.31) * 2 },
    spine: { pitch: mix('lean') + breath * 0.7 + push * 2.5, yaw: Math.sin(beat * 0.6) * 5 * open, roll: mix('sway') },
    head: { pitch: mix('nod') + breath * 0.5 + push * 7 * Math.sin(beat * 2.1), yaw: mix('turn') + Math.sin(t * 0.43) * 3 + Math.sin(beat * 0.7) * 6 * open },
    leftShoulder: { flex: arm + push * 22 * left, abduct: 9 + push * 7 * left, rotate: open * (-16 + push * 26 * left) },
    rightShoulder: { flex: arm + push * 22 * right, abduct: 9 + push * 7 * right, rotate: open * (-16 + push * 26 * right) },
    leftElbow: elbow + push * 22 * (left - 0.4) * 2,
    rightElbow: elbow + push * 22 * (right - 0.4) * 2,
    leftHip: { abduct: 3, rotate: 6 }, rightHip: { abduct: 3, rotate: 6 },
  }
}

function Body({ state, levels, heat }: { state: LiveState; levels: RefObject<Levels>; heat: Partial<Record<MuscleId, number>> }) {
  const { reducedMotion, theme } = useStage()
  const invalidate = useThree((s) => s.invalidate)
  const first = useMemo(() => solveRig(poseAt(0, { rest: 1, hear: 0, think: 0, speak: 0 }, 0, 0)), [])
  const frame = useRef<FigureFrame>({ pose: first.joints, hints: first.hints, muscles: {} })
  const w = useRef<Record<Manner, number>>({ rest: 1, hear: 0, think: 0, speak: 0 })
  const voice = useRef(0)
  const beat = useRef(0)
  const group = useRef<Group>(null)
  // It turns round to show what is on its back.
  const away = useRef(0)
  const back = bestSide(heat) === 'back'
  useEffect(() => { invalidate() }, [state, heat, invalidate])
  useFrame((s, raw) => {
    const dt = Math.min(raw, 0.05)
    const now = MANNER[state]
    const go = reducedMotion ? 1 : 1 - Math.exp(-dt * 4.5)
    let sum = 0
    for (const m of MANNERS) { w.current[m] += ((m === now ? 1 : 0) - w.current[m]) * go; sum += w.current[m] }
    for (const m of MANNERS) w.current[m] /= sum
    const loud = now === 'speak' ? Math.min(1, (levels.current?.voice ?? 0) * 7) : 0
    // Hands follow a voice's swell, not every syllable.
    voice.current += (loud - voice.current) * (1 - Math.exp(-dt * (loud > voice.current ? 9 : 2.6)))
    beat.current += dt * (1.1 + voice.current * 2.4)
    const r = solveRig(reducedMotion ? poseAt(0, w.current, 0, 0) : poseAt(s.clock.elapsedTime, w.current, voice.current, beat.current))
    frame.current.pose = r.joints
    frame.current.hints = r.hints
    away.current += ((back ? 152 : 0) - away.current) * (reducedMotion ? 1 : 1 - Math.exp(-dt * 2.6))
    if (group.current) group.current.rotation.y = (away.current * Math.PI) / 180
    const v = frame.current.muscles as Partial<Record<MuscleId, number>>
    for (const id of MUSCLES) {
      const cur = v[id] ?? 0
      const next = cur + ((heat[id] ?? 0) - cur) * (reducedMotion ? 1 : 1 - Math.exp(-dt * 3))
      if (next > 0.004) v[id] = next; else delete v[id]
    }
  }, PRIORITY.POSE)
  return <group ref={group}><Figure pose={first.joints} hints={first.hints} live={frame} theme={theme} /></group>
}

const FOCUS = { center: [0, 1.21, 0], size: [0.98, 1.06, 0.5] } as const

export function LiveFigure({ state, levels, heat, reduced, label }: { state: LiveState; levels: RefObject<Levels>; heat: Partial<Record<MuscleId, number>>; reduced: boolean; label: string }) {
  return (
    <div className="stage-box live-stage" role="img" aria-label={label}>
      <Stage viewAngle={12} elevation={3} focus={FOCUS} orbit="horizontal" paused={reduced} reducedMotion={reduced}>
        <Body state={state} levels={levels} heat={heat} />
      </Stage>
    </div>
  )
}
