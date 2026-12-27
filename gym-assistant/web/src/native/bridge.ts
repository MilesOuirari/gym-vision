/**
 * Typed access to the Android app (window.GymNative, see contracts/bridge.ts). In a normal
 * browser the object is missing and realistic sample data stands in, so every screen works.
 *
 * Sets arriving from the camera coach (window.onNativeSet) are kept in a small history on the
 * phone (app/history.ts).
 */
import type { BodyEvent, CoachEvent, DeviceInfo, GymNative, LensEvent, LiveEvent, LiveFilesEvent, RulerEvent, SetRecord, ThinkEvent, ThinkFilesEvent } from '../contracts/bridge'
import type { Lang } from '../contracts/catalogue'
import { sampleLens, sampleRuler } from './sampleLens'
import { sampleBody, sampleBodyPhoto } from './sampleBody'
import { sampleCoach } from './sampleCoach'
import { sampleLive } from './sampleLive'
import { sampleState, sampleThink } from './sampleThink'
import { SAMPLE_COACHED, SAMPLE_DEVICE, sampleSet } from './sample'

const native = (): GymNative | undefined => (typeof window !== 'undefined' ? window.GymNative : undefined)

export const isNative = (): boolean => !!native()

function parse<T>(json: string | undefined | null, fallback: T): T {
  if (!json) return fallback
  try { return JSON.parse(json) as T } catch { return fallback }
}

/** Light shape check, so a malformed set from the host cannot crash a screen. */
export function isSetRecord(v: unknown): v is SetRecord {
  const o = v as SetRecord
  return !!o && typeof o === 'object' && typeof o.exercise === 'string' && typeof o.score === 'number'
    && Array.isArray(o.reps) && Array.isArray(o.checks)
}

let previewLang: () => Lang = () => 'en'
/** Where the bridge finds the interface's language: for the camera coach, and for the browser preview's sample sentences. */
export const setPreviewLanguage = (get: () => Lang): void => { previewLang = get }

export interface Lens {
  shoot(plateCm: number, guide: Square): void
  pick(): void
  /** `plate`: its square, in shares of the picture's width. */
  measure(plateCm: number, plate: Square): void
  close(): void
}
export type LensMode = 'machine' | 'meal' | 'picture'
export interface Square { x: number; y: number; size: number }
type LensListener = (e: LensEvent) => void

/** Listens to the camera until the returned function is called. */
function hear<E extends { type: string }>(listener: (e: E) => void): () => void {
  const handler = (json: string): void => {
    const e = parse<E | null>(json, null)
    if (e && typeof e.type === 'string') listener(e)
  }
  window.onNativeLens = handler
  return () => { if (window.onNativeLens === handler) window.onNativeLens = undefined }
}

/** The guided workout's voice, ears and language model. */
export interface CoachLink {
  /** `now` cuts off what is being said. */
  say(text: string, lang: Lang, now: boolean): void
  hush(): void
  /** False when there is no model here: then key words have to do. */
  hasModel: boolean
  ask(id: number, prompt: string): void
  mic: 'device' | 'service' | ''
  listen(lang: Lang): void
  stopListening(): void
  close(): void
}

/** The live voice: fetching it, and one conversation at a time. */
export interface LiveLink {
  files(): LiveFilesEvent
  get(title: string): void
  pause(): void
  remove(): void
  open(instructions: string): void
  reply(turn: number, note: string): void
  say(turn: number, text: string): void
  skip(turn: number): void
  tap(): void
  /** Ends the conversation; what is being fetched goes on. */
  hangUp(): void
  close(): void
}
/** The bigger language model: fetching it, and asking it. */
export interface ThinkLink {
  files(): ThinkFilesEvent
  get(title: string): void
  pause(): void
  remove(): void
  open(lessons: readonly (readonly string[])[]): void
  ask(id: number, slot: number, text: string, grammar: string, most: number): void
  stop(): void
  close(): void
}
const NO_THINK: ThinkFilesEvent = { type: 'think_files', state: 'impossible', have: 0, size: 1, missing: 0, trouble: '', metered: false }
const NO_LIVE: LiveFilesEvent = { type: 'live_files', state: 'impossible', have: 0, size: 1, missing: 0, trouble: '', metered: false }

type SetListener = (record: SetRecord) => void
const setListeners = new Set<SetListener>()

