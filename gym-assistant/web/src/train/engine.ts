/**
 * The guided workout. It keeps time, counts, and decides: which weight, how many, how long to
 * rest, what to do instead. It never guesses what a person said; it is handed actions (from the
 * language model, the keyword rules or a button) and checks each one.
 *
 * It cannot see the person. The figure sets the pace, and what was really done is what they say.
 *
 * What it wants said comes out as keys with values (words.ts has the sentences), so nothing here
 * depends on a language.
 */
import type { Action, Asked, Phase } from './actions'
import { type BodyPart, firstLoad, machine, roundTo, standIn } from './machines'

export type Stage = 'plan' | 'ready' | 'count' | 'set' | 'rest' | 'done' | 'unwell'
export type Feel = 'easy' | 'good' | 'hard'
/** Where a weight comes from, for "why this weight?". */
export type LoadWhy = 'first' | 'last' | 'easy' | 'hard' | 'yours' | 'tired'

export interface SetDone { reps: number; load: number; feel?: Feel }
export interface Item {
  id: string
  sets: number
  reps: number
  /** Kilograms. */
  load: number
  why: LoadWhy
  /** Seconds. */
  rest: number
  done: SetDone[]
  state: 'todo' | 'done' | 'skipped'
  /** Never used before: the weight is being found. */
  fresh: boolean
  /** Moved to the end once because it was taken. */
  waited?: boolean
}

export interface Line { key: string; vars?: Record<string, string | number>; /** A short cue in the rhythm of the rep: dropped if it would come late. */ cue?: boolean }

/** How long the figure takes for a repetition, and when it turns round; from the 3D demonstration. */
export interface Timing { repMs: number; peak: number }

/** What is remembered about a machine from one workout to the next. */
export interface Memory { load: number; reps: number }

export const COUNT_MS = 3000
const REST_MIN = 15
const REST_MAX = 300
const SETUP_MS = 45_000

export interface Options {
  plan: ReadonlyArray<{ id: string; sets: number; reps: number; rest: number }>
  memory?: Readonly<Record<string, Memory>>
  bodyKg?: number
  say?: (line: Line) => void
}

export class Workout {
  items: Item[]
  at = 0
  stage: Stage = 'plan'
  paused = false
  private held = false
  /** Repetitions finished in this set. */
  rep = 0
  /** Where the figure is in the repetition, 0..1. */
  moment = 0
  /** Milliseconds left of the count-in or the rest. */
  left = 0
  /** How long this rest is in all, ms. */
  restMs = 0
  pace = 1
  asked: Asked = 'none'
  sore: BodyPart[] = []
  /** Milliseconds until the person has to go; null if they did not say. */
  budget: number | null = null
  elapsed = 0
  /** A weight so far from the last one that it is asked about first. */
  doubt: number | null = null
  /** Grows with every change a screen has to show (not with the running clock). */
  version = 0
  last: Line | null = null

  private timing: Timing = { repMs: 3900, peak: 0.38 }
  private turned = false
  private warned = false
  private readonly bodyKg: number
  private readonly memory: Readonly<Record<string, Memory>>
  private readonly out: (line: Line) => void

  constructor({ plan, memory = {}, bodyKg = 70, say = () => {} }: Options) {
    this.bodyKg = bodyKg
    this.memory = memory
    this.out = say
    this.items = plan.map((p) => this.item(p.id, p.sets, p.reps, p.rest))
  }

  get now(): Item { return this.items[this.at] }
  /** The machine the person goes to next: the current one, or during the last rest the one after. */
  get next(): Item | null {
    if (this.stage !== 'rest' || this.now.state === 'todo') return this.now
    return this.items[this.following()] ?? null
  }
  get phase(): Phase { return this.stage === 'set' || this.stage === 'count' ? 'set' : this.stage === 'rest' ? 'rest' : 'ready' }
  /** The set being done or coming up, from 1. */
  get setNo(): number { return Math.min(this.now.done.length + (this.stage === 'rest' && this.now.state === 'done' ? 0 : 1), this.now.sets) }

