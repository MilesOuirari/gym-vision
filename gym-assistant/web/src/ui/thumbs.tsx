/**
 * Small heat-map pictures of the figure for list rows. A list must not hold a WebGL canvas per
 * row, so one hidden canvas bakes each picture once (a few milliseconds each), hands back an
 * image, and goes away when the queue is empty. Pictures are cached in memory and on the phone.
 */
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import type { Group, PerspectiveCamera } from 'three'
import type { MuscleId } from '../contracts/body'
import type { RigPose } from '../contracts/figure'
import { readJson, writeJson } from '../app/store'
import { Figure, type FigureFrame } from '../three/Figure'
import { solveRig } from '../three/rig'
import { theme as baseTheme } from '../three/theme'

export type Heat = Partial<Record<MuscleId, number>>
interface Job { key: string; heat: Heat; side: 'front' | 'back' }

const STORE_KEY = 'gym.thumbs.v3'
const W = 116
const H = 132
const cache = new Map<string, string>(Object.entries(readJson<Record<string, string>>(STORE_KEY, {})))
const queue: Job[] = []
const listeners = new Set<() => void>()
let version = 0
const emit = (): void => { version++; listeners.forEach((l) => l()) }
let saveTimer = 0
const save = (): void => {
  window.clearTimeout(saveTimer)
  saveTimer = window.setTimeout(() => {
    // keep the store bounded: the newest 160 pictures
    const entries = [...cache.entries()].slice(-160)
    writeJson(STORE_KEY, Object.fromEntries(entries))
  }, 600)
}

export const thumbKey = (heat: Heat, side: 'front' | 'back'): string =>
  `${side}|${(Object.entries(heat) as [string, number][]).filter(([, v]) => v > 0).sort().map(([m, v]) => `${m}${Math.round(v * 10)}`).join(',')}`

function request(job: Job): void {
  if (cache.has(job.key) || queue.some((j) => j.key === job.key)) return
  queue.push(job)
  emit()
}

/** The baked picture for this heat map, or undefined while it is being made. */
export function useThumb(heat: Heat, side: 'front' | 'back', enabled = true): string | undefined {
  const key = useMemo(() => thumbKey(heat, side), [heat, side])
  useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l) }, () => version)
  useEffect(() => { if (enabled) request({ key, heat, side }) }, [key, heat, side, enabled])
  return cache.get(key)
}

const STAND: RigPose = {
  leftShoulder: { abduct: 9, flex: 3 }, rightShoulder: { abduct: 9, flex: 3 },
  leftElbow: 14, rightElbow: 14, leftHip: { abduct: 3, rotate: 6 }, rightHip: { abduct: 3, rotate: 6 },
}
const THEME = { ...baseTheme, stage: { ...baseTheme.stage, background: null, reflection: 0 } }

function Worker({ onIdle }: { onIdle: () => void }) {
  const gl = useThree((s) => s.gl)
  const scene = useThree((s) => s.scene)
  const camera = useThree((s) => s.camera) as PerspectiveCamera
  const solve = useMemo(() => solveRig(STAND), [])
  const live = useRef<FigureFrame>({ pose: solve.joints, hints: solve.hints, muscles: {} })
  const group = useRef<Group>(null)
  const frames = useRef(0)

  useEffect(() => {
    camera.fov = 21
    camera.position.set(0, 1.02, 4.75)
    camera.lookAt(0, 0.98, 0)
    camera.updateProjectionMatrix()
  }, [camera])

  // priority 1: this component draws the frame itself, after the figure has been posed
  useFrame(() => {
    const job = queue[0]
    if (!job) { onIdle(); return }
    live.current.muscles = job.heat
    if (group.current) group.current.rotation.y = job.side === 'back' ? Math.PI + 0.32 : -0.32
    gl.render(scene, camera)
    // the figure reads its muscles during the frame, so take the picture on the second one
    if (++frames.current < 2) return
    frames.current = 0
    let url = gl.domElement.toDataURL('image/webp', 0.86)
    if (!url.startsWith('data:image/webp')) url = gl.domElement.toDataURL('image/png')
    cache.set(job.key, url)
    queue.shift()
    save()
    emit()
  }, 1)

  return (
    <>
      <hemisphereLight args={[THEME.light.sky, THEME.light.ground, THEME.light.ambient]} />
      <directionalLight color={THEME.light.key} intensity={THEME.light.keyIntensity} position={[-2.2, 4.2, 3.4]} />
      <directionalLight color={THEME.light.rim} intensity={THEME.light.rimIntensity} position={[2.4, 2.6, -3.6]} />
      <directionalLight color={THEME.light.rim} intensity={THEME.light.rimIntensity * 0.55} position={[-3.2, 1.6, -2.6]} />
      <directionalLight color={THEME.light.fill} intensity={THEME.light.fillIntensity} position={[3.5, 1.2, 2.5]} />
      <group ref={group}>
        <Figure pose={solve.joints} hints={solve.hints} live={live} theme={THEME} />
      </group>
    </>
  )
}

/** Mount once near the root. It holds a canvas only while there are pictures to make. */
export function ThumbBaker() {
  useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l) }, () => version)
  const [idle, setIdle] = useState(false)
  const busy = queue.length > 0
  useEffect(() => { if (busy) setIdle(false) }, [busy])
  if (!busy && idle) return null
  if (!busy) return null
  return (
    <div aria-hidden="true" style={{ position: 'fixed', left: 0, top: 0, width: W, height: H, opacity: 0, pointerEvents: 'none', zIndex: -1 }}>
      <Canvas
        dpr={2}
        frameloop="always"
        gl={{ antialias: true, alpha: true, preserveDrawingBuffer: true }}
        camera={{ fov: 21, near: 0.1, far: 30, position: [0, 0.98, 5.6] }}
        style={{ width: W, height: H }}
      >
        <Worker onIdle={() => setIdle(true)} />
      </Canvas>
    </div>
  )
}
