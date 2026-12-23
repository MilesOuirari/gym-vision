/**
 * The camera of the browser preview: a drawn scene and made-up findings, sent through the same
 * events the phone sends, so that the camera screens can be worked on without one.
 */
import type { LensEvent, RulerEvent } from '../contracts/bridge'
import type { Lens, LensMode } from './bridge'

const SCRIPT: Array<[number, string[], boolean, boolean]> = [
  [900, [], false, false],
  [1700, ['fixed_arm_pulldown', 'lat_pulldown', 'seated_cable_row', 'multi_gym'], true, false],
  [2700, ['lat_pulldown', 'fixed_arm_pulldown', 'lat_pulldown_low_row_combo', 'seated_cable_row'], true, true],
]

export function sampleLens(mode: LensMode, send: (e: LensEvent) => void): Lens {
  const root = document.documentElement
  const picture = mode === 'machine' ? scene('#3a4246', '#1c2124') : plate(mode === 'picture' ? card : food)
  root.style.setProperty('--lens-sample', `url("${picture}")`)
  const timers: number[] = []
  const later = (ms: number, e: LensEvent): void => { timers.push(window.setTimeout(() => send(e), ms)) }
  later(0, { type: 'state', state: 'loading', on: '' })
  later(700, { type: 'state', state: 'ready', on: 'NPU' })
  if (mode === 'machine') {
    for (const [at, ids, known, sure] of SCRIPT) {
      for (let i = 0; i < 3; i++) later(at + i * 250, { type: 'machines', known, sure, ms: 9, matches: ids.map((id, k) => ({ id, confidence: (sure ? 0.8 : 0.4) / (k + 1) })) })
    }
  }
  const estimate = (plateCm: number): void => {
    const k = (plateCm / 26) ** 2
    later(1500, {
      type: 'meal', known: true, grams: 412 * k, kcal: 585 * k, protein: 41 * k, carbs: 62 * k, fat: 18 * k, ms: 118,
      matches: ['salmon', 'rice_white', 'broccoli', 'trout', 'potatoes_boiled', 'green_beans', 'lentils', 'couscous_fish'].map((id, i) => ({ id, confidence: 0.3 / (i + 1) })),
    })
  }
  return {
    shoot: (cm) => { send({ type: 'photo', photo: picture, chosen: false }); if (mode === 'meal') estimate(cm) },
    pick: () => send({ type: 'photo', photo: picture, chosen: true }),
    measure: (cm) => estimate(cm),
    close: () => { timers.forEach(clearTimeout); root.style.removeProperty('--lens-sample') },
  }
}

/** ARCore's part in the preview: it looks for the table, then settles on 25.6 cm. */
export function sampleRuler(send: (e: RulerEvent) => void): () => void {
  const root = document.documentElement
  root.style.setProperty('--lens-sample', `url("${plate('')}")`)
  const timers: number[] = []
  const later = (ms: number, state: RulerEvent['state'], cm = 0, steady = false): void => { timers.push(window.setTimeout(() => send({ type: 'ruler', state, cm, steady }), ms)) }
  later(0, 'starting')
  later(700, 'move')
  for (let i = 0; i < 30; i++) later(2200 + i * 60, 'ready', 25.6 + 1.4 * Math.exp(-i / 5) * Math.cos(i), i > 16)
  return () => { timers.forEach(clearTimeout); root.style.removeProperty('--lens-sample') }
}

const svg = (body: string): string => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 900 1200">${body}</svg>`)}`
const scene = (a: string, b: string): string => svg(
  `<defs><linearGradient id="g" x2="0" y2="1"><stop stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs><rect width="900" height="1200" fill="url(#g)"/>`
  + '<g fill="none" stroke="#0d1011" stroke-width="22" stroke-linecap="round"><path d="M330 900V230h260v670M250 900h420M330 300h-130M590 300h130M200 300v60M720 300v60"/></g><rect x="360" y="640" width="190" height="42" rx="18" fill="#6d2f35"/><rect x="470" y="330" width="90" height="280" fill="#22282b"/>')
const plate = (on: string): string => svg(
  '<rect width="900" height="1200" fill="#7c5a41"/><g opacity=".25" stroke="#4d3526" stroke-width="6"><path d="M0 200h900M0 480h900M0 760h900M0 1040h900"/></g>'
  + '<g transform="translate(450 346) scale(.62) translate(-450 -468)"><circle cx="450" cy="468" r="372" fill="#e9e6df"/><circle cx="450" cy="468" r="290" fill="#f7f5f0"/>' + on + '</g>')
const food = '<path d="M250 380q130-120 270-40 60 60-20 120-140 70-250 10-60-40 0-90z" fill="#e58a5f"/><path d="M480 500q140-60 200 40 20 120-110 150-130 0-140-90 0-70 50-100z" fill="#fbf8ec"/>'
  + '<g fill="#4e8a3d"><circle cx="300" cy="580" r="54"/><circle cx="370" cy="640" r="60"/><circle cx="280" cy="660" r="46"/></g>'
/** 8.56 x 5.4 cm beside the plate's 26, not quite straight. */
const card = '<g transform="rotate(-9 450 468)"><rect x="327.5" y="390.7" width="245" height="154.6" rx="9" fill="#27434b"/><rect x="327.5" y="410" width="245" height="30" fill="#15262b"/></g>'