  // ---------------------------------------------------------------- what the screen calls

  begin(): void {
    if (this.stage !== 'plan') return
    this.arrive(this.at, 'say_welcome')
  }

  setTiming(t: Timing): void { if (t.repMs > 500 && t.peak > 0.05 && t.peak < 0.95) this.timing = t }

  tick(ms: number): void {
    if (this.stage === 'plan' || this.stage === 'done' || this.stage === 'unwell') return
    this.elapsed += ms
    if (this.budget !== null) this.budget -= ms
    if (this.paused) return
    if (this.stage === 'count') this.countIn(ms)
    else if (this.stage === 'set') this.move(ms)
    else if (this.stage === 'rest') this.resting(ms)
  }

  /** Starts the count-in: "3, 2, 1, go". */
  go(): void {
    if (this.stage !== 'ready' && this.stage !== 'rest') return
    if (this.stage === 'rest' && this.now.state !== 'todo') { this.arrive(this.following()); return }
    const hurts = this.sore.filter((p) => machine(this.now.id).loads.includes(p))
    if (hurts.length) {
      // Going on where it hurt takes saying so twice; then it is the person's decision.
      if (!this.warned) { this.warned = true; this.stage = 'ready'; this.asked = 'swap'; this.say('say_swap_offer_part', { part: `#${hurts[0]}` }); this.changed(); return }
      this.sore = this.sore.filter((p) => !hurts.includes(p))
    }
    this.stage = 'count'
    this.asked = 'none'
    this.doubt = null
    this.paused = false
    this.left = COUNT_MS
    this.rep = 0
    this.moment = 0
    this.turned = false
    this.say('say_3', undefined, true)
    this.changed()
  }

  /** The set is over, after `reps` repetitions (what the figure has counted, unless said). */
  endSet(reps = this.rep): void {
    if (this.stage !== 'set' && this.stage !== 'count') return
    const it = this.now
    this.paused = false
    this.moment = 0
    if (reps <= 0) { this.stage = 'ready'; this.changed(); return }
    it.done.push({ reps, load: it.load })
    const last = it.done.length >= it.sets
    if (last) it.state = 'done'
    if (last && this.following() < 0) { this.finish(); return }
    this.stage = 'rest'
    this.restMs = this.left = it.rest * 1000
    this.asked = 'effort'
    if (last) this.say('say_machine_done', { machine: `@${it.id}` })
    else this.say(reps >= it.reps ? 'say_set_done' : 'say_set_short', { n: reps })
    this.say('say_rest', { s: it.rest })
    this.say('say_how')
    this.changed()
  }

  finish(): void {
    if (this.stage === 'done') return
    this.stage = 'done'
    this.paused = false
    this.asked = 'none'
    this.say(this.items.some((x) => x.done.length) ? 'say_done' : 'say_done_nothing')
    this.changed()
  }

  /** From the summary or the warning back into the workout; only ever by a button. */
  carryOn(): void {
    if (this.stage !== 'done' && this.stage !== 'unwell') return
    if (this.now.state !== 'todo') {
      const to = this.following()
      if (to < 0) return
      this.at = to
    }
    this.arrive(this.at)
  }

  /** Holds everything while the coach asks whether the person feels unwell; `release` when they do not. */
  hold(): void {
    if (!this.paused && this.stage !== 'ready') { this.paused = true; this.held = true }
    this.say('say_ask_unwell')
    this.changed()
  }
  release(): void {
    if (this.held && this.stage === 'rest') this.paused = false
    this.held = false
    this.changed()
  }

