/**
 * Plays a machine demonstration: figure and machine moving together, the working muscles
 * lit, and a fine line along the path the hands or feet should follow.
 */
import { useFrame, useThree } from '@react-three/fiber'
import { type CSSProperties, useEffect, useMemo, useRef } from 'react'
import { CatmullRomCurve3, type Group, PMREMGenerator, type Texture, TubeGeometry, Vector3, type WebGLRenderer } from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { type JointName, MUSCLES, type MuscleId } from '../contracts/body'
import { Figure, type FigureFrame, PRIORITY } from '../three/Figure'
import { Stage, type StageFocus, type StageProps, useStage } from '../three/Stage'
import { type FigureTheme, theme } from '../three/theme'
import { distance, type V3 } from '../three/vec'
import { bothArms, bothLegs, type MachineDemo } from './demo'
import { DriveContext, type DriveState, StudioContext } from './kit'

export interface MachinePlayerProps {
  demo: MachineDemo
  speed?: number
  paused?: boolean
  /** Show exactly this moment, 0..1. */
  progress?: number
  /** Asked every frame for the moment to show, 0..1: for a workout that leads the figure. */
  clock?: () => number
  viewAngle?: number
  elevation?: number
  orbit?: StageProps['orbit']
  zoom?: boolean
  reducedMotion?: boolean
  /** Draw the path of the hands or feet (default true). */
  showPath?: boolean
  onPhase?: (phase: 0 | 1) => void
  /** Called every drawn frame with the moment of the rep, 0..1. */
  onTick?: (t: number) => void
  /** Continue from this moment instead of the start (after scrubbing). */
  from?: number
  /** Just machine and body on a transparent background, for the library pictures and for standing in front of large type. */
  picture?: boolean
  /** With `picture`: a soft shadow on the ground, so that it stands and does not float. */
  grounded?: boolean
  /** Developer hook: the machine's parts and the drive, for the clipping check. */
  onReady?: (machine: Group) => void
  className?: string
  style?: CSSProperties
}

export function demoFocus(d: MachineDemo): StageFocus {
  const [lo, hi] = d.frame ?? d.bounds
  return {
    center: [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, (lo[2] + hi[2]) / 2],
    size: [hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]],
  }
}

/** Where the hands and feet that do the work travel: [path of the left, path of the right]. */
function workPaths(d: MachineDemo): V3[][] {
  const N = d.cycle ? 48 : 24
  const tracks = new Map<string, V3[]>()
  for (let i = 0; i <= N; i++) {
    const t = i / N
    const p = d.pose(d.cycle ? t : t, d.cycle ? t : t * 0.4)
    const arms = bothArms(p.arms)
    const legs = bothLegs(p.legs)
    const put = (name: string, at: V3 | null): void => { if (at) tracks.set(name, [...(tracks.get(name) ?? []), at]) }
    for (const s of ['left', 'right'] as const) {
      const a = arms[s]
      const l = legs[s]
      put(`${s}_hand`, 'hand' in a ? a.hand : null)
      put(`${s}_foot`, 'foot' in l ? l.foot : null)
    }
  }
  const long = (p: V3[]): number => p.slice(1).reduce((sum, q, i) => sum + distance(p[i], q), 0)
  const full = [...tracks.values()].filter((p) => p.length === N + 1 && long(p) > 0.12)
  const most = Math.max(0, ...full.map(long))
  return full.filter((p) => long(p) > most * 0.6)
}

function Path({ points, color }: { points: V3[]; color: string }) {
  const geometry = useMemo(() => new TubeGeometry(new CatmullRomCurve3(points.map((p) => new Vector3(...p))), points.length * 3, 0.0045, 6, false), [points])
  useEffect(() => () => geometry.dispose(), [geometry])
  return (
    <mesh geometry={geometry} renderOrder={9} userData={{ solid: 'ignore' }}>
      <meshBasicMaterial color={color} transparent opacity={0.55} depthWrite={false} toneMapped={false} />
    </mesh>
  )
}

/** Among all that metal the body has to stay the brightest thing on the stage. */
const machineTheme: FigureTheme = {
  ...theme,
  body: { ...theme.body, skin: '#949a9f', shorts: '#23282c' },
  light: { ...theme.light, keyIntensity: 2.5, ambient: 0.6, fillIntensity: 0.6, shadowStrength: 0.5 },
}

const pictureTheme: FigureTheme = { ...machineTheme, stage: { ...machineTheme.stage, background: null, plain: true, reflection: 0 } }

