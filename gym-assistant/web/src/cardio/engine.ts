/** Leads a cardio session by the clock: what comes now, what comes next, and what is said when. */
import type { Line } from '../train/engine'
import { type CardioPlan, metOf, type Stretch } from './plan'

export type State = 'ready' | 'count' | 'going' | 'done'

export class Session {
  state: State = 'ready'
  paused = false
  at = 0
  /** Milliseconds into this stretch. */
  into = 0
  /** Milliseconds left of the count-in. */
  left = 0
  elapsed = 0
  readonly zones = [0, 0, 0, 0, 0]
  /** MET-seconds: what the energy is worked out from. */
  met = 0
  version = 0
  stretches: Stretch[]
  /** Made easier on the way because it was too hard. */
  eased = false
  private readonly out: (l: Line) => void

  constructor(readonly plan: CardioPlan, say: (l: Line) => void = () => {}) {
    this.out = say
    this.stretches = plan.stretches.map((s) => ({ ...s }))
  }

  get now(): Stretch { return this.stretches[this.at] }
  get next(): Stretch | undefined { return this.stretches[this.at + 1] }
  get secsLeft(): number { return Math.max(0, Math.ceil(this.now.secs - this.into / 1000)) }
  get total(): number { return this.stretches.reduce((a, s) => a + s.secs, 0) }
  /** Seconds from the start to now, by the plan. */
  get along(): number { return this.stretches.slice(0, this.at).reduce((a, s) => a + s.secs, 0) + this.into / 1000 }
  /** The hard stretch being done or coming, from 1, and how many. */
  get turn(): { n: number; of: number } {
    const work = this.stretches.map((s, i) => (s.part === 'work' ? i : -1)).filter((i) => i >= 0)
    const n = work.findIndex((i) => i >= this.at)
    return { n: n < 0 ? work.length : n + 1, of: work.length }
  }
  kcal(kg: number): number { return Math.round((this.met * kg) / 3600) }

  start(): void {
    if (this.state !== 'ready') return
    this.state = 'count'
    this.left = 3000
    this.say('say_3', undefined, true)
    this.version++
  }

  tick(ms: number): void {
    if (this.paused) return
    if (this.state === 'count') {
      const before = Math.ceil(this.left / 1000)
      this.left -= ms
      const now = Math.ceil(this.left / 1000)
      if (this.left <= 0) { this.state = 'going'; this.left = 0; this.announce() } else if (now !== before) { this.say(`say_${now}`, undefined, true); this.version++ }
      return
    }
    if (this.state !== 'going') return
    // A long step (the screen was off) may run over the end of several stretches.
    let rest = ms
    while (rest > 0 && this.state === 'going') {
      const s = this.now
      const step = Math.min(rest, s.secs * 1000 - this.into)
      this.count(s, step)
      rest -= step
      if (this.into >= s.secs * 1000 - 0.001) this.forward()
    }
  }

  private count(s: Stretch, ms: number): void {
    const before = Math.ceil(s.secs - this.into / 1000)
    this.into += ms
    this.elapsed += ms
    this.zones[s.zone - 1] += ms / 1000
    this.met += (metOf(this.plan.activity, s) * ms) / 1000
    const left = Math.ceil(s.secs - this.into / 1000)
    if (left === before) return
    this.version++
    if (left <= 3 && left > 0 && this.next) this.say(`say_${left}`, undefined, true)
    else if (left === 10 && s.secs >= 30 && this.next) this.say(s.part === 'work' ? 'c_ten_left' : 'c_get_ready', undefined, true)
    else if (s.secs >= 480 && left === Math.floor(s.secs / 2)) this.say('say_half', undefined, true)
    else if (s.secs >= 240 && s.part === 'work' && s.secs - left === 90) this.say(s.zone <= 2 ? 'c_talk_easy' : s.zone === 3 ? 'c_talk_some' : 'c_talk_hard')
  }

  private announce(): void {
    const s = this.now
    const { n, of } = this.turn
    if (s.move) this.say(s.part === 'warm' ? 'c_warm' : s.part === 'cool' ? 'c_cool' : 'c_move', { machine: `@${s.move}` })
    else if (s.part === 'work' && of > 1) this.say(n === of ? 'c_work_last' : 'c_work', { time: `~${s.secs}`, n, total: of })
    else this.say(`c_${s.part === 'work' ? 'steady' : s.part}`, { time: `~${s.secs}` })
    if (s.part === 'easy' && this.next?.move) this.say('c_then', { machine: `@${this.next.move}` })
    this.version++
  }

  private forward(): void {
    if (!this.next) { this.finish(); return }
    this.at++
    this.into = 0
    this.announce()
  }

  pause(on = !this.paused): void { if (this.state === 'going' || this.state === 'count') { this.paused = on; this.say(on ? 'c_paused' : 'say_go_on', undefined, true); this.version++ } }
  skip(): void { if (this.state === 'going') { this.paused = false; this.forward() } }

  /** Too hard: breathe now, and every hard stretch still to come is a quarter shorter and one zone easier. */
  ease(): void {
    if (this.state !== 'going') return
    this.eased = true
    this.stretches = this.stretches.map((s, i) => (i > this.at && s.part === 'work' ? { ...s, secs: Math.max(20, Math.round((s.secs * 0.75) / 5) * 5), zone: Math.max(2, s.zone - 1) as Stretch['zone'] } : s))
    this.say('c_eased')
    this.version++
    if (this.now.part === 'work' && this.now.zone > 2 && this.next) {
      const s = this.now
      s.secs = Math.max(1, Math.round(this.into / 1000))
      this.forward()
    }
  }

  finish(): void {
    if (this.state === 'done') return
    this.state = 'done'
    this.paused = false
    this.say(this.elapsed > 60_000 ? 'say_done' : 'say_done_nothing')
    this.version++
  }

  private say(key: string, vars?: Line['vars'], cue = false): void { this.out(vars ? { key, vars, cue } : { key, cue }) }
}
