/** Toasts and the error boundary. */
import { AnimatePresence, motion } from 'motion/react'
import { Component, type ErrorInfo, type ReactNode, useSyncExternalStore } from 'react'
import { Icon } from './icons'
import { SPRING } from './motion'

let current: { id: number; text: string } | null = null
const listeners = new Set<() => void>()
let timer = 0

export function toast(text: string): void {
  current = { id: Date.now(), text }
  listeners.forEach((l) => l())
  window.clearTimeout(timer)
  timer = window.setTimeout(() => { current = null; listeners.forEach((l) => l()) }, 3200)
}

export function Toasts() {
  const msg = useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l) }, () => current)
  return (
    <AnimatePresence>
      {msg && (
        <motion.div key={msg.id} className="toast" role="status" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 8 }} transition={SPRING.ui}>
          <Icon name="info" style={{ width: 20, height: 20, flex: 'none' }} />
          <span>{msg.text}</span>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

export class ErrorBoundary extends Component<{ fallback: ReactNode; children: ReactNode; resetKey?: string }, { failed: boolean; key?: string }> {
  state = { failed: false, key: this.props.resetKey }
  static getDerivedStateFromError(): { failed: boolean } { return { failed: true } }
  static getDerivedStateFromProps(props: { resetKey?: string }, state: { failed: boolean; key?: string }) {
    return props.resetKey !== state.key ? { failed: false, key: props.resetKey } : null
  }
  componentDidCatch(error: Error, info: ErrorInfo): void { console.warn('Screen failed', error, info.componentStack) }
  render(): ReactNode { return this.state.failed ? this.props.fallback : this.props.children }
}