  /** Does what was said, in the order it was said. */
  act(actions: readonly Action[]): void {
    // Feeling unwell ends everything, whatever else was in the sentence.
    if (actions.some((a) => a.do === 'unwell')) { this.unwell(); return }
    const pain = actions.find((a) => a.do === 'pain')
    if (pain) {
      const at = this.at
      this.pain(pain.part, actions.some((a) => a.do === 'swap' || a.do === 'skip' || a.do === 'stop'))
      // The machine that hurt was finished and the next one, which spares the joint, is announced: that is the "something else".
      const moved = this.at !== at
      for (const a of actions) if ((!moved && (a.do === 'swap' || a.do === 'skip')) || a.do === 'stop' || a.do === 'time' || a.do === 'tired') this.one(a)
      return
    }
    for (const a of actions) this.one(a)
  }

  // ---------------------------------------------------------------- time

  private countIn(ms: number): void {
    const before = Math.ceil(this.left / 1000)
    this.left -= ms
    const now = Math.ceil(this.left / 1000)
    if (this.left <= 0) {
      this.stage = 'set'
      this.left = 0
      this.say('say_go', undefined, true)
      this.changed()
    } else if (now !== before) {
      this.say(`say_${now}`, undefined, true)
      this.changed()
    }
  }

  private move(ms: number): void {
    const it = this.now
    this.moment += (ms * this.pace) / this.timing.repMs
    if (!this.turned && this.moment >= this.timing.peak) {
      this.turned = true
      // Words for the first two repetitions; after that the numbers and the figure are enough.
      if (this.rep < 2) this.say('say_back', undefined, true)
      this.changed()
    }
    if (this.moment < 1) return
    this.moment -= 1
    this.turned = false
    this.rep++
    this.changed()
    if (this.rep >= it.reps) { this.endSet(); return }
    const left = it.reps - this.rep
    this.say(left === 1 ? 'say_last_rep' : left === 3 && it.reps > 6 ? 'say_three_more' : 'say_n', { n: this.rep }, true)
  }

  private resting(ms: number): void {
    const before = this.left
    this.left -= ms
    const ahead = this.now.state === 'todo'
    if (before > 10_000 && this.left <= 10_000) {
      this.say(ahead ? 'say_ten_seconds' : 'say_walk_over', { machine: `@${this.next?.id ?? ''}` })
      if (ahead) this.asked = 'none'
      this.changed()
    }
    if (this.left <= 0) {
      this.left = 0
      this.go()
    }
  }

  // ---------------------------------------------------------------- what can be said

