/** The session as a skyline: how long and how hard each part is, and where in it one is now. */
import { useEffect, useRef } from 'react'
import type { Stretch } from '../../cardio/plan'

const W = 1000, H = 100
export function ZoneShape({ stretches, along, label, tall }: { stretches: readonly Stretch[]; /** Seconds from the start, read on every frame. */ along?: () => number; label: string; tall?: boolean }) {
  const total = stretches.reduce((a, s) => a + s.secs, 0)
  const gap = Math.min(5, (W / stretches.length) * 0.16)
  const cover = useRef<SVGRectElement>(null)
  const post = useRef<SVGLineElement>(null)
  useEffect(() => {
    if (!along) return
    let frame = 0
    const run = (): void => {
      frame = requestAnimationFrame(run)
      const x = Math.min(W, (along() / total) * W)
      cover.current?.setAttribute('width', x.toFixed(2))
      post.current?.setAttribute('x1', x.toFixed(2)); post.current?.setAttribute('x2', x.toFixed(2))
    }
    run()
    return () => cancelAnimationFrame(frame)
  }, [along, total])
  let x = 0
  return (
    <svg className={`zshape ${tall ? 'tall' : ''}`} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" role="img" aria-label={label}>
      {stretches.map((s, i) => {
        const w = (s.secs / total) * W
        const h = 14 + ((s.zone - 1) / 4) * (H - 18)
        const r = <rect key={i} data-z={s.zone} x={x} y={H - h} width={Math.max(1, w - gap)} height={h} />
        x += w
        return r
      })}
      {along && <><rect ref={cover} className="past" x="0" y="0" width="0" height={H} /><line ref={post} y1="0" y2={H} className="post" /></>}
    </svg>
  )
}
