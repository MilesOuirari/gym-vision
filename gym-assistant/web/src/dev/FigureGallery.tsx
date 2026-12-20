/**
 * Developer gallery for the 3D figure. Not part of the product UI.
 *
 *   #/dev/figure                       every exercise animation, playing
 *   #/dev/figure/<id>                  one exercise: play/pause, speed, muscles, scrub, view
 *   #/dev/figure/<id>?replay=1         the same movement as a camera replay (synthetic frames) with the ideal ghost
 *   #/dev/figure/muscles               the muscle map: light any muscle on a standing figure
 *
 * Query parameters for still pictures (see data/exercises/AUTHORING.md):
 *   t=0.42 or t=start|mid|peak (moment of the rep)  view=90 (camera angle)  el=7 (camera height angle)
 *   muscles=0  fault=left_knee,right_knee  bare=1 (no controls, figure fills the window)
 *   prop=kettlebell (draw other equipment)  replay=1  layout=side|overlay  drop=0.2 (share of joints the fake camera loses)
 */
import { type CSSProperties, type ReactNode, useEffect, useMemo, useRef, useState } from 'react'
import { JOINTS, type JointName, MUSCLES, type MuscleId } from '../contracts/body'
import type { ExerciseAnimation, PropKind } from '../contracts/figure'
import { EXERCISE_ANIMATIONS } from '../data/exercises'
import { ExercisePlayer } from '../three/ExercisePlayer'
import { Figure } from '../three/Figure'
import { Replay } from '../three/Replay'
import { fakeCameraFrames, framesToTrack } from '../three/replay'
import { poseToJoints, repProfile, samplePose } from '../three/rig'
import { Stage } from '../three/Stage'

// The look follows the app's design tokens (graphite stage, bone text); system fonts only, nothing is fetched.
const C = { stage0: '#0c0f10', stage1: '#15191b', stage2: '#1d2225', stage3: '#2a3034', line: '#353c41', text1: '#f3efe7', text2: '#b9b5ac', text3: '#8f8d87', ideal: '#a9c4dd' }
const FONT = '"Roboto", "Segoe UI", system-ui, sans-serif'

const animations = EXERCISE_ANIMATIONS as Record<string, ExerciseAnimation>
const title = (id: string): string => id.replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase())

interface Route { id: string | null; query: URLSearchParams }
function readRoute(): Route {
  const hash = window.location.hash.replace(/^#/, '')
  const [path, search = ''] = hash.split('?')
  const parts = path.split('/').filter(Boolean)
  const id = parts[0] === 'dev' && parts[1] === 'figure' ? parts[2] ?? null : null
  return { id, query: new URLSearchParams(search) }
}
function useRoute(): Route {
  const [route, setRoute] = useState(readRoute)
  useEffect(() => {
    const on = (): void => setRoute(readRoute())
    window.addEventListener('hashchange', on)
    return () => window.removeEventListener('hashchange', on)
  }, [])
  return route
}
const num = (q: URLSearchParams, key: string): number | undefined => {
  const v = q.get(key)
  if (v === null || v === '') return undefined
  const n = Number(v)
  return Number.isFinite(n) ? n : undefined
}

const page: CSSProperties = { minHeight: '100vh', background: C.stage1, color: C.text1, fontFamily: FONT, WebkitFontSmoothing: 'antialiased' }
const pill = (on: boolean): CSSProperties => ({
  minHeight: 44, padding: '0 16px', borderRadius: 22, border: `1px solid ${on ? C.text1 : C.line}`, background: on ? C.text1 : 'transparent',
  color: on ? C.stage1 : C.text1, font: `500 14px ${FONT}`, cursor: 'pointer', whiteSpace: 'nowrap',
})

function Pill({ on = false, onClick, children, label }: { on?: boolean; onClick: () => void; children: ReactNode; label?: string }) {
  return <button type="button" aria-pressed={on} aria-label={label} onClick={onClick} style={pill(on)}>{children}</button>
}

/** Mounts its children only while on screen, so a long grid never holds more WebGL canvases than are visible. */
function WhenVisible({ children, style }: { children: ReactNode; style?: CSSProperties }) {
  const ref = useRef<HTMLDivElement>(null)
  const [visible, setVisible] = useState(false)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { rootMargin: '120px' })
    io.observe(el)
    return () => io.disconnect()
  }, [])
  return <div ref={ref} style={style}>{visible ? children : null}</div>
}