  private one(a: Action): void {
    const it = this.now
    if (this.stage === 'plan' && a.do === 'resume') { this.begin(); return }
    if (this.stage === 'done' || this.stage === 'unwell') return
    const asked = this.asked
    const resting = this.stage === 'rest'
    // A question is answered by the next thing said, whatever that is, unless it was only a question back.
    if (a.do !== 'ask' && a.do !== 'repeat' && a.do !== 'none') {
      if (this.doubt !== null && a.do !== 'yes' && a.do !== 'weight') this.doubt = null
      this.asked = 'none'
    }
    this.changed()

    switch (a.do) {
      case 'none': this.say('say_not_understood'); return
      case 'repeat': if (this.last) this.out(this.last); return
      case 'yes':
        if (this.doubt !== null) { const kg = this.doubt; this.doubt = null; this.load(kg, 'yours'); this.sayLoad('say_load') }
        else if (asked === 'swap') this.swap()
        else if (this.stage === 'ready') this.go()
        return
      case 'no':
        if (this.doubt !== null) { this.doubt = null; this.sayLoad('say_load_stays') }
        else if (asked === 'swap') this.leaveOut()
        return

      case 'easier':
        if (this.stage === 'set') {
          const done = this.rep
          this.endSetQuietly(done)
          this.ease()
          return
        }
        this.feel('hard')
        if (resting && it.state !== 'todo') { this.say('say_noted_next_time'); return }
        this.ease()
        if (resting && asked === 'effort') { this.asked = 'reps'; this.say('say_how_many') }
        return
      case 'harder': {
        this.feel('easy')
        if (resting && it.state !== 'todo') { this.say('say_noted_next_time'); return }
        // The first sets on a new machine look for the weight, so they may take a bigger step.
        const more = it.fresh && it.done.length <= 1 ? 1.25 : 1.1
        const m = machine(it.id)
        this.load(Math.max(it.load + m.step, roundTo(it.load * more, m.step)), 'easy')
        this.sayLoad(this.stage === 'set' ? 'say_heavier_next' : 'say_heavier')
        return
      }
      case 'good':
        this.feel('good')
        this.say(resting && it.state === 'todo' ? 'say_good_stays' : 'say_good', { load: this.now.load })
        return
      case 'weight': this.ownLoad(a.n); return
      case 'weightBy': this.ownLoad(it.load + a.n); return

      case 'reps': {
        const n = Math.min(50, Math.round(a.n))
        if (n < 1) return
        const lastSet = it.done[it.done.length - 1]
        if (asked === 'reps' && lastSet) { lastSet.reps = n; this.say('say_reps_noted', { n }); return }
        // "I did 8" ends the set; "make it 8" while the count is at 4 is a wish for this set.
        if (this.stage === 'set' && n <= this.rep + 1) { this.endSet(n); return }
        it.reps = Math.min(30, n)
        this.say('say_reps_now', { n: it.reps })
        return
      }
      case 'sets': {
        it.sets = Math.min(6, Math.max(1, Math.round(a.n)))
        if (it.done.length >= it.sets) { this.closeMachine(); return }
        if (it.state === 'done') it.state = 'todo'
        this.say('say_sets_now', { n: it.sets })
        return
      }
      case 'slower': case 'faster': {
        this.pace = Math.min(1.5, Math.max(0.55, this.pace * (a.do === 'slower' ? 0.8 : 1.25)))
        this.say(a.do === 'slower' ? 'say_slower' : 'say_faster')
        return
      }
      case 'pause':
        if (this.stage === 'ready') { this.say('say_take_your_time'); return }
        this.paused = true
        this.say('say_paused')
        return
      case 'resume':
        if (this.paused) { this.paused = false; if (this.stage === 'set') this.say('say_go_on', undefined, true); return }
        if (this.stage === 'ready' || resting) this.go()
        return

      case 'rest': {
        const s = Math.min(REST_MAX, Math.max(REST_MIN, Math.round(a.n)))
        for (const x of this.items.slice(this.at)) x.rest = s
        if (resting) { this.restMs = this.left = s * 1000; this.paused = false }
        this.say('say_rest_now', { s })
        return
      }
      case 'restMore':
        if (resting) { this.left += 30_000; this.restMs = Math.max(this.restMs, this.left); this.paused = false; this.say('say_rest_more', { s: 30 }) }
        else if (this.stage === 'ready') this.say('say_take_your_time')
        else { it.rest = Math.min(REST_MAX, it.rest + 30); this.say('say_rest_now', { s: it.rest }) }
        return
      case 'restSkip':
        if (resting || this.stage === 'ready') this.go()
        else { it.rest = REST_MIN; this.say('say_rest_now', { s: it.rest }) }
        return

      case 'skip': this.leaveOut(); return
      case 'swap':
        if (a.why === 'taken' && this.comeBackLater()) return
        this.swap()
        return
      case 'time': this.shorten(a.n); return
      case 'tired': this.lighten(); return
      case 'stop': this.finish(); return
      case 'ask': this.answer(a.about); return
      case 'pain': this.pain(a.part); return
      case 'unwell': this.unwell(); return
    }
  }

  // ---------------------------------------------------------------- weights

  private load(kg: number, why: LoadWhy): void {
    this.now.load = Math.round(Math.min(500, Math.max(0, kg)) * 100) / 100
    this.now.why = why
  }

