/** Two days laid over each other, head on head and feet on feet, with a line to pull across. */
import { type CSSProperties, type PointerEvent, useEffect, useRef, useState } from 'react'
import type { BodyView } from '../../contracts/bridge'
import type { Scan, Shot } from '../../body/scan'
import { type BodyKey, useBodyWords } from '../../body/words'
import { bridge } from '../../native/bridge'
import { useReducedMotion } from '../../app/settings'
import { Segmented } from '../../ui/controls'

/** The body fills this much of the frame, from here down. */
const TOP = 0.07, TALL = 0.86, FRAME = 3 / 4
export const VIEWS: readonly BodyView[] = ['front', 'side', 'back', 'angle']

/** Places a picture so that the body in it stands where every other body stands. */
export function placed(s: Shot, frame = FRAME): CSSProperties {
  const [top, bottom, middle] = s.box.length === 3 && s.box[1] - s.box[0] > 0.2 ? s.box : [0.07, 0.93, 0.5]
  const high = TALL / (bottom - top) // the picture's height, frame heights
  const wide = (high * s.ratio) / frame
  return { height: `${high * 100}%`, width: `${wide * 100}%`, top: `${(TOP - top * high) * 100}%`, left: `${(0.5 - middle * wide) * 100}%` }
}

export function Compare({ a, b, dateOf }: { a: Scan; b: Scan; dateOf: (at: number) => string }) {
  const w = useBodyWords()
  const reduced = useReducedMotion()
  const both = VIEWS.filter((v) => a.shots[v] && b.shots[v])
  const [view, setView] = useState<BodyView>(both[0] ?? 'front')
  const shown = both.includes(view) ? view : both[0]
  const [at, setAt] = useState(reduced ? 50 : 88)
  const box = useRef<HTMLDivElement>(null)
  const touched = useRef(false)
  // It opens itself once, to show that the line can be pulled.
  useEffect(() => { if (reduced) return; const t = window.setTimeout(() => { if (!touched.current) setAt(50) }, 350); return () => window.clearTimeout(t) }, [reduced, a.at, b.at, shown])
  if (!shown) return null
  const pull = (e: PointerEvent): void => {
    if (e.type === 'pointerdown') { touched.current = true; box.current!.setPointerCapture(e.pointerId) } else if (!box.current!.hasPointerCapture(e.pointerId)) return
    const r = box.current!.getBoundingClientRect()
    setAt(Math.min(100, Math.max(0, ((e.clientX - r.left) / r.width) * 100)))
  }
  return (
    <div className="bcompare">
      <div ref={box} className="bc-frame" dir="ltr" data-pulled={touched.current || undefined} onPointerDown={pull} onPointerMove={pull}>
        <img src={bridge.bodyPhoto(b.shots[shown]!.file)} alt={`${w('after')}, ${dateOf(b.at)}`} style={placed(b.shots[shown]!)} draggable={false} />
        <div className="bc-over" style={{ clipPath: `inset(0 ${100 - at}% 0 0)` }}><img src={bridge.bodyPhoto(a.shots[shown]!.file)} alt={`${w('before')}, ${dateOf(a.at)}`} style={placed(a.shots[shown]!)} draggable={false} /></div>
        <i className="bc-line" style={{ left: `${at}%` }}><u /></i>
        <span className="bc-date is-a" dir="auto" style={{ opacity: at > 22 ? 1 : 0 }}>{dateOf(a.at)}</span>
        <span className="bc-date is-b" dir="auto" style={{ opacity: at < 78 ? 1 : 0 }}>{dateOf(b.at)}</span>
        <input type="range" className="bc-range" min={0} max={100} value={Math.round(at)} aria-label={w('slide')} onChange={(e) => { touched.current = true; setAt(Number(e.target.value)) }} />
      </div>
      {both.length > 1 && <Segmented<BodyView> small label={w('compare')} value={shown} onChange={setView} options={both.map((v) => ({ value: v, label: w(v as BodyKey) }))} />}
    </div>
  )
}
