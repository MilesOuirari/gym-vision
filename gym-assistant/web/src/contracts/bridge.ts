import type { JointName } from './body'

/**
 * What the Android app offers the interface, as `window.GymNative`. Every method takes and
 * returns plain strings (JSON where noted), which is all the Android bridge can pass.
 * In a normal browser the object is missing; native/bridge.ts then supplies sample data.
 */
export interface GymNative {
  /** JSON of DeviceInfo. */
  deviceInfo(): string
  /** Opens the camera coach for one exercise (a NativeExercise name such as "SQUAT"), in the interface's language. `spot`: the JSON of a SpotBook, or "". */
  startCoaching(exercise: string, language: string, spot: string): void
  /** Opens the processor test screen. */
  openProcessorTest(): void
  /** JSON of SetRecord for the most recent set, or "" if there is none yet. */
  lastSet(): string
  /** JSON array of the NativeExercise names the camera coach knows. */
  coachedExercises(): string
  /** Speaks a short line through the phone's text-to-speech. */
  speak(text: string): void
  /** Speaks in a language ("en", "de", "fr", "ar"). `now` "1" cuts off what is being said; "" waits for it. */
  speakIn(text: string, lang: string, now: string): void
  /** Stops speaking. */
  hush(): void
  /** "1" keeps the screen on while the page is open, "" lets it go dark again. */
  keepAwake(on: string): void
  /** "1" when the coach's language model is in this app and the phone can run it, else "". */
  coachReady(): string
  /** Loads the model in the background; answers with a CoachEvent 'model'. */
  coachOpen(): void
  /** Turns a sentence into actions (tools/coach/SPEC.md); answers with a CoachEvent 'answer' of this id. */
  coachAsk(id: number, prompt: string): void
  /** Frees the model's memory. */
  coachClose(): void
  /** How speech becomes text here: "device" on the phone itself, "service" through the phone's speech service, which may use the internet, "" not at all. */
  micReady(): string
  /** Listens once; answers with CoachEvents 'mic' and 'heard'. */
  micOpen(lang: string): void
  micClose(): void
  // The live voice: a model of its own that hears and speaks, fetched on request.
  /** What there is of it on the phone: the JSON of a LiveFilesEvent. Later changes come as events. */
  liveState(): string
  /** Fetches it, or what is missing of it. `title` is what the phone's notification says. */
  liveGet(title: string): void
  livePause(): void
  liveDelete(): void
  /** Starts a conversation with these instructions; asks for the microphone if needed. */
  liveOpen(instructions: string): void
  /** Lets the model answer what was heard in this turn; `note`: what the app knows about it, or "". */
  liveReply(turn: number, note: string): void
  /** Says exactly this instead. Turn 0: without having been asked. */
  liveSay(turn: number, text: string): void
  liveSkip(turn: number): void
  /** Ends the person's sentence, or the coach's. */
  liveTap(): void
  liveClose(): void
  // The bigger language model: understands questions in all the app's languages, fetched on request too.
  /** The JSON of a ThinkFilesEvent. */
  thinkState(): string
  thinkGet(title: string): void
  thinkPause(): void
  thinkDelete(): void
  /** Loads it and teaches it. `lessons`: JSON, for each slot a list of texts: the system's, then by turns the person's and the model's. */
  thinkOpen(lessons: string): void
  /** Answers with ThinkEvents of this id. `grammar` (GBNF) holds the answer to a form; "" leaves it free. `most`: tokens. */
  thinkAsk(id: number, slot: number, text: string, grammar: string, most: number): void
  thinkStop(): void
  thinkClose(): void
  /** A short vibration: 'tick' | 'success' | 'warning'. */
  haptic(kind: string): void
  /** "1" when the app can look at machines and meals with the camera, else "". */
  lensReady(): string
  /**
   * Shows the camera behind the page, which has to be see-through, and starts looking. `mode` is
   * 'machine', 'meal' or 'picture' (only takes or chooses one); x, y and size are the square guide in CSS pixels of the page.
   */
  lensOpen(mode: string, x: number, y: number, size: number): void
  /** Takes the picture of a meal. The plate, `plateCm` wide, fills the guide. */
  lensShoot(plateCm: number, x: number, y: number, size: number): void
  /** Lets the person choose a picture from the phone. */
  lensPick(): void
  /** Estimates the last picture again. The plate's square, in shares of the picture's width. */
  lensMeasure(plateCm: number, left: number, top: number, size: number): void
  lensClose(): void
  /** "1" when photos of the body can be taken, else "". */
  bodyReady(): string
  /**
   * Leads through a front photo and one turn, on the camera behind the page (BodyEvents and
   * LensEvents 'state'). `name`: digits, for the files; `front` "1": the camera on the screen's side.
   */
  bodyOpen(name: string, heightCm: number, front: string): void
  /** Lets the person choose a photo or video of themselves, and looks at it. */
  bodyPick(name: string, heightCm: number): void
  bodyClose(): void
  /** Deletes one picture by its file name, or all with "". They are served at /body/<file>. */
  bodyDelete(file: string): void
  /** "1" when the phone can measure with ARCore, installed or not yet, else "". */
  rulerReady(): string
  /**
   * Shows ARCore's camera behind the page and measures the plate that fills the guide (CSS
   * pixels). `rimCm`: how far its rim is above the table. Answers with RulerEvents.
   */
  rulerOpen(x: number, y: number, size: number, rimCm: number): void
  rulerClose(): void
  /** Opens one of the pages Google's ARCore notice links to: 'arcore' or 'privacy'. */
  openLink(name: string): void
}