function Grid() {
  return (
    <div style={page}>
      <header style={{ padding: '20px 16px 8px' }}>
        <div style={{ font: `500 12px ${FONT}`, color: C.text3, letterSpacing: 0.4 }}>Developer gallery</div>
        <h1 style={{ font: `600 26px ${FONT}`, margin: '4px 0 0' }}>Figure and exercises</h1>
        <p style={{ font: `400 14px/1.45 ${FONT}`, color: C.text2, margin: '8px 0 0' }}>
          {Object.keys(animations).length} animations. Tap one to scrub it, turn it and see it as a camera replay.{' '}
          <a href="#/dev/figure/muscles" style={{ color: C.ideal }}>Muscle map</a>
        </p>
      </header>
      <main style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(160px, 1fr))', gap: 1, background: C.line, borderTop: `1px solid ${C.line}` }}>
        {Object.values(animations).map((a) => (
          <a key={a.id} href={`#/dev/figure/${a.id}`} style={{ display: 'block', background: C.stage1, color: C.text1, textDecoration: 'none' }}>
            <WhenVisible style={{ height: 250 }}>
              <ExercisePlayer animation={a} orbit={false} />
            </WhenVisible>
            <div style={{ padding: '0 12px 12px', font: `500 14px ${FONT}` }}>{title(a.id)}</div>
          </a>
        ))}
      </main>
    </div>
  )
}

const SPEEDS = [0.5, 1, 1.5] as const

/** Time warp for the stand-in rep: going only 85 % of the way to the turning point, then back the way it came. */
function shallow(t: number, peak: number): number {
  const turn = 0.56
  const reach = peak * 0.85
  return t < turn ? (t / turn) * reach : reach * (1 - (t - turn) / (1 - turn))
}

function Detail({ animation, query }: { animation: ExerciseAnimation; query: URLSearchParams }) {
  const profile = useMemo(() => repProfile(animation), [animation])
  const named = { start: 0, mid: profile.peakT / 2, peak: profile.peakT }[query.get('t') ?? '']
  const fixedT = named ?? num(query, 't')
  const bare = query.get('bare') === '1'
  const faults = useMemo(
    () => (query.get('fault') ?? '').split(',').filter((j): j is JointName => (JOINTS as readonly string[]).includes(j)),
    [query],
  )
  const [playing, setPlaying] = useState(fixedT === undefined)
  const [speed, setSpeed] = useState<number>(1)
  const [muscles, setMuscles] = useState(query.get('muscles') !== '0')
  const [mode, setMode] = useState<'ideal' | 'replay'>(query.get('replay') === '1' ? 'replay' : 'ideal')
  const [layout, setLayout] = useState<'overlay' | 'side'>(query.get('layout') === 'overlay' ? 'overlay' : 'side')
  const [scrub, setScrub] = useState(fixedT ?? 0)
  const shown = useRef<HTMLInputElement>(null)
  const view = num(query, 'view')
  const elevation = num(query, 'el')
  const drop = num(query, 'drop') ?? 0.12

  // A stand-in for a recorded rep: the same movement a little shallower and slower into the turn,
  // seen by a fake camera at the exercise's own viewing angle, with jitter and lost joints.
  const frames = useMemo(() => fakeCameraFrames(
    (t) => samplePose(animation, shallow(t, profile.peakT)),
    { frames: 45, durationMs: animation.durationMs * 1.15, viewAngle: animation.viewAngle, noise: 0.006, drop },
  ), [animation, drop])
  const track = useMemo(() => framesToTrack(frames), [frames])

  const progress = playing ? undefined : scrub
  const onProgress = (t: number): void => { if (shown.current) shown.current.value = String(t) }
  const common = { speed, paused: false, faultJoints: faults.length ? faults : undefined, elevation, onProgress, progress, zoom: true } as const
  const stage = mode === 'replay'
    ? <Replay frames={frames} ideal={animation} layout={layout} viewAngle={view} {...common} />
    : <ExercisePlayer animation={animation} showMuscles={muscles} viewAngle={view} prop={(query.get('prop') as PropKind | null) ?? undefined} {...common} />

  if (bare) return <div style={{ ...page, height: '100vh' }}>{stage}</div>
  return (
    <div style={{ ...page, display: 'flex', flexDirection: 'column', height: '100vh' }}>
      <header style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '12px 16px' }}>
        <a href="#/dev/figure" aria-label="Back to all exercises" style={{ ...pill(false), display: 'inline-flex', alignItems: 'center', textDecoration: 'none' }}>Back</a>
        <div style={{ minWidth: 0 }}>
          <h1 style={{ font: `600 20px ${FONT}`, margin: 0 }}>{title(animation.id)}</h1>
          <div style={{ font: `400 12px ${FONT}`, color: C.text3 }}>
            {mode === 'replay'
              ? `Camera replay, depth estimated. Camera saw ${Math.round(track.coverage * 100)}% of joints`
              : `${animation.keyframes.length} keyframes, ${(animation.durationMs / 1000).toFixed(1)} s, hardest at ${Math.round(profile.peakT * 100)}%`}
          </div>
        </div>
      </header>
      <div style={{ flex: 1, minHeight: 0, position: 'relative' }}>
        {stage}
        {mode === 'replay' && (
          <div style={{ position: 'absolute', left: 16, bottom: 10, display: 'flex', gap: 16, font: `400 12px ${FONT}`, color: C.text2, pointerEvents: 'none' }}>
            <span><span style={{ display: 'inline-block', width: 14, height: 2, background: C.text1, verticalAlign: 'middle', marginRight: 6 }} />You</span>
            <span><span style={{ display: 'inline-block', width: 14, height: 2, background: C.ideal, verticalAlign: 'middle', marginRight: 6 }} />Ideal</span>
          </div>
        )}
      </div>
      <footer style={{ padding: '10px 16px 18px', background: C.stage2, borderTop: `1px solid ${C.line}`, display: 'grid', gap: 10 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <Pill on={playing} onClick={() => setPlaying((p) => { if (p && shown.current) setScrub(Number(shown.current.value)); return !p })}>{playing ? 'Pause' : 'Play'}</Pill>
          <input
            ref={shown}
            type="range" min={0} max={1} step={0.001} defaultValue={scrub}
            aria-label="Moment of the rep"
            onInput={(e) => { setPlaying(false); setScrub(Number(e.currentTarget.value)) }}
            style={{ flex: 1, height: 44, accentColor: C.text1 }}
          />
        </div>
        <div style={{ display: 'flex', gap: 8, overflowX: 'auto' }}>
          {SPEEDS.map((s) => <Pill key={s} on={speed === s} onClick={() => setSpeed(s)} label={`Speed ${s}`}>{s}×</Pill>)}
          {mode === 'ideal' && <Pill on={muscles} onClick={() => setMuscles((m) => !m)}>Muscles</Pill>}
          <Pill on={mode === 'replay'} onClick={() => setMode((m) => (m === 'replay' ? 'ideal' : 'replay'))}>Replay demo</Pill>
          {mode === 'replay' && <Pill on={layout === 'overlay'} onClick={() => setLayout((l) => (l === 'side' ? 'overlay' : 'side'))}>Overlaid</Pill>}
        </div>
      </footer>
    </div>
  )
}