export const bridge = {
  deviceInfo(): DeviceInfo {
    const n = native()
    return n ? parse<DeviceInfo>(n.deviceInfo(), SAMPLE_DEVICE) : SAMPLE_DEVICE
  },

  coachedExercises(): string[] {
    const n = native()
    const list = n ? parse<unknown>(n.coachedExercises(), null) : null
    return Array.isArray(list) ? list.filter((x): x is string => typeof x === 'string') : [...SAMPLE_COACHED]
  },

  /** The most recent set the coach recorded; in the browser, a sample set. */
  lastSet(): SetRecord | null {
    const n = native()
    if (!n) return sampleSet(previewLang())
    const v = parse<unknown>(n.lastSet(), null)
    return isSetRecord(v) ? v : null
  },

  /**
   * Opens the camera coach. In the browser there is no camera: a sample set "arrives" a moment
   * later through the same path a real one takes, so the report flow can be tried.
   */
  startCoaching(exercise: string, spot = ''): void {
    const n = native()
    if (n) { n.startCoaching(exercise, previewLang(), spot); return }
    window.setTimeout(() => window.onNativeSet?.(JSON.stringify(sampleSet(previewLang(), Date.now()))), 700)
  },

  /** Returns false when there is no phone to run it on. */
  openProcessorTest(): boolean {
    const n = native()
    if (!n) return false
    n.openProcessorTest()
    return true
  },

  speak(text: string): void { native()?.speak(text) },
  haptic(kind: 'tick' | 'success' | 'warning'): void { native()?.haptic(kind) },

  /** False in an app built without the picture model. The browser preview plays a sample. */
  lensReady(): boolean {
    const n = native()
    return n ? typeof n.lensReady === 'function' && n.lensReady() === '1' : true
  },

  /** Opens the camera behind the page. Returns the handle that ends it. */
  openLens(mode: LensMode, guide: Square, listener: LensListener): Lens {
    const n = native()
    if (!n) return sampleLens(mode, listener)
    const stop = hear<LensEvent>(listener)
    n.lensOpen(mode, guide.x, guide.y, guide.size)
    return {
      shoot: (plateCm, g) => n.lensShoot(plateCm, g.x, g.y, g.size),
      pick: () => n.lensPick(),
      measure: (plateCm, s) => n.lensMeasure(plateCm, s.x, s.y, s.size),
      close: () => { stop(); n.lensClose() },
    }
  },

  /** Whether this phone can take photos of the body. The browser preview plays a sample. */
  bodyReady(): boolean {
    const n = native()
    return n ? typeof n.bodyReady === 'function' && n.bodyReady() === '1' : true
  },
  /** Opens the camera for a front photo and a turn (`front`: the screen's side), or the phone's own pictures. */
  openBody(name: string, heightCm: number, from: 'front' | 'back' | 'pick', listener: (e: BodyEvent) => void): () => void {
    const n = native()
    if (!n) return sampleBody(name, from, listener)
    const stop = hear<BodyEvent>(listener)
    if (from === 'pick') n.bodyPick(name, heightCm)
    else n.bodyOpen(name, heightCm, from === 'front' ? '1' : '')
    return () => { stop(); n.bodyClose() }
  },
  /** Where the page finds a picture. */
  bodyPhoto(file: string): string { return native() ? `/body/${file}` : sampleBodyPhoto(file) },
  /** Deletes one picture, or all. */
  deleteBody(file: string | null): void { native()?.bodyDelete(file ?? '') },

  /** Whether a plate can be measured with ARCore. The browser preview plays a sample. */
  rulerReady(): boolean {
    const n = native()
    return n ? typeof n.rulerReady === 'function' && n.rulerReady() === '1' : true
  },

  /** Measures the plate in the guide until the returned function is called. */
  openRuler(guide: Square, rimCm: number, listener: (e: RulerEvent) => void): () => void {
    const n = native()
    if (!n) return sampleRuler(listener)
    const stop = hear<RulerEvent | LensEvent>((e) => {
      // Asking for the camera is shared with the lens, and so is its answer.
      if (e.type === 'ruler') listener(e)
      else if (e.type === 'state' && e.state === 'denied') listener({ type: 'ruler', state: 'denied', cm: 0, steady: false })
    })
    n.rulerOpen(guide.x, guide.y, guide.size, rimCm)
    return () => { stop(); n.rulerClose() }
  },

  /** Opens the coach for one workout: loads the model and keeps the screen on until `close`. */
  openCoach(listener: (e: CoachEvent) => void, model = true): CoachLink {
    const n = native()
    if (!n) return sampleCoach(listener)
    const handler = (json: string): void => {
      const e = parse<CoachEvent | null>(json, null)
      if (e && typeof e.type === 'string') listener(e)
    }
    window.onNativeCoach = handler
    const hasModel = model && n.coachReady() === '1'
    const mic = n.micReady()
    n.keepAwake('1')
    if (hasModel) n.coachOpen()
    return {
      say: (text, lang, now) => n.speakIn(text, lang, now ? '1' : ''),
      hush: () => n.hush(),
      hasModel,
      ask: (id, prompt) => n.coachAsk(id, prompt),
      mic: mic === 'device' || mic === 'service' ? mic : '',
      listen: (lang) => n.micOpen(lang),
      stopListening: () => n.micClose(),
      close: () => {
        if (window.onNativeCoach === handler) window.onNativeCoach = undefined
        n.hush(); n.micClose(); n.coachClose(); n.keepAwake('')
      },
    }
  },

  /** Speech in and out without loading the language model. */
  openEars(listener: (e: CoachEvent) => void): CoachLink { return bridge.openCoach(listener, false) },

  /** Whether this app and phone can have the live voice. The browser preview plays a sample. */
  livePossible(): boolean {
    const n = native()
    return n ? typeof n.liveState === 'function' && parse(n.liveState(), NO_LIVE).state !== 'impossible' : true
  },

  openLive(listener: (e: LiveEvent) => void): LiveLink {
    const n = native()
    if (!n) return sampleLive(listener)
    const handler = (json: string): void => {
      const e = parse<LiveEvent | null>(json, null)
      if (e && typeof e.type === 'string') listener(e)
    }
    window.onNativeLive = handler
    const hangUp = (): void => { n.liveClose(); n.keepAwake('') }
    return {
      files: () => parse(n.liveState(), NO_LIVE),
      get: (title) => n.liveGet(title),
      pause: () => n.livePause(),
      remove: () => n.liveDelete(),
      open: (instructions) => { n.keepAwake('1'); n.liveOpen(instructions) },
      reply: (turn, note) => n.liveReply(turn, note),
      say: (turn, text) => n.liveSay(turn, text),
      skip: (turn) => n.liveSkip(turn),
      tap: () => n.liveTap(),
      hangUp,
      close: () => { if (window.onNativeLive === handler) window.onNativeLive = undefined; hangUp() },
    }
  },

  /** What there is of the bigger model on this phone. */
  thinkState(): ThinkFilesEvent['state'] {
    const n = native()
    return !n ? sampleState() : typeof n.thinkState === 'function' ? parse(n.thinkState(), NO_THINK).state : 'impossible'
  },

  /** One for the whole app (know/thinker.ts). */
  think(listener: (e: ThinkEvent) => void): ThinkLink {
    const n = native()
    if (!n) return sampleThink(listener)
    window.onNativeThink = (json) => {
      const e = parse<ThinkEvent | null>(json, null)
      if (e && typeof e.type === 'string') listener(e)
    }
    return {
      files: () => (typeof n.thinkState === 'function' ? parse(n.thinkState(), NO_THINK) : NO_THINK),
      get: (title) => n.thinkGet(title),
      pause: () => n.thinkPause(),
      remove: () => n.thinkDelete(),
      open: (lessons) => n.thinkOpen(JSON.stringify(lessons)),
      ask: (id, slot, text, grammar, most) => n.thinkAsk(id, slot, text, grammar, most),
      stop: () => n.thinkStop(),
      close: () => n.thinkClose(),
    }
  },

  openLink(name: 'arcore' | 'privacy'): void {
    const n = native()
    if (n) { n.openLink?.(name); return }
    window.open(name === 'arcore' ? 'https://play.google.com/store/apps/details?id=com.google.ar.core' : 'https://policies.google.com/privacy', '_blank', 'noopener')
  },

  onSet(listener: SetListener): () => void {
    setListeners.add(listener)
    return () => setListeners.delete(listener)
  },
}

/** Installs window.onNativeSet once; every set is handed to the listeners. */
export function installNativeSetHandler(): void {
  window.onNativeSet = (json: string) => {
    const v = parse<unknown>(json, null)
    if (!isSetRecord(v)) return
    setListeners.forEach((l) => l(v))
  }
}
