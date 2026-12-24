/** A sheet that springs up from the bottom; drag it down, tap outside or press back to close. */
import { AnimatePresence, motion, useDragControls } from 'motion/react'
import { type ReactNode, useEffect, useId } from 'react'
import { createPortal } from 'react-dom'
import { pushOverlay } from '../app/router'
import { DUR, EASE, SPRING } from './motion'

export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title?: ReactNode; children: ReactNode }) {
  const id = useId()
  const drag = useDragControls()
  useEffect(() => (open ? pushOverlay(onClose) : undefined), [open, onClose])
  // Beside the screens, not inside one: a screen scrolls and slides, and would take the sheet with it.
  return createPortal(
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            key="backdrop"
            className="sheet-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: DUR.std, ease: EASE.out }}
            onClick={onClose}
          />
          <motion.div
            key="sheet"
            className="sheet"
            role="dialog"
            aria-modal="true"
            aria-labelledby={title ? id : undefined}
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%', transition: { duration: DUR.std, ease: EASE.in } }}
            transition={SPRING.ui}
            drag="y"
            dragControls={drag}
            dragListener={false}
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0, bottom: 0.6 }}
            onDragEnd={(_, info) => { if (info.offset.y > 90 || info.velocity.y > 600) onClose() }}
          >
            <div
              style={{ position: 'absolute', insetInline: 0, top: 0, height: 28, touchAction: 'none', cursor: 'grab' }}
              onPointerDown={(e) => drag.start(e)}
            />
            {title && <h3 id={id}>{title}</h3>}
            {children}
          </motion.div>
        </>
      )}
    </AnimatePresence>,
    document.querySelector('.app') ?? document.body,
  )
}