  private ease(): void {
    const it = this.now
    const m = machine(it.id)
    const lighter = Math.min(it.load - m.step, roundTo(it.load * (it.fresh ? 0.8 : 0.9), m.step))
    if (lighter < m.step) { it.reps = Math.max(5, it.reps - 2); this.say('say_fewer_instead', { n: it.reps }); return }
    this.load(lighter, 'hard')
    this.sayLoad('say_lighter')
  }

  private ownLoad(kg: number): void {
    if (!Number.isFinite(kg) || kg < 0 || kg > 500) { this.say('say_not_understood'); return }
    const it = this.now
    // A slip of the tongue or of the speech recognition can turn 15 into 50.
    const known = Math.max(it.load, ...it.done.map((d) => d.load))
    if (this.doubt !== kg && kg > known * 1.6 && kg - known >= 10 && it.why !== 'first') { this.askAbout(kg); return }
    if (this.doubt !== kg && kg > known * 3 && kg - known >= 20) { this.askAbout(kg); return }
    this.doubt = null
    this.load(kg, 'yours')
    this.sayLoad(this.stage === 'set' ? 'say_load_next' : 'say_load')
  }

  private askAbout(kg: number): void {
    this.doubt = kg
    this.asked = 'weight'
    this.say('say_really', { load: kg })
  }

  private sayLoad(key: string): void { this.say(key, { load: this.now.load }) }

  private feel(f: Feel): void {
    const d = this.now.done[this.now.done.length - 1]
    if (d && this.stage === 'rest') d.feel = f
  }

  // ---------------------------------------------------------------- the plan

  private item(id: string, sets: number, reps: number, rest: number): Item {
    const known = this.memory[id]
    return { id, sets, reps: known?.reps ?? reps, load: known?.load ?? firstLoad(machine(id), this.bodyKg), why: known ? 'last' : 'first', rest, done: [], state: 'todo', fresh: !known }
  }

  /** The next machine still to do, wherever it stands in the list; −1 when there is none. */
  private following(): number {
    const later = this.items.findIndex((x, i) => i > this.at && x.state === 'todo')
    return later >= 0 ? later : this.items.findIndex((x, i) => i !== this.at && x.state === 'todo')
  }

  private arrive(index: number, greeting = 'say_next_machine'): void {
    if (index < 0) { this.finish(); return }
    this.at = index
    this.stage = 'ready'
    this.paused = false
    this.rep = 0
    this.moment = 0
    this.left = 0
    this.doubt = null
    const it = this.now
    this.asked = it.fresh ? 'weight' : 'none'
    this.say(greeting, { machine: `@${it.id}` })
    this.say('say_plan', { sets: it.sets, reps: it.reps, load: it.load })
    this.say(it.fresh ? 'say_first_time' : 'say_when_ready')
    this.changed()
  }

  /** Closes the current machine and goes to the next one, or ends the workout. */
  private moveOn(state: Item['state']): void {
    this.now.state = this.now.done.length ? 'done' : state
    this.arrive(this.following())
  }

  private closeMachine(): void {
    this.now.state = 'done'
    if (this.following() < 0) this.finish()
    else if (this.stage !== 'rest') this.arrive(this.following())
  }

  private leaveOut(): void {
    this.say('say_skipped')
    this.moveOn('skipped')
  }

  private swap(): void {
    // Between machines it is the coming one that is not wanted.
    if (this.stage === 'rest' && this.now.state !== 'todo') { const to = this.following(); if (to < 0) return; this.at = to }
    const it = this.now
    const other = standIn(it.id, this.items.map((x) => x.id), this.sore)
    if (!other) { this.say('say_no_other'); this.moveOn('skipped'); return }
    const left = Math.max(1, it.sets - it.done.length)
    const fresh = this.item(other.id, left, it.reps, it.rest)
    if (it.done.length) { it.state = 'done'; this.items.splice(this.at + 1, 0, fresh); this.arrive(this.at + 1, 'say_instead') }
    else { this.items[this.at] = fresh; this.arrive(this.at, 'say_instead') }
  }

