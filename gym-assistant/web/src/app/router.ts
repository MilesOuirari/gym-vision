/**
 * Hash routing with a real back stack.
 *
 *   #/today  #/library[/area]  #/fuel  #/progress            tabs (switching tabs replaces, so back goes to Today)
 *   #/find                                                    the camera that names machines
 *   #/find/list  #/find/<area>                                the same by body area, without the camera
 *   #/fuel/photo                                              a meal from a picture
 *   #/equipment/<id>[?from=find]  #/exercise/<id>[?k=1]       how-to screens
 *   #/report/<setId|last>  #/replay/<setId|last>/<rep>        after a set
 *   #/train                                                   the guided workout
 *   #/session                                                 a session put together by the coach or by hand
 *   #/week  #/profile  #/profile/setup[/<step>]               the personal coach
 *   #/calisthenics  #/move/<id>                               skills and single movements
 *   #/gym-training  #/home-training  #/park-training          a session for here and now
 *   #/cardio  #/cardio/go                                     cardio, choosing and doing
 *   #/ask                                                     asking the coach anything
 *   #/live                                                    talking with the coach
 *   #/camera-plan                                             the programme the camera checks
 *   #/body  #/body/photo[?pick=1]                           weight and photos of oneself; taking them
 *   #/downloads                                               the bigger models
 *   #/settings  #/plan  #/dev/figure…                         the rest
 *
 * Pushed screens add a history entry; `back()` pops it, or, when the screen was opened
 * directly (deep link, app start), goes to its parent. The Android back button calls
 * window.onNativeBack, which closes the top sheet first (see overlays), then goes back, and
 * returns false only on Today so the app can close.
 */
import { useSyncExternalStore } from 'react'

export type Route =
  | { name: 'today' }
  | { name: 'library'; area?: string; q?: string }
  | { name: 'fuel' }
  | { name: 'progress' }
  | { name: 'find' }
  | { name: 'findList' }
  | { name: 'fuelPhoto' }
  | { name: 'findArea'; area: string }
  | { name: 'equipment'; id: string; from?: string }
  | { name: 'exercise'; id: string; k?: number; n?: number }
  | { name: 'report'; setId: string }
  | { name: 'replay'; setId: string; rep: number; check?: string }
  | { name: 'settings' }
  | { name: 'plan' }
  | { name: 'train' }
  | { name: 'session' }
  | { name: 'week' }
  | { name: 'profile' }
  | { name: 'personSetup'; step?: string }
  | { name: 'calisthenics' }
  | { name: 'move'; id: string }
  | { name: 'build'; place: 'gym' | 'home' | 'park' }
  | { name: 'cardio' }
  | { name: 'cardioGo' }
  | { name: 'cameraPlan' }
  | { name: 'live' }
  | { name: 'ask'; about?: boolean }
  | { name: 'body' }
  | { name: 'bodyPhoto'; pick: boolean }
  | { name: 'downloads' }
  | { name: 'dev' }
  | { name: 'notFound' }

export const TAB_ROUTES = ['today', 'library', 'fuel', 'progress'] as const
export type TabName = (typeof TAB_ROUTES)[number]
export const isTab = (r: Route): r is Extract<Route, { name: TabName }> => (TAB_ROUTES as readonly string[]).includes(r.name)

