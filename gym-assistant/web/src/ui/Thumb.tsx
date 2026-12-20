import { motion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { type Heat, useThumb } from './thumbs'

/** A row's small figure: the baked heat-map picture, made once it scrolls near view and faded in. */
export function Thumb({ heat, side, className }: { heat: Heat; side: 'front' | 'back'; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null)
  const [near, setNear] = useState(false)
  useEffect(() => {
    const el = ref.current
    if (!el || typeof IntersectionObserver !== 'function') { setNear(true); return }
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setNear(true); io.disconnect() } }, { rootMargin: '200px' })
    io.observe(el)
    return () => io.disconnect()
  }, [])
  const src = useThumb(heat, side, near)
  return (
    <span ref={ref} className={`thumb ${className ?? ''}`} aria-hidden="true">
      {src ? <motion.img src={src} alt="" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.24 }} /> : <span className="ph" />}
    </span>
  )
}