  /** The machine is taken: do the others first. False when that does not help. */
  private comeBackLater(): boolean {
    if (this.stage === 'rest' && this.now.state !== 'todo') { const to = this.following(); if (to < 0) return false; this.at = to }
    const it = this.now
    if (it.waited || it.done.length || this.following() < 0) return false
    it.waited = true
    this.items.splice(this.at, 1)
    this.items.push(it)
    this.say('say_come_back', { machine: `@${it.id}` })
    this.arrive(this.at < this.items.length && this.now.state === 'todo' ? this.at : this.following())
    return true
  }

  /** `decided`: what to do instead was said in the same breath, so it is not asked. */
  private pain(part: BodyPart, decided = false): void {
    if (this.stage === 'plan' || this.stage === 'done' || this.stage === 'unwell') { if (part !== 'other') this.spare(part); return }
    if (this.stage === 'set' || this.stage === 'count') this.endSetQuietly(this.rep)
    this.stage = 'ready'
    this.paused = false
    this.warned = false
    if (part !== 'other') this.spare(part)
    this.say('say_pain')
    if (decided && this.now.state === 'todo') { this.changed(); return }
    if (this.now.state === 'todo') { this.asked = 'swap'; this.say(part === 'other' ? 'say_swap_offer' : 'say_swap_offer_part', { part: `#${part}` }) }
    else this.arrive(this.following())
    this.changed()
  }

  /** Takes machines that load a sore joint out of what is still to come. */
  private spare(part: BodyPart): void {
    if (!this.sore.includes(part)) this.sore.push(part)
    this.items = this.items.flatMap((x, i) => {
      const current = i === this.at && this.stage !== 'plan'
      if (x.state !== 'todo' || current || !machine(x.id).loads.includes(part)) return [x]
      const other = standIn(x.id, this.items.map((y) => y.id), this.sore)
      return other ? [this.item(other.id, x.sets, x.reps, x.rest)] : [{ ...x, state: 'skipped' as const }]
    })
  }

  private unwell(): void {
    if (this.stage === 'set' || this.stage === 'count') this.endSetQuietly(this.rep)
    this.stage = 'unwell'
    this.paused = false
    this.asked = 'none'
    this.say('say_unwell')
    this.changed()
  }

  /** Ends the set without the usual talk, because something else has to be said. */
  private endSetQuietly(reps: number): void {
    const it = this.now
    if (reps > 0) it.done.push({ reps, load: it.load, feel: 'hard' })
    this.moment = 0
    this.paused = false
    this.asked = 'none'
    if (it.done.length >= it.sets) it.state = 'done'
    if (it.state === 'done' && this.following() < 0) { this.finish(); return }
    this.stage = 'rest'
    this.restMs = this.left = it.rest * 1000
    this.changed()
  }

  /** About how long the rest of the workout takes, ms. */
  remaining(items: readonly Item[] = this.items): number {
    let ms = this.stage === 'rest' ? this.left : 0
    items.forEach((x) => {
      if (x.state !== 'todo') return
      const sets = Math.max(0, x.sets - x.done.length)
      if (!x.done.length) ms += SETUP_MS
      ms += sets * ((x.reps * this.timing.repMs) / this.pace + COUNT_MS) + Math.max(0, sets - 1) * x.rest * 1000
    })
    const open = items.filter((x) => x.state === 'todo').length
    return ms + Math.max(0, open - 1) * 45_000
  }