const studios = new WeakMap<WebGLRenderer, Texture>()
function studioOf(gl: WebGLRenderer): Texture {
  let t = studios.get(gl)
  if (!t) {
    const pmrem = new PMREMGenerator(gl)
    t = pmrem.fromScene(new RoomEnvironment(), 0.04).texture
    pmrem.dispose()
    studios.set(gl, t)
  }
  return t
}

function Scene({ demo, speed, progress, clock, from, showPath, onPhase, onTick, onReady }: Required<Pick<MachinePlayerProps, 'demo' | 'speed' | 'showPath'>> & Pick<MachinePlayerProps, 'progress' | 'clock' | 'from' | 'onPhase' | 'onTick' | 'onReady'>) {
  const { reducedMotion, running, theme } = useStage()
  const invalidate = useThree((s) => s.invalidate)
  const gl = useThree((s) => s.gl)
  const studio = useMemo(() => studioOf(gl), [gl])
  const first = useMemo(() => demo.solve(0), [demo])
  const live = useRef<FigureFrame>({ pose: first.joints, hints: first.hints })
  const drive = useRef<DriveState>({ k: 0, t: 0, solve: first })
  const muscles = useRef<Partial<Record<MuscleId, number>>>({})
  const paths = useMemo(() => (showPath ? workPaths(demo) : []), [demo, showPath])
  const machine = useRef<Group>(null)
  const time = useRef(0)
  const phase = useRef(-1)
  const { Machine } = demo

  useEffect(() => { time.current = 0; phase.current = -1 }, [demo])
  useEffect(() => { if (from !== undefined) time.current = from }, [from])
  useEffect(() => { invalidate() }, [invalidate, demo, progress, reducedMotion])
  useEffect(() => { if (machine.current) onReady?.(machine.current) }, [demo, onReady])

  useFrame((_, delta) => {
    if (running && progress === undefined && !clock) time.current = (time.current + (Math.min(delta, 0.1) * 1000 * speed) / demo.animation.durationMs) % 1
    const t = progress ?? clock?.() ?? (reducedMotion ? demo.peakT : time.current)
    const s = demo.solve(t)
    drive.current.t = t
    drive.current.k = demo.drive(t)
    drive.current.solve = s
    const m = muscles.current
    const effort = demo.cycle ? 0.92 + 0.08 * Math.sin(t * Math.PI * 4) : 0.5 + 0.5 * drive.current.k
    for (const id of MUSCLES) {
      const base = demo.muscles[id]
      if (base) m[id] = base * effort
      else delete m[id]
    }
    const f = live.current
    f.pose = s.joints
    f.hints = s.hints
    f.muscles = m
    f.sides = demo.works === 'left' ? [1, 0.12] : demo.works === 'right' ? [0.12, 1] : undefined
    const now = demo.cycle || t < demo.peakT ? 0 : 1
    onTick?.(t)
    if (now !== phase.current) { phase.current = now; onPhase?.(now) }
  }, PRIORITY.POSE)

  return (
    <DriveContext.Provider value={drive}>
      <Figure pose={first.joints as Record<JointName, V3>} live={live} theme={theme} />
      <StudioContext.Provider value={studio}><group ref={machine}><Machine /></group></StudioContext.Provider>
      {paths.map((p, i) => <Path key={i} points={p} color={theme.ghost.color} />)}
    </DriveContext.Provider>
  )
}

export function MachinePlayer(props: MachinePlayerProps) {
  const { demo } = props
  const focus = useMemo(() => demoFocus(demo), [demo])
  return (
    <Stage
      theme={props.picture ? pictureTheme : machineTheme}
      viewAngle={props.viewAngle ?? demo.view}
      elevation={props.elevation ?? demo.elevation ?? 9}
      focus={focus}
      paused={props.paused || props.progress !== undefined}
      orbit={props.orbit}
      zoom={props.zoom}
      reducedMotion={props.reducedMotion}
      className={props.className}
      style={props.style}
    >
      {props.picture && props.grounded && (
        <mesh rotation-x={-Math.PI / 2} position-y={-0.002} receiveShadow renderOrder={-1} userData={{ solid: 'ignore' }}>
          <planeGeometry args={[9, 9]} />
          <shadowMaterial color="#050708" opacity={0.6} />
        </mesh>
      )}
      <Scene key={demo.id} demo={demo} speed={props.speed ?? 1} progress={props.progress} clock={props.clock} from={props.from} showPath={props.showPath ?? (!props.picture && demo.path !== false)} onPhase={props.onPhase} onTick={props.onTick} onReady={props.onReady} />
    </Stage>
  )
}

