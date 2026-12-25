/** Photos of the body in a normal browser: virtual people (web/dev-body, not part of the app) and what the phone would have measured. */
import type { BodyEvent, BodyHint, BodyStep } from '../contracts/bridge'

const turned = (slim: number): number[] => Array.from({ length: 100 }, (_, i) => (i > 45 && i < 72 ? 28 * slim : 20 * (0.5 + slim / 2)))
const NEW = /-(front|side|back|angle)\.jpg$/

/** The earlier of two sample people for files named 1…, the later for others. */
export const sampleBodyPhoto = (file: string): string => `/dev-body/${file.startsWith('1') && Number(file.slice(0, 13)) < Date.now() - 20 * 86_400_000 ? 'a' : 'b'}-${NEW.exec(file)?.[1] ?? 'front'}.jpg`

export function sampleBody(name: string, from: 'front' | 'back' | 'pick', send: (e: BodyEvent) => void): () => void {
  const timers: number[] = []
  let at = 0
  const then = (ms: number, e: BodyEvent): void => { at += ms; timers.push(window.setTimeout(() => send(e), at)) }
  const step = (ms: number, s: BodyStep, hint: BodyHint, part = 0): void => then(ms, { type: 'body_step', step: s, hint, part })
  const photo = (view: 'front' | 'side' | 'back'): void => then(0, { type: 'body_photo', name: `${name}-${view}.jpg`, view, ratio: 0.75, box: [0.208, 0.855, 0.5] })
  document.documentElement.style.setProperty('--lens-sample', 'url("/dev-body/b-front.jpg")')
  if (from === 'pick') {
    for (let i = 0; i <= 10; i++) step(120, 'reading', 'ok', i / 10)
    photo('front'); photo('side')
  } else {
    then(0, { type: 'state', state: 'loading', on: '' }); then(600, { type: 'state', state: 'ready', on: 'NPU' })
    step(300, 'find', 'back'); step(2200, 'front', 'still')
    for (let i = 0; i <= 10; i++) step(300, 'front', 'ok', i / 10)
    photo('front'); step(0, 'arms', 'arms'); step(2500, 'turn', 'turn', 0)
    for (const q of [0.25, 0.5, 0.75]) { step(1800, 'turn', 'turn', q); if (q < 0.6) photo(q === 0.25 ? 'side' : 'back') }
    step(1500, 'done', 'ok', 1)
  }
  then(200, { type: 'body_done', kind: 'turn', restless: 0.7, body: turned(0.957), middle: [] })
  return () => { timers.forEach((t) => window.clearTimeout(t)); document.documentElement.style.removeProperty('--lens-sample') }
}