  /** Makes the rest of the workout fit: shorter rests, then fewer sets, then fewer machines (the last ones first). */
  private shorten(minutes: number): void {
    if (minutes < 1) { this.finish(); return }
    this.budget = minutes * 60_000
    const fits = (): boolean => this.remaining() <= (this.budget ?? 0)
    if (fits()) { this.say('say_time_fits', { n: Math.ceil(this.remaining() / 60_000) }); return }
    const open = (): Item[] => this.items.filter((x) => x.state === 'todo')
    for (const x of open()) x.rest = Math.min(x.rest, 60)
    for (const most of [2, 1]) {
      if (fits()) break
      for (const x of open().reverse()) { if (!fits()) x.sets = Math.min(x.sets, Math.max(most, x.done.length + (x === this.now ? 1 : 0))) }
      if (most === 2) while (!fits() && open().length > 3) open().reverse()[0].state = 'skipped'
    }
    while (!fits() && open().length > 1) {
      const drop = open().reverse().find((x) => x !== this.now)
      if (!drop) break
      drop.state = 'skipped'
    }
    this.say('say_time_shorter', { n: open().length, min: minutes })
  }

  private lighten(): void {
    this.items.forEach((x) => {
      if (x.state !== 'todo') return
      const m = machine(x.id)
      x.load = Math.min(x.load, roundTo(x.load * 0.85, m.step))
      x.why = 'tired'
      x.sets = Math.max(1, x.done.length + (x === this.now && this.stage !== 'rest' ? 1 : 0), x.sets - 1)
      if (x.done.length >= x.sets) x.state = 'done'
    })
    this.say('say_tired', { load: this.now.load })
    if (this.now.state === 'done' && this.stage === 'ready') this.arrive(this.following())
    else if (this.stage === 'rest' && this.following() < 0 && this.now.state === 'done') this.finish()
  }

  // ---------------------------------------------------------------- questions

  private answer(about: Extract<Action, { do: 'ask' }>['about']): void {
    const it = this.next ?? this.now
    switch (about) {
      case 'muscles': this.say('say_muscles', { muscles: `*${it.id}` }); return
      case 'setup': this.say(`setup_${it.id}`); return
      case 'form': this.say(`form_${it.id}`); return
      case 'why': this.say(`why_${machine(it.id).job}`); return
      case 'weight': this.say(`why_load_${it.why}`, { load: it.load }); return
      case 'left': {
        const sets = this.now.sets - this.now.done.length
        const machines = this.items.filter((x) => x.state === 'todo' && x !== this.now).length
        const min = Math.max(1, Math.round(this.remaining() / 60_000))
        if (this.stage === 'set') this.say('say_left_reps', { n: this.now.reps - this.rep })
        else this.say('say_left', { sets, machines, min })
      }
    }
  }

  // ---------------------------------------------------------------- afterwards

  /** What to remember for next time: a little more when it went well, less when it was too much. */
  learned(): Record<string, Memory> {
    const out: Record<string, Memory> = {}
    for (const it of this.items) {
      const d = it.done[it.done.length - 1]
      if (!d) continue
      const m = machine(it.id)
      const target = it.reps
      if (d.feel === 'hard' || d.reps < target - 2) out[it.id] = { load: it.load < d.load ? it.load : Math.max(m.step, Math.min(d.load - m.step, roundTo(d.load * 0.9, m.step))), reps: target }
      else if (d.feel === 'easy') out[it.id] = { load: Math.max(d.load + m.step, roundTo(d.load * 1.1, m.step)), reps: target }
      else if (d.reps >= 12) out[it.id] = { load: d.load + m.step, reps: Math.min(target, 10) }
      else out[it.id] = { load: d.load, reps: Math.min(12, target + 1) }
    }
    return out
  }

  /** Weight times repetitions over the whole workout, kg. */
  get moved(): number { return this.items.reduce((sum, x) => sum + x.done.reduce((s, d) => s + d.reps * d.load, 0), 0) }
  get setsDone(): number { return this.items.reduce((n, x) => n + x.done.length, 0) }

  // ----------------------------------------------------------------

  private say(key: string, vars?: Line['vars'], cue = false): void {
    const line: Line = vars ? { key, vars, cue } : { key, cue }
    if (!cue) this.last = line
    this.out(line)
  }
  private changed(): void { this.version++ }
}
