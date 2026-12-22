/**
 * The stage the figure stands on: canvas, studio lighting, floor with a soft shadow, and a
 * camera you turn by dragging. Built for a phone held upright.
 *
 * - Drawing stops while the stage is off-screen or the page is hidden, and drops to
 *   "only when something changes" while `paused` or in reduced-motion mode.
 * - Pixel ratio is capped at 2.
 * - The camera cannot go below the floor and cannot zoom through the figure.
 */
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import {
  type CSSProperties, type ReactNode, createContext, useContext, useEffect, useMemo, useRef, useState,
} from 'react'
import { Color, type DirectionalLight, type Group, type PerspectiveCamera, ShaderMaterial } from 'three'
import { type FigureTheme, theme as defaultTheme } from './theme'

export interface StageFocus {
  /** Middle of what must stay in view. */
  center: readonly [number, number, number]
  /** Its full size: across (x), tall (y), deep (z), metres. */
  size: readonly [number, number, number]
  /** The footprint is a circle of diameter size[0] (things that turn in place), so it fits the same from every side. */
  round?: boolean
}

export interface StageProps {
  children?: ReactNode
  /** Where the camera starts: degrees around the figure, 0 = front, 90 = its left side. */
  viewAngle?: number
  /** Camera height angle in degrees above the horizon (default 7). */
  elevation?: number
  /** What to keep in frame. Defaults to a standing figure at the origin. */
  focus?: StageFocus
  /** Stop continuous drawing (the animation should stop too); the stage still redraws when dragged. */
  paused?: boolean
  /** Force reduced motion on or off. Default follows the system setting. */
  reducedMotion?: boolean
  /** 'free': drag turns and tilts. 'horizontal': drag turns only, so vertical swipes scroll the page. false: fixed camera. */
  orbit?: 'free' | 'horizontal' | false
  /** Allow pinch / ctrl-wheel zoom between 0.7× and 1.5× (default off). */
  zoom?: boolean
  /** Real shadows from the main light (default on). */
  shadows?: boolean
  theme?: FigureTheme
  className?: string
  style?: CSSProperties
}

export interface StageState {
  /** The viewer asked for less motion: show a still pose instead of playing. */
  reducedMotion: boolean
  /** False while paused, hidden or off-screen. */
  running: boolean
  theme: FigureTheme
}

const StageContext = createContext<StageState>({ reducedMotion: false, running: true, theme: defaultTheme })
export const useStage = (): StageState => useContext(StageContext)

/** True when the system asks for reduced motion. */
export function usePrefersReducedMotion(): boolean {
  const query = '(prefers-reduced-motion: reduce)'
  const [reduced, setReduced] = useState(() => typeof matchMedia === 'function' && matchMedia(query).matches)
  useEffect(() => {
    if (typeof matchMedia !== 'function') return
    const m = matchMedia(query)
    const on = (): void => setReduced(m.matches)
    m.addEventListener('change', on)
    return () => m.removeEventListener('change', on)
  }, [])
  return reduced
}

export const DEFAULT_FOCUS: StageFocus = { center: [0, 0.9, 0], size: [0.8, 1.85, 0.6] }
const FOV = 21
const MIN_ELEVATION = 1
const MAX_ELEVATION = 72

interface Orbit { azimuth: number; elevation: number; zoom: number; dirty: boolean }