const STANDING = poseToJoints({ leftShoulder: { abduct: 12 }, rightShoulder: { abduct: 12 }, leftHip: { abduct: 4 }, rightHip: { abduct: 4 }, leftElbow: 8, rightElbow: 8 })

function MuscleMap({ query }: { query: URLSearchParams }) {
  const preset = query.get('m')
  const [on, setOn] = useState<ReadonlySet<MuscleId>>(() => new Set(
    preset === 'all' ? MUSCLES : (preset ?? 'quads').split(',').filter((m): m is MuscleId => (MUSCLES as readonly string[]).includes(m)),
  ))
  const level = num(query, 'level')
  const muscles = useMemo(() => {
    const m: Partial<Record<MuscleId, number>> = {}
    // without a level, spread the lit muscles over the whole ramp so every step of it can be seen
    let i = 0
    for (const id of MUSCLES) if (on.has(id)) { m[id] = level ?? (on.size > 1 ? 0.2 + 0.8 * (i / (on.size - 1)) : 1); i++ }
    return m
  }, [on, level])
  const variant = query.get('ghost') === '1' ? 'ghost' : 'solid'
  const stage = (
    <Stage viewAngle={num(query, 'view') ?? 25} elevation={num(query, 'el')} paused zoom>
      <Figure pose={STANDING} muscles={muscles} variant={variant} />
    </Stage>
  )
  if (query.get('bare') === '1') return <div style={{ ...page, height: '100vh' }}>{stage}</div>
  return (
    <div style={{ ...page, display: 'flex', flexDirection: 'column', height: '100vh' }}>
      <header style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '12px 16px' }}>
        <a href="#/dev/figure" style={{ ...pill(false), display: 'inline-flex', alignItems: 'center', textDecoration: 'none' }}>Back</a>
        <h1 style={{ font: `600 20px ${FONT}`, margin: 0 }}>Muscle map</h1>
      </header>
      <div style={{ flex: 1, minHeight: 0 }}>{stage}</div>
      <footer style={{ padding: '10px 16px 18px', background: C.stage2, borderTop: `1px solid ${C.line}`, display: 'flex', gap: 8, flexWrap: 'wrap', maxHeight: '34vh', overflowY: 'auto' }}>
        <Pill on={on.size === MUSCLES.length} onClick={() => setOn(on.size === MUSCLES.length ? new Set() : new Set(MUSCLES))}>All</Pill>
        {MUSCLES.map((id) => (
          <Pill key={id} on={on.has(id)} onClick={() => setOn((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n })}>{title(id)}</Pill>
        ))}
      </footer>
    </div>
  )
}

export function FigureGallery() {
  const route = useRoute()
  if (route.id === 'muscles') return <MuscleMap query={route.query} />
  const animation = route.id ? animations[route.id] : undefined
  if (animation) return <Detail key={animation.id + route.query.toString()} animation={animation} query={route.query} />
  return <Grid />
}

export default FigureGallery