export type BodyView = 'front' | 'side' | 'back' | 'angle'
export type BodyStep = 'find' | 'front' | 'arms' | 'turn' | 'done' | 'reading'
export type BodyHint = 'nobody' | 'closer' | 'back' | 'centre' | 'face' | 'still' | 'arms' | 'turn' | 'ok'
/** What the camera for photos of the body tells the page, through window.onNativeLens. */
export type BodyEvent =
  | { type: 'state'; state: 'loading' | 'ready' | 'failed' | 'denied' | 'unreadable' | 'nobody' | 'cancelled'; on: string }
  | { type: 'body_step'; step: BodyStep; hint: BodyHint; part: number }
  /** A picture was kept; a later one of the same name replaces it. `box`: head, feet (shares of the height) and middle (of the width). */
  | { type: 'body_photo'; name: string; view: BodyView; ratio: number; box: number[] }
  /**
   * Widths in cm at 100 heights from the feet up, empty if they could not be read. After a turn
   * the mean over all directions, and `restless` says how badly the frames agree (−1: no turn).
   */
  | { type: 'body_done'; kind: 'turn' | BodyView; restless: number; body: number[]; middle: number[] }

/** What the coach's ears and language model tell the page, through window.onNativeCoach. */
export type CoachEvent =
  | { type: 'model'; state: 'ready' | 'failed'; ms: number }
  /** `text`: the actions, or "" when there was no answer. `sureness` 0..1. */
  | { type: 'answer'; id: number; text: string; sureness: number; ms: number }
  /** 'elsewhere': this language is not on the phone, but its speech service, which may use the internet, has it. */
  | { type: 'mic'; state: 'listening' | 'stopped' | 'denied' | 'failed' | 'elsewhere' }
  /** What was heard so far; `final` for the last one. */
  | { type: 'heard'; text: string; final: boolean }
  /** Everything there was to say has been said. */
  | { type: 'spoke' }

export type LiveState = 'loading' | 'listening' | 'hearing' | 'thinking' | 'speaking' | 'closed'
export interface LiveFilesEvent {
  type: 'live_files'
  state: 'impossible' | 'none' | 'loading' | 'checking' | 'paused' | 'ready'
  /** Bytes. `missing`: room that has to be freed first. */
  have: number; size: number; missing: number
  trouble: '' | 'network' | 'space' | 'wrong'
  /** The connection may cost money. */
  metered: boolean
}
export interface ThinkFilesEvent extends Omit<LiveFilesEvent, 'type'> { type: 'think_files' }
export type ThinkState = 'loading' | 'learning' | 'ready' | 'failed' | 'closed'
/** What the bigger language model tells the page, through window.onNativeThink. */
export type ThinkEvent =
  | ThinkFilesEvent
  /** `part`: how much has been learnt, 0..1. */
  | { type: 'think'; state: ThinkState; part: number }
  /** All of the answer so far. */
  | { type: 'think_text'; id: number; text: string }
  /** The whole answer, "" if there is none. Milliseconds to the first word and to the end. */
  | { type: 'think_done'; id: number; text: string; first: number; ms: number }

/** What the live voice tells the page, through window.onNativeLive. */
export type LiveEvent =
  | LiveFilesEvent
  | { type: 'live'; state: LiveState; turn: number }
  /** What the person said. The page has to answer with liveReply, liveSay or liveSkip. */
  | { type: 'live_heard'; turn: number; text: string }
  /** All the coach has said in this turn so far. */
  | { type: 'live_said'; turn: number; text: string }
  /** How loud the person and the coach are, about 16 times a second. */
  | { type: 'live_level'; mic: number; voice: number }
  /** Milliseconds to the first sound; seconds of speech made in one second. */
  | { type: 'live_pace'; first: number; pace: number }
  | { type: 'live_failed'; what: 'denied' | 'files' | 'model' | 'microphone' }

/** One thing the camera may be looking at: an id of data/equipment.json or data/foods.json. */
export interface LensMatch { id: string; confidence: number }