export function parse(hash: string): Route {
  const h = hash.replace(/^#/, '') || '/today'
  const [path, search = ''] = h.split('?')
  const q = new URLSearchParams(search)
  const p = path.split('/').filter(Boolean).map(decodeURIComponent)
  switch (p[0]) {
    case undefined: case 'today': return { name: 'today' }
    case 'library': return { name: 'library', area: p[1], q: q.get('q') ?? undefined }
    case 'fuel': return p[1] === 'photo' ? { name: 'fuelPhoto' } : { name: 'fuel' }
    case 'progress': return { name: 'progress' }
    case 'find': return p[1] === 'list' ? { name: 'findList' } : p[1] ? { name: 'findArea', area: p[1] } : { name: 'find' }
    case 'equipment': return p[1] ? { name: 'equipment', id: p[1], from: q.get('from') ?? undefined } : { name: 'notFound' }
    case 'exercise': return p[1] ? { name: 'exercise', id: p[1], k: Number(q.get('k')) || undefined, n: Number(q.get('n')) || undefined } : { name: 'notFound' }
    case 'report': return { name: 'report', setId: p[1] ?? 'last' }
    case 'replay': return { name: 'replay', setId: p[1] ?? 'last', rep: Math.max(1, Number(p[2]) || 1), check: q.get('check') ?? undefined }
    case 'settings': return { name: 'settings' }
    case 'plan': return { name: 'plan' }
    case 'train': return { name: 'train' }
    case 'session': return { name: 'session' }
    case 'week': return { name: 'week' }
    case 'profile': return p[1] === 'setup' ? { name: 'personSetup', step: p[2] } : { name: 'profile' }
    case 'calisthenics': return { name: 'calisthenics' }
    case 'move': return p[1] ? { name: 'move', id: p[1] } : { name: 'notFound' }
    case 'gym-training': return { name: 'build', place: 'gym' }
    case 'home-training': return { name: 'build', place: 'home' }
    case 'park-training': return { name: 'build', place: 'park' }
    case 'cardio': return p[1] === 'go' ? { name: 'cardioGo' } : { name: 'cardio' }
    case 'live': return { name: 'live' }
    case 'ask': return { name: 'ask', about: q.get('about') === '1' || undefined }
    case 'body': return p[1] === 'photo' ? { name: 'bodyPhoto', pick: q.get('pick') === '1' } : { name: 'body' }
    case 'downloads': return { name: 'downloads' }
    case 'camera-plan': return { name: 'cameraPlan' }
    case 'dev': return { name: 'dev' }
    default: return { name: 'notFound' }
  }
}

/** Where back goes when there is nothing on the history stack. */
function parentOf(r: Route): string | null {
  switch (r.name) {
    case 'today': return null
    case 'findArea': return '/find/list'
    case 'findList': return '/find'
    case 'fuelPhoto': return '/fuel'
    case 'equipment': return r.from === 'find' ? '/find' : '/library'
    case 'replay': return `/report/${r.setId}`
    case 'report': return '/progress'
    case 'personSetup': return r.step ? '/profile' : '/today'
    case 'move': return '/calisthenics'
    case 'cardioGo': return '/cardio'
    case 'body': return '/progress'
    case 'bodyPhoto': return '/body'
    case 'downloads': return '/settings'
    case 'plan': return '/camera-plan'
    case 'build': return r.place === 'park' ? '/calisthenics' : '/today'
    default: return '/today'
  }
}

export type Direction = 'push' | 'pop' | 'tab' | 'none'
interface State { route: Route; key: string; depth: number; direction: Direction }

const read = (): { route: Route; key: string } => {
  const key = (typeof window !== 'undefined' ? window.location.hash.replace(/^#/, '') : '') || '/today'
  return { route: parse(key), key }
}

let state: State = { ...read(), depth: 0, direction: 'none' }
const listeners = new Set<() => void>()
const emit = (): void => listeners.forEach((l) => l())

function init(): void {
  const hs = window.history.state as { depth?: number } | null
  state.depth = typeof hs?.depth === 'number' ? hs.depth : 0
  if (typeof hs?.depth !== 'number') window.history.replaceState({ depth: 0 }, '')
  window.addEventListener('popstate', (e) => {
    const depth = typeof (e.state as { depth?: number } | null)?.depth === 'number' ? (e.state as { depth: number }).depth : 0
    const direction: Direction = depth < state.depth ? 'pop' : depth > state.depth ? 'push' : 'tab'
    state = { ...read(), depth, direction }
    emit()
  })
}
if (typeof window !== 'undefined') init()

export function navigate(path: string, opts: { replace?: boolean; direction?: Direction } = {}): void {
  const key = path.replace(/^#/, '')
  if (key === state.key) return
  const route = parse(key)
  const tabSwitch = isTab(route) && isTab(state.route) && route.name !== state.route.name
  const replace = opts.replace ?? tabSwitch
  const depth = replace ? state.depth : state.depth + 1
  const url = `#${key}`
  if (replace) window.history.replaceState({ depth }, '', url)
  else window.history.pushState({ depth }, '', url)
  state = { route, key, depth, direction: opts.direction ?? (tabSwitch ? 'tab' : replace ? 'tab' : 'push') }
  emit()
}

/** Go back one screen. Returns false when there is nowhere to go (Today with an empty stack). */
export function back(): boolean {
  if (state.depth > 0) { window.history.back(); return true }
  const parent = parentOf(state.route)
  if (!parent) return false
  navigate(parent, { replace: true, direction: 'pop' })
  return true
}

export function useRouter(): State {
  return useSyncExternalStore(
    (l) => { listeners.add(l); return () => listeners.delete(l) },
    () => state,
    () => state,
  )
}

/* ---- overlays (sheets) close before the screen goes back ---- */
const overlays: Array<() => void> = []
export function pushOverlay(close: () => void): () => void {
  overlays.push(close)
  return () => { const i = overlays.lastIndexOf(close); if (i >= 0) overlays.splice(i, 1) }
}

export function installBackHandler(): void {
  window.onNativeBack = () => {
    const top = overlays[overlays.length - 1]
    if (top) { top(); return true }
    return back()
  }
  // Escape does the same in a browser, which makes back testable on a desktop.
  window.addEventListener('keydown', (e) => { if (e.key === 'Escape') window.onNativeBack?.() })
}