function Rig({ orbit, focus, theme, shadows }: { orbit: Orbit; focus: StageFocus; theme: FigureTheme; shadows: boolean }) {
  const camera = useThree((s) => s.camera) as PerspectiveCamera
  const size = useThree((s) => s.size)
  const invalidate = useThree((s) => s.invalidate)
  const lights = useRef<Group>(null)
  const key = useRef<DirectionalLight>(null)
  const smooth = useRef({ center: [...focus.center], distance: 0 })

  useEffect(() => { orbit.dirty = true; invalidate() }, [focus, size, orbit, invalidate, theme])

  useFrame((_, delta) => {
    const aspect = size.width / Math.max(1, size.height)
    const a = (orbit.azimuth * Math.PI) / 180
    const e = (orbit.elevation * Math.PI) / 180
    const half = Math.tan((FOV * Math.PI) / 360)
    // Width of the subject as seen from this side.
    const across = focus.round ? focus.size[0] : focus.size[0] * Math.abs(Math.cos(a)) + focus.size[2] * Math.abs(Math.sin(a))
    const tall = focus.size[1] * Math.cos(e) + Math.max(focus.size[0], focus.size[2]) * Math.sin(e)
    const fit = Math.max(tall / 2 / half, across / 2 / (half * aspect)) * 1.05 + 0.25
    const want = fit * orbit.zoom
    const s = smooth.current
    const k = s.distance === 0 ? 1 : 1 - Math.exp(-delta * 8)
    s.distance += (want - s.distance) * k
    for (let i = 0; i < 3; i++) s.center[i] += (focus.center[i] - s.center[i]) * k
    const moving = Math.abs(want - s.distance) > 1e-3
    const d = s.distance
    camera.position.set(
      s.center[0] + Math.sin(a) * Math.cos(e) * d,
      Math.max(0.05, s.center[1] + Math.sin(e) * d),
      s.center[2] + Math.cos(a) * Math.cos(e) * d,
    )
    camera.lookAt(s.center[0], s.center[1], s.center[2])
    if (camera.fov !== FOV) { camera.fov = FOV; camera.updateProjectionMatrix() }
    // The lights travel with the camera, so the figure is lit the same from every side.
    if (lights.current) {
      lights.current.position.set(s.center[0], 0, s.center[2])
      lights.current.rotation.y = a
    }
    if (orbit.dirty || moving) { orbit.dirty = false; if (moving) invalidate() }
  }, -3)

  const reach = Math.max(focus.size[0], focus.size[2], focus.size[1]) * 0.75 + 0.5
  useEffect(() => {
    // Lights aim at the subject and turn with the camera, so their targets live in the same group.
    const g = lights.current
    if (g) {
      for (const child of [...g.children]) {
        const target = (child as DirectionalLight).target
        if (target && target.parent !== g) { target.position.set(0, 0.9, 0); g.add(target) }
      }
    }
    const l = key.current
    if (!l) return
    const c = l.shadow.camera
    c.left = -reach; c.right = reach; c.top = reach + 0.6; c.bottom = -reach; c.near = 0.5; c.far = 12
    c.updateProjectionMatrix()
    l.shadow.needsUpdate = true
  }, [reach])

  return (
    <group ref={lights}>
      <hemisphereLight args={[theme.light.sky, theme.light.ground, theme.light.ambient]} />
      <directionalLight
        ref={key}
        color={theme.light.key}
        intensity={theme.light.keyIntensity}
        position={[-2.2, 4.2, 3.4]}
        castShadow={shadows}
        shadow-mapSize={reach > 1.6 ? [2048, 2048] : [1024, 1024]}
        shadow-bias={-0.0004}
        shadow-normalBias={reach > 1.6 ? 0.045 : 0.03}
        shadow-radius={5}
        shadow-intensity={theme.light.shadowStrength ?? 1}
      />
      <directionalLight color={theme.light.rim} intensity={theme.light.rimIntensity} position={[2.4, 2.6, -3.6]} />
      <directionalLight color={theme.light.rim} intensity={theme.light.rimIntensity * 0.55} position={[-3.2, 1.6, -2.6]} />
      <directionalLight color={theme.light.fill} intensity={theme.light.fillIntensity} position={[3.5, 1.2, 2.5]} />
    </group>
  )
}