/** What ARCore tells the page, through window.onNativeLens too. `cm` and `steady` belong to 'ready'. */
export interface RulerEvent {
  type: 'ruler'
  /** 'move': the table is not found yet. 'flat': the phone is tilted. 'failed': no ARCore here, or declined. */
  state: 'starting' | 'move' | 'flat' | 'ready' | 'failed' | 'denied'
  cm: number
  steady: boolean
}

/** What the camera tells the page, through window.onNativeLens. */
export type LensEvent =
  /** `on`: the processor the model runs on, "NPU" or "CPU", once ready. */
  | { type: 'state'; state: 'loading' | 'ready' | 'denied' | 'failed' | 'unreadable'; on: string }
  /** Several a second while a machine is looked for. `known` is false when it is none of the list. */
  | { type: 'machines'; known: boolean; sure: boolean; matches: LensMatch[]; ms: number }
  /** The picture about to be estimated, as a data URL; `chosen` when it came from the phone's pictures. */
  | { type: 'photo'; photo: string; chosen: boolean }
  | MealEstimate

export interface MealEstimate {
  type: 'meal'
  /** False when the picture does not look like food. */
  known: boolean
  grams: number
  kcal: number
  protein: number
  carbs: number
  fat: number
  matches: LensMatch[]
  ms: number
}

export interface DeviceInfo {
  model: string
  chipset: string
  appVersion: string
}

export type Grade = 'on_target' | 'borderline' | 'fix'

/** A finished set as the camera coach recorded it. */
/** What the spotter should know before a heavy set (app/.../spot/SpotJson.kt). */
export interface SpotBook {
  /** 0 when it is not known; speeds are then only comparable with each other. */
  heightCm: number
  /** How many repetitions to stop before the last possible one. */
  reserve: number
  pounds: boolean
  /** By NativeExercise. */
  sets: Record<string, {
    lifts: SpotLift[]
    chosen: number
    /** Earlier sets after which the person said how many were left. */
    past: Array<{ speeds: Array<number | null>; left: number }>
  }>
}
export interface SpotLift {
  id: string
  name: string
  /** kg; 0 is no weight. */
  load: number
  step: number
  least: number
  reps: number
  /** What could be lifted once, calculated from earlier sets; 0 when not known. */
  best: number
}
/** What the spotter saw of a set. */
export interface SpotRecord {
  /** SpotLift.id, "" if there was no choice. */
  lift: string
  load: number
  goal: number
  reserve: number
  /** Whether the speeds are in real metres. */
  scaled: boolean
  /** m/s at which nothing is left. */
  limit: number
  /** The limit is this person's, not the usual one. */
  own: boolean
  /** It ended in a lift that did not go up. */
  failed: boolean
  /** m/s of each repetition's lift; null where it could not be read. */
  speeds: Array<number | null>
  /** Repetitions left after the last one: least, likely, most. Empty when there is no saying. */
  left: number[]
}

export interface SetRecord {
  exercise: string
  exerciseTitle: string
  /** Milliseconds since 1970 when the set ended. */
  finishedAt: number
  score: number
  goodReps: number
  verdict: string
  loweringSeconds: number
  liftingSeconds: number
  loweringWord: string
  liftingWord: string
  repWord: string
  works: string[]
  nextSteps: string[]
  notes: string[]
  checks: Array<{
    id: string
    title: string
    aim: string | null
    grade: Grade
    conclusion: string
    /** One per repetition. */
    values: string[]
    grades: Array<Grade | null>
    /** Joints this check is about, for pinning it on the figure. */
    joints: JointName[]
  }>
  reps: RepRecord[]
  /** Only in squats, deadlifts and shoulder presses. */
  spot?: SpotRecord
}

export interface RepRecord {
  number: number
  score: number
  correct: boolean
  durationMs: number
  faults: Array<{ id: string; message: string; joints: JointName[] }>
  /**
   * The movement as the camera saw it: frames of the 17 joints in the order of JOINTS, each
   * [x, y, confidence] with x and y as fractions of the upright camera picture (y down, never
   * mirrored). `tMs` counts from the repetition's first frame. Up to 60 frames.
   */
  frames: Array<{ tMs: number; points: number[][] }>
}

declare global {
  interface Window {
    GymNative?: GymNative
    /** Called by the Android app when it returns from the camera coach with a new set. */
    onNativeSet?: (json: string) => void
    /** Called with the JSON of a LensEvent while the camera is open. */
    onNativeLens?: (json: string) => void
    /** Called with the JSON of a CoachEvent during a guided workout. */
    onNativeCoach?: (json: string) => void
    /** Called with the JSON of a LiveEvent while the live voice is fetched or used. */
    onNativeLive?: (json: string) => void
    /** Called with the JSON of a ThinkEvent. */
    onNativeThink?: (json: string) => void
    /** Called for the phone's back button; return true if the interface handled it. */
    onNativeBack?: () => boolean
  }
}
