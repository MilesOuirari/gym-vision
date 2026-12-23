import { type RefObject, useEffect, useRef, useState } from 'react'
import type { LensEvent } from '../contracts/bridge'
import { bridge, type Lens, type LensMode, type Square } from '../native/bridge'

/** Where the guide is on the page, whatever is being animated around it. */
export function squareOf(el: HTMLElement): Square {
  let x = 0
  let y = 0
  for (let n: HTMLElement | null = el; n; n = n.offsetParent as HTMLElement | null) { x += n.offsetLeft; y += n.offsetTop }
  return { x, y, size: el.offsetWidth }
}

/**
 * Runs the camera behind the page while the component is mounted: opens it on the guide, makes
 * the page see-through, and closes it at the end.
 */
export function useLens(mode: LensMode, guide: RefObject<HTMLElement | null>, on: (e: LensEvent) => void): { lens: RefObject<Lens | null>; state: string; unit: string; retry: () => void } {
  const lens = useRef<Lens | null>(null)
  const listener = useRef(on)
  listener.current = on
  const [state, setState] = useState('loading')
  const [unit, setUnit] = useState('')
  const [round, setRound] = useState(0)
  useEffect(() => {
    const el = guide.current
    if (!el) return
    document.documentElement.dataset.lens = mode
    lens.current = bridge.openLens(mode, squareOf(el), (e) => {
      if (e.type === 'state') { setState(e.state); if (e.on) setUnit(e.on) }
      listener.current(e)
    })
    return () => {
      lens.current?.close()
      lens.current = null
      delete document.documentElement.dataset.lens
    }
  }, [mode, guide, round])
  return { lens, state, unit, retry: () => { setState('loading'); setRound((n) => n + 1) } }
}