function Floor({ theme, focus, shadows }: { theme: FigureTheme; focus: StageFocus; shadows: boolean }) {
  const extent = Math.max(focus.size[0], focus.size[2])
  const radius = Math.max(2.4, extent * 1.25 + 0.9)
  const ring = theme.stage.ring > 0 ? Math.max(theme.stage.ring, extent * 0.5 + 0.14) : 0
  const material = useMemo(() => new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uFloor: { value: new Color(theme.stage.floor) },
      uEdge: { value: new Color(theme.stage.floorEdge) },
      uMark: { value: new Color(theme.stage.mark) },
      uMarkOpacity: { value: theme.stage.markOpacity },
      uRadius: { value: radius },
      uRing: { value: ring },
      uPool: { value: Math.max(0.85, ring * ring * 2.2) },
    },
    vertexShader: `varying vec2 vAt; void main() { vAt = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
uniform vec3 uFloor; uniform vec3 uEdge; uniform vec3 uMark; uniform float uMarkOpacity;
uniform float uRadius; uniform float uRing; uniform float uPool;
varying vec2 vAt;
void main() {
  float rr = length(vAt);
  // a pool of light under the figure that falls away into the page
  float pool = exp(-rr * rr / uPool);
  float fade = smoothstep(uRadius, uRadius * 0.15, rr);
  vec3 c = mix(uEdge, uFloor, pool * 0.9);
  // the turntable: a fine ring with a tick every 5 degrees, a longer one every 45, and a faint outer ring
  float aw = fwidth(rr) * 1.15;
  float line = 1.0 - smoothstep(0.0, aw, abs(rr - uRing));
  float ang = atan(vAt.y, vAt.x);
  float seg = 6.2831853 / 72.0;
  float am = abs(mod(ang + seg * 0.5, seg) - seg * 0.5) * rr;
  float seg2 = 6.2831853 / 8.0;
  float am2 = abs(mod(ang + seg2 * 0.5, seg2) - seg2 * 0.5) * rr;
  float tick = (1.0 - smoothstep(0.0, aw, am)) * step(uRing, rr) * step(rr, uRing + 0.03);
  float tick2 = (1.0 - smoothstep(0.0, aw * 1.3, am2)) * step(uRing, rr) * step(rr, uRing + 0.075);
  float outer = (1.0 - smoothstep(0.0, aw, abs(rr - uRing * 1.62))) * 0.4;
  float mark = clamp(line * 0.9 + tick * 0.7 + tick2 + outer, 0.0, 1.0) * step(0.001, uRing);
  c = mix(c, uMark, mark * uMarkOpacity);
  gl_FragColor = vec4(c, fade);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
  }), [theme, radius, ring])
  useEffect(() => () => material.dispose(), [material])
  return (
    <group position={[focus.center[0], 0, focus.center[2]]} rotation={[-Math.PI / 2, 0, 0]}>
      <mesh material={material} renderOrder={-4}>
        <circleGeometry args={[radius, 64]} />
      </mesh>
      {shadows && (
        <mesh position={[0, 0, 0.0015]} receiveShadow renderOrder={-2}>
          <circleGeometry args={[radius, 48]} />
          <shadowMaterial color={theme.stage.shadow} opacity={theme.stage.shadowOpacity} transparent depthWrite={false} />
        </mesh>
      )}
    </group>
  )
}

export function Stage(props: StageProps) {
  const { viewAngle = 25, elevation = 7, focus = DEFAULT_FOCUS, paused = false, orbit: orbitMode = 'free', zoom = false, shadows = true } = props
  const t = props.theme ?? defaultTheme
  const systemReduced = usePrefersReducedMotion()
  const reducedMotion = props.reducedMotion ?? systemReduced
  const host = useRef<HTMLDivElement>(null)
  const [onScreen, setOnScreen] = useState(true)
  const [pageVisible, setPageVisible] = useState(() => typeof document === 'undefined' || !document.hidden)
  const orbit = useRef<Orbit>({ azimuth: viewAngle, elevation, zoom: 1, dirty: true }).current
  const invalidateRef = useRef<(() => void) | null>(null)

  useEffect(() => {
    orbit.azimuth = viewAngle
    orbit.elevation = Math.min(MAX_ELEVATION, Math.max(MIN_ELEVATION, elevation))
    orbit.dirty = true
    invalidateRef.current?.()
  }, [viewAngle, elevation, orbit])

  useEffect(() => {
    const el = host.current
    if (!el || typeof IntersectionObserver !== 'function') return
    const io = new IntersectionObserver(([entry]) => setOnScreen(entry.isIntersecting), { rootMargin: '80px' })
    io.observe(el)
    const vis = (): void => setPageVisible(!document.hidden)
    document.addEventListener('visibilitychange', vis)
    return () => { io.disconnect(); document.removeEventListener('visibilitychange', vis) }
  }, [])

  // Drag to turn; two fingers (or ctrl + wheel) to zoom when allowed.
  useEffect(() => {
    const el = host.current
    if (!el || !orbitMode) return
    const pointers = new Map<number, { x: number; y: number }>()
    let pinch = 0
    const changed = (): void => { orbit.dirty = true; invalidateRef.current?.() }
    const down = (e: PointerEvent): void => {
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY })
      el.setPointerCapture?.(e.pointerId)
      pinch = 0
    }
    const move = (e: PointerEvent): void => {
      const last = pointers.get(e.pointerId)
      if (!last) return
      const dx = e.clientX - last.x
      const dy = e.clientY - last.y
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY })
      if (pointers.size === 1) {
        orbit.azimuth -= dx * 0.45
        if (orbitMode === 'free') orbit.elevation = Math.min(MAX_ELEVATION, Math.max(MIN_ELEVATION, orbit.elevation + dy * 0.3))
        changed()
      } else if (pointers.size === 2 && zoom) {
        const [a, b] = [...pointers.values()]
        const gap = Math.hypot(a.x - b.x, a.y - b.y)
        if (pinch > 0) orbit.zoom = Math.min(1.5, Math.max(0.7, (orbit.zoom * pinch) / Math.max(gap, 1)))
        pinch = gap
        changed()
      }
    }
    const up = (e: PointerEvent): void => { pointers.delete(e.pointerId); pinch = 0 }
    const wheel = (e: WheelEvent): void => {
      if (!zoom || !e.ctrlKey) return
      e.preventDefault()
      orbit.zoom = Math.min(1.5, Math.max(0.7, orbit.zoom * Math.exp(e.deltaY * 0.002)))
      changed()
    }
    el.addEventListener('pointerdown', down)
    el.addEventListener('pointermove', move)
    el.addEventListener('pointerup', up)
    el.addEventListener('pointercancel', up)
    el.addEventListener('wheel', wheel, { passive: false })
    return () => {
      el.removeEventListener('pointerdown', down)
      el.removeEventListener('pointermove', move)
      el.removeEventListener('pointerup', up)
      el.removeEventListener('pointercancel', up)
      el.removeEventListener('wheel', wheel)
    }
  }, [orbit, orbitMode, zoom])

  const visible = onScreen && pageVisible
  const running = visible && !paused && !reducedMotion
  const state = useMemo<StageState>(() => ({ reducedMotion, running, theme: t }), [reducedMotion, running, t])

  return (
    <div
      ref={host}
      className={props.className}
      style={{
        position: 'relative',
        width: '100%',
        height: '100%',
        touchAction: orbitMode === 'free' ? 'none' : orbitMode === 'horizontal' ? 'pan-y' : 'auto',
        cursor: orbitMode ? 'grab' : 'default',
        userSelect: 'none',
        WebkitUserSelect: 'none',
        ...props.style,
      }}
    >
      <Canvas
        frameloop={!visible ? 'never' : running ? 'always' : 'demand'}
        dpr={[1, 2]}
        shadows={shadows}
        camera={{ fov: FOV, near: 0.1, far: 60, position: [0, 1.2, 6] }}
        gl={{ antialias: true, alpha: t.stage.background === null, powerPreference: 'high-performance' }}
        onCreated={({ invalidate }) => { invalidateRef.current = () => invalidate() }}
        style={{ position: 'absolute', inset: 0 }}
      >
        {t.stage.background !== null && <color attach="background" args={[t.stage.background]} />}
        <StageContext.Provider value={state}>
          <Rig orbit={orbit} focus={focus} theme={t} shadows={shadows} />
          {!t.stage.plain && <Floor theme={t} focus={focus} shadows={shadows} />}
          {props.children}
        </StageContext.Provider>
      </Canvas>
    </div>
  )
}
