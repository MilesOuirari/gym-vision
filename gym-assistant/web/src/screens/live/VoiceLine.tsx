/**
 * One line across the screen that belongs to whoever speaks: a string that swings as loud as the
 * voice is. At rest it is straight; while the voice is being fetched it is how far that has come.
 */
import { type RefObject, useEffect, useRef } from 'react'
import type { LiveState } from '../../contracts/bridge'
import type { Levels } from './LiveFigure'

export function VoiceLine({ state, levels, part, reduced, rtl }: { state: LiveState | null; levels: RefObject<Levels>; /** 0..1 while loading files. */ part?: number; reduced: boolean; rtl: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const props = useRef({ state, part, reduced, rtl })
  props.current = { state, part, reduced, rtl }
  useEffect(() => {
    const canvas = ref.current
    const g = canvas?.getContext('2d')
    if (!canvas || !g) return
    const css = getComputedStyle(canvas)
    const bright = css.getPropertyValue('--c-text-1').trim()
    const dim = css.getPropertyValue('--c-line-strong').trim()
    let raf = 0
    let amp = 0
    let shown = props.current.part ?? 0
    let phase = 0
    let before = performance.now()
    const draw = (now: number): void => {
      raf = requestAnimationFrame(draw)
      const dt = Math.min(0.05, (now - before) / 1000)
      before = now
      const { state: s, part: p, reduced: still, rtl: right } = props.current
      const ratio = Math.min(3, window.devicePixelRatio || 1)
      const w = canvas.clientWidth; const h = canvas.clientHeight
      if (canvas.width !== Math.round(w * ratio)) { canvas.width = Math.round(w * ratio); canvas.height = Math.round(h * ratio) }
      g.setTransform(ratio, 0, 0, ratio, 0, 0)
      g.clearRect(0, 0, w, h)
      g.lineCap = 'round'; g.lineJoin = 'round'
      const mid = h / 2
      if (p !== undefined) {
        shown += (p - shown) * (still ? 1 : 1 - Math.exp(-dt * 5))
        g.lineWidth = 1.5; g.strokeStyle = dim
        g.beginPath(); g.moveTo(0, mid); g.lineTo(w, mid); g.stroke()
        g.lineWidth = 3; g.strokeStyle = bright
        g.beginPath(); g.moveTo(right ? w : 0, mid); g.lineTo(right ? w * (1 - shown) : w * shown, mid); g.stroke()
        return
      }
      const l = levels.current ?? { mic: 0, voice: 0 }
      const loud = s === 'speaking' ? l.voice : s === 'hearing' ? l.mic : 0
      const want = Math.min(1, Math.sqrt(loud * 5))
      amp += (want - amp) * (1 - Math.exp(-dt * (want > amp ? 22 : 7)))
      phase += dt * (still ? 0 : 7)
      const live = s === 'speaking' || s === 'hearing' || s === 'listening'
      g.lineWidth = live ? 2.5 : 1.5
      g.strokeStyle = live ? bright : dim
      g.beginPath()
      for (let x = 0; x <= w; x += 3) {
        const u = x / w
        const window_ = Math.sin(Math.PI * u) ** 2
        const y = Math.sin(u * 24 - phase) * 0.7 + Math.sin(u * 41 + phase * 1.6) * 0.45 + Math.sin(u * 71 - phase * 2.3) * 0.25
        const at = mid + Math.max(-1, Math.min(1, y * amp * window_)) * (mid - 3)
        if (x === 0) g.moveTo(x, at); else g.lineTo(x, at)
      }
      g.stroke()
      if ((s === 'thinking' || s === 'loading') && !still) {
        // a short bright piece runs along while the coach thinks
        const u = (now / 1300) % 1
        const len = w * 0.16
        const x = u * (w + len) - len
        g.lineWidth = 2.5; g.strokeStyle = bright
        g.beginPath(); g.moveTo(Math.max(0, x), mid); g.lineTo(Math.min(w, x + len), mid); g.stroke()
      }
    }
    raf = requestAnimationFrame(draw)
    return () => cancelAnimationFrame(raf)
  }, [levels])
  return <canvas ref={ref} className="voice-line" aria-hidden="true" />
}
