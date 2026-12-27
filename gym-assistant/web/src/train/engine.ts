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
import { after, firstTry, grainOf, type Guess, guess, type Lifter, mostTries, PIN_KG, TEST_REPS, TEST_REST, type Try } from './finding'
import { type BodyPart, equipmentOf, firstLoad, isLift, isWeighted, machine, roundTo } from './machines'
import { ANYWHERE, type Around, choices, instead, neighbour, thing } from './things'

export type Stage = 'plan' | 'ready' | 'count' | 'set' | 'rest' | 'done' | 'unwell'
export type Feel = 'easy' | 'good' | 'hard'
/** Where a weight comes from, for "why this weight?". */
export type LoadWhy = 'found' | 'first' | 'last' | 'easy' | 'hard' | 'yours' | 'tired'
export type Role = 'warm' | 'main'

/** `reps`: repetitions, or seconds of a hold; per side where there are two. */
export interface SetDone { reps: number; load: number; feel?: Feel }
export interface Item {
  id: string
  role: Role
  sets: number
  /** Repetitions, or seconds. */
  reps: number
  /** Kilograms; 0 when there is no weight to choose. */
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
  /** The search for the weight, before the first working set. */
  find?: Finding
  /** The stack only has numbers: the weight is counted in them, PIN_KG for each. */
  pins?: boolean
  /** Fewer repetitions already once because it was too hard: next time the easier movement. */
  eased?: boolean
}

export interface Finding {
  tries: Try[]
  most: number
  /** Ended: the weight is found, or the person knew it. */
  over: boolean
  /** The working weight the test sets gave; null while looking, and when the person set it. */
  found: number | null
}

export interface Line { key: string; vars?: Record<string, string | number>; /** Weights in it are numbers on a stack. */ pins?: boolean; /** A short cue in the rhythm of the rep: dropped if it would come late. */ cue?: boolean; /** About a movement of the body, not a machine: some sentences differ. */ move?: boolean }

/** How long the figure takes for a repetition, and when it turns round; from the 3D demonstration. */
export interface Timing { repMs: number; peak: number; /** It starts by going down, so the way back is up. */ lowers?: boolean }

/** What is remembered about a machine from one workout to the next. */
export interface Memory { load: number; reps: number; pins?: boolean }

export const COUNT_MS = 3000
/** Time to change sides. */
export const SWITCH_MS = 6000
const REST_MIN = 15
/** A usual repetition of a movement of the body, before the figure has told its own. */
const REP_MS = 3700
const REST_MAX = 300
const SETUP_MS = 45_000
/** With less rest than this the coach does not also ask out loud how it was. */
const TALK_REST = 40

export interface Options {
  plan: ReadonlyArray<{ id: string; sets: number; reps: number; rest: number; role?: Role }>
  /** 'circuit': one set of each in turn, round after round. */
  style?: 'sets' | 'circuit'
  around?: Around
  memory?: Readonly<Record<string, Memory>>
  bodyKg?: number
  /** Who trains. With this, the weight of something new is looked for in test sets first. */
  lifter?: Lifter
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
  /** The second side of a one-sided set. */
  otherSide = false
  /** Done on the first side. */
  private first = 0
  private heldMs = 0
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
  private readonly lifter: Lifter | null
  /** "No" to something lighter means: with this weight, but fewer. */
  private keep = false
  private readonly circuit: boolean
  private around: Around
  private readonly memory: Readonly<Record<string, Memory>>
  private readonly out: (line: Line) => void

  constructor({ plan, memory = {}, bodyKg = 70, style = 'sets', around = ANYWHERE, lifter, say = () => {} }: Options) {
    this.circuit = style === 'circuit'
    this.around = around
    this.bodyKg = bodyKg
    this.lifter = lifter ?? null
    this.memory = memory
    this.out = say
    this.items = plan.map((p) => this.item(p.id, p.sets, p.reps, p.rest, p.role))
  }

  get now(): Item { return this.items[this.at] }
  /** The machine the person goes to next: the current one, or during the last rest the one after. */
  get next(): Item | null {
    if (this.stage !== 'rest') return this.now
    return this.items[this.upcoming()] ?? null
  }
  /** After this rest it is the turn of something else. */
  get changing(): boolean { return this.stage === 'rest' && this.next !== this.now }
  get phase(): Phase { return this.stage === 'set' || this.stage === 'count' ? 'set' : this.stage === 'rest' ? 'rest' : 'ready' }
  /** The set being done or coming up, from 1. */
  get setNo(): number { return Math.min(this.now.done.length + (this.stage === 'rest' && this.now.state === 'done' ? 0 : 1), this.now.sets) }
  /** Test sets are being done here. */
  get finding(): Finding | null { const f = this.now.find; return f && !f.over ? f : null }
  /** Repetitions (or seconds) of the set at hand. */
  get goal(): number { return this.finding ? TEST_REPS : this.now.reps }
  /** Which test set is being done, was just done or comes next, from 1. */
  get testNo(): number { const n = this.finding?.tries.length ?? 0; return this.asked === 'more' ? n : n + 1 }
  /** Everything worth keeping that has happened so far. */
  get progress(): number { return this.setsDone + this.items.filter((x) => x.find?.over).length }
  get timed(): boolean { return thing(this.now.id).unit === 'secs' }
  /** Rounds of a circuit: the one being done, and how many. Null when sets are done one after another. */
  get round(): { n: number; of: number } | null {
    if (!this.circuit) return null
    const main = this.items.filter((x) => x.role === 'main')
    const of = Math.max(1, ...main.map((x) => x.sets))
    const it = this.next ?? this.now
    return { n: it.role === 'warm' ? 1 : Math.min(of, it.done.length + 1), of }
  }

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
    // The weight of the next test set depends on the answer to the last one.
    if (this.asked === 'more') { this.left = 0; this.say('say_how_more'); this.changed(); return }
    if (this.stage === 'rest') {
      const to = this.upcoming()
      // A machine has to be walked to and set up. Movements of the body follow each other on the spot.
      if (to !== this.at) {
        if (thing(this.items[to].id).kind === 'machine') { this.arrive(to); return }
        this.at = to
        this.warned = false
      }
    }
    const hurts = this.sore.filter((p) => thing(this.now.id).loads.includes(p))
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
    this.heldMs = 0
    this.otherSide = false
    this.first = 0
    this.turned = false
    this.say('say_3', undefined, true)
    this.changed()
  }

  /** The set is over, after `reps` repetitions (what the figure has counted, unless said). */
  endSet(reps = this.rep): void {
    if (this.stage !== 'set' && this.stage !== 'count') return
    const it = this.now
    const t = thing(it.id)
    this.paused = false
    this.moment = 0
    this.heldMs = 0
    if (t.sides && !this.otherSide && this.stage === 'set' && reps > 0) { this.changeSides(reps); return }
    // What counts is what both sides managed.
    if (this.otherSide) reps = this.stage === 'count' || reps <= 0 ? this.first : Math.min(this.first, reps)
    this.otherSide = false
    if (reps <= 0) { this.stage = 'ready'; this.changed(); return }
    if (this.finding) { this.tested(reps); return }
    it.done.push({ reps, load: it.load })
    const last = it.done.length >= it.sets
    if (last) it.state = 'done'
    if (this.upcoming() < 0) { this.finish(); return }
    this.stage = 'rest'
    this.restMs = this.left = it.rest * 1000
    const talk = it.rest >= TALK_REST
    this.asked = it.role === 'main' ? 'effort' : 'none'
    if (it.role === 'warm') this.say('say_good')
    else if (last && !this.circuit) this.say('say_machine_done', { machine: `@${it.id}` })
    else this.say(reps >= it.reps ? 'say_set_done' : t.unit === 'secs' ? 'say_hold_short' : 'say_set_short', { n: reps })
    if (this.changing && t.kind === 'move') this.introduce()
    if (talk) {
      this.say('say_rest', { s: it.rest })
      if (this.asked === 'effort') this.say('say_how')
    }
    this.changed()
  }

  /** A test set is over: how much was left decides what comes next. */
  private tested(reps: number): void {
    this.finding?.tries.push({ reps, load: this.now.load, more: null })
    this.stage = 'rest'
    this.restMs = this.left = TEST_REST * 1000
    this.asked = 'more'
    this.say('say_how_more')
    this.changed()
  }

  /** The answer: this many more would have been possible. */
  more(n: number): void {
    const f = this.finding
    const last = f?.tries[f.tries.length - 1]
    if (!f || !last || !this.lifter || !Number.isFinite(n) || n < 0) return
    const it = this.now
    last.more = Math.min(20, n)
    this.asked = 'none'
    const next = after(f.tries, f.most, it.reps, this.lifter, this.grain(it))
    if (next.do === 'again') {
      this.load(next.load, 'first')
      this.sayLoad(next.way === 'up' ? 'say_test_up' : 'say_test_down')
      this.left = Math.max(this.left, 20_000)
    } else {
      f.over = true
      f.found = next.load
      this.load(next.load, 'found')
      it.fresh = next.do === 'found' && !next.sure
      // A hard test set has done some of the work already.
      if (it.sets > 2 && f.tries.filter((t) => (t.more ?? 9) < 8).length + Number(f.tries.length > 2) > 0) it.sets--
      if (next.do === 'least') {
        it.reps = Math.max(3, Math.min(it.reps, last.reps + Math.floor(last.more) - 1))
        this.stage = 'ready'
        this.asked = 'swap'
        this.keep = true
        this.sayLoad('say_least')
      } else {
        this.restMs = Math.max(it.rest * 1000, this.left)
        this.left = Math.max(this.left, it.rest * 1000)
        this.say('say_found', { load: it.load, reps: it.reps })
      }
    }
    if (this.stage === 'rest') this.restMs = Math.max(this.restMs, this.left)
    this.changed()
  }

  /** The person knows the weight already: no test sets. */
  known(): void {
    const f = this.finding
    if (!f || this.stage === 'set' || this.stage === 'count') return
    f.over = true
    this.now.why = 'yours'
    this.asked = this.stage === 'ready' ? 'weight' : 'none'
    this.say('say_you_know')
    this.changed()
  }

  /** The stack has numbers instead of kilograms, or it has them after all. */
  usePins(on: boolean): void {
    const it = this.now
    if (!isWeighted(it.id) || !!it.pins === on || it.done.length || it.find?.tries.length) return
    const g = grainOf(it.id, on)
    it.pins = on || undefined
    it.load = Math.max(g.least, Math.floor(it.load / g.step) * g.step)
    if (this.finding && this.stage === 'ready') this.sayFind()
    this.changed()
  }

  private sayFind(): void { this.say(machine(this.now.id).pair ? 'say_find_pair' : 'say_find', { load: this.now.load, n: TEST_REPS }) }
  private grain(it: Item): { step: number; least: number } { return grainOf(it.id, it.pins) }

  private changeSides(reps: number): void {
    this.first = reps
    this.otherSide = true
    this.stage = 'count'
    this.left = SWITCH_MS
    this.rep = 0
    this.turned = false
    this.say('say_other_side')
    this.changed()
  }

  /** Says what comes after the rest, with how to get into place the first time. */
  private introduce(): void {
    const next = this.next
    if (!next) return
    this.say('say_next_machine', { machine: `@${next.id}` })
    if (next.fresh && !next.done.length) this.say(`setup_${next.id}`)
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
      if (now <= 3) this.say(`say_${now}`, undefined, true)
      this.changed()
    }
  }

  /** Seconds count, the figure goes round at its own pace. */
  private holding(ms: number): void {
    const it = this.now
    this.moment = (this.moment + (ms * this.pace) / this.timing.repMs) % 1
    const before = Math.floor(this.heldMs / 1000)
    this.heldMs += ms
    const now = Math.floor(this.heldMs / 1000)
    this.left = Math.max(0, it.reps * 1000 - this.heldMs)
    if (now === before) return
    this.rep = Math.min(now, it.reps)
    if (this.rep >= it.reps) { this.endSet(it.reps); return }
    const left = it.reps - this.rep
    if (left <= 3) this.say(`say_${left}`, undefined, true)
    else if (left === 10 && it.reps >= 20) this.say('say_ten_left', undefined, true)
    else if (it.reps >= 40 && this.rep === Math.floor(it.reps / 2)) this.say('say_half', undefined, true)
    this.changed()
  }

  private move(ms: number): void {
    const it = this.now
    if (thing(it.id).unit === 'secs') { this.holding(ms); return }
    this.moment += (ms * this.pace) / this.timing.repMs
    if (!this.turned && this.moment >= this.timing.peak) {
      this.turned = true
      // Words for the first two repetitions; after that the numbers and the figure are enough.
      if (this.rep < 2) this.say(this.timing.lowers ? 'say_up' : 'say_back', undefined, true)
      this.changed()
    }
    if (this.moment < 1) return
    this.moment -= 1
    this.turned = false
    this.rep++
    this.changed()
    const goal = this.goal
    if (this.rep >= goal) { this.endSet(); return }
    const left = goal - this.rep
    this.say(left === 1 ? 'say_last_rep' : left === 3 && goal > 6 ? 'say_three_more' : 'say_n', { n: this.rep }, true)
  }

  private resting(ms: number): void {
    const before = this.left
    this.left -= ms
    const walk = this.changing && !!this.next && thing(this.next.id).kind === 'machine'
    if (before > 10_000 && this.left <= 10_000 && this.restMs > 14_000) {
      this.say(walk ? 'say_walk_over' : 'say_ten_seconds', { machine: `@${this.next?.id ?? ''}` })
      if (!walk && this.asked !== 'more') this.asked = 'none'
      this.changed()
    }
    if (this.left <= 0) {
      this.left = 0
      // Without the answer there is no next weight: it waits, without asking again and again.
      if (this.asked === 'more') return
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
    // What is said about a test set is the answer to the question, in whatever words.
    if (asked === 'more' && resting) {
      const n = a.do === 'reps' ? a.n : a.do === 'easier' ? 0 : a.do === 'no' ? 0 : a.do === 'good' ? 3.5 : a.do === 'harder' ? 10 : null
      if (n !== null) { this.more(n); return }
      if (a.do !== 'weight' && a.do !== 'weightBy') this.asked = 'more'
    }
    const keep = this.keep
    this.keep = false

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
        else if (asked === 'swap' && keep) this.say('say_fewer_instead', { n: it.reps })
        else if (asked === 'swap') this.leaveOut()
        return

      case 'easier':
        if (this.stage === 'set') {
          const done = this.rep
          const testing = !!this.finding
          this.endSetQuietly(done)
          // Too heavy in the middle of a test set: nothing was left. The answer is known.
          if (testing) { if (done > 0) this.more(0); else { this.ease(); this.stage = 'ready' } return }
          this.ease()
          return
        }
        this.feel('hard')
        if (resting && it.state !== 'todo') { this.say('say_noted_next_time'); return }
        this.ease()
        if (resting && asked === 'effort' && thing(it.id).unit === 'reps' && this.restMs >= TALK_REST * 1000) { this.asked = 'reps'; this.say('say_how_many') }
        return
      case 'harder': {
        this.feel('easy')
        if (resting && it.state !== 'todo') { this.say('say_noted_next_time'); return }
        if (!thing(it.id).step) { this.stretch(); return }
        // The first sets on a new machine look for the weight, so they may take a bigger step.
        const more = it.fresh && it.done.length <= 1 ? 1.25 : 1.1
        const m = this.grain(it)
        this.load(Math.max(it.load + m.step, roundTo(it.load * more, m.step)), 'easy')
        this.sayLoad(this.stage === 'set' ? 'say_heavier_next' : 'say_heavier')
        return
      }
      case 'good':
        this.feel('good')
        this.say(resting && it.state === 'todo' && thing(it.id).step ? 'say_good_stays' : 'say_good', { load: this.now.load })
        return
      case 'weight': this.ownLoad(a.n); return
      case 'weightBy': this.ownLoad(it.load + a.n); return

      case 'reps': {
        const secs = thing(it.id).unit === 'secs'
        const n = Math.min(secs ? 600 : 50, Math.round(a.n))
        if (n < 1) return
        const lastSet = it.done[it.done.length - 1]
        if (asked === 'reps' && lastSet) { lastSet.reps = n; this.say('say_reps_noted', { n }); return }
        // "I did 8" ends the set; "make it 8" while the count is at 4 is a wish for this set.
        if (this.stage === 'set' && !secs && n <= this.rep + 1) { this.endSet(n); return }
        it.reps = Math.min(secs ? 600 : 30, n)
        this.say(secs ? 'say_secs_now' : 'say_reps_now', { n: it.reps })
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
    if (!thing(it.id).step) { this.relax(); return }
    const m = this.grain(it)
    const lighter = Math.min(it.load - m.step, roundTo(it.load * (it.fresh ? 0.8 : 0.9), m.step))
    if (lighter < m.least) { it.reps = Math.max(5, it.reps - 2); this.say('say_fewer_instead', { n: it.reps }); return }
    this.load(lighter, 'hard')
    this.sayLoad('say_lighter')
  }

  /** Too hard, with nothing but the body: first a shorter set, then the easier movement. */
  private relax(): void {
    const it = this.now
    const t = thing(it.id)
    const down = neighbour(it.id, 'easier', this.around, this.sore, this.items.map((x) => x.id))
    const fewer = Math.max(t.unit === 'secs' ? 5 : 1, Math.round(it.reps * 0.75))
    if (down && (it.eased || fewer < t.range[0])) { this.replaceBy(down, 'say_easier_move'); return }
    it.reps = Math.min(it.reps, fewer)
    it.eased = true
    this.say(t.unit === 'secs' ? 'say_secs_now' : 'say_fewer', { n: it.reps })
  }

  /** Too easy: a longer set, and when that is at its end the harder movement. */
  private stretch(): void {
    const it = this.now
    const t = thing(it.id)
    const more = t.unit === 'secs' ? (it.reps < 15 ? it.reps + 2 : Math.round((it.reps * 1.25) / 5) * 5) : Math.max(it.reps + 1, Math.round(it.reps * 1.2))
    const up = more > t.range[1] ? neighbour(it.id, 'harder', this.around, this.sore, this.items.map((x) => x.id)) : null
    if (up && this.stage !== 'set') { this.replaceBy(up, 'say_harder_move'); return }
    it.reps = Math.min(more, Math.round(t.range[1] * 1.5))
    this.say(t.unit === 'secs' ? 'say_secs_now' : 'say_reps_now', { n: it.reps })
  }

  /** The sets still to do become another movement; what was done stays noted. */
  private replaceBy(id: string, key: string): void {
    const it = this.now
    const t = thing(id)
    const left = Math.max(1, it.sets - it.done.length)
    const fresh = this.item(id, left, key === 'say_harder_move' ? t.range[0] : Math.round((t.range[0] + t.range[1]) / 2), it.rest, it.role)
    if (it.done.length) { it.sets = it.done.length; it.state = 'done'; this.items.splice(this.at + 1, 0, fresh); if (this.stage !== 'rest') this.at++ }
    else this.items[this.at] = fresh
    this.say(key, { machine: `@${id}` })
    if (fresh.fresh) this.say(`setup_${id}`)
  }

  private ownLoad(kg: number): void {
    if (!thing(this.now.id).step) { this.say('say_no_weight'); return }
    if (!Number.isFinite(kg) || kg < 0 || kg > 500) { this.say('say_not_understood'); return }
    const it = this.now
    if (it.pins) kg = Math.max(PIN_KG, Math.round(kg / PIN_KG) * PIN_KG)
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

  private item(id: string, sets: number, reps: number, rest: number, role: Role = 'main'): Item {
    const known = this.memory[id]
    // For the body's own movements the plan has already looked at what was managed last time.
    if (!thing(id).step) return { id, role, sets, reps, load: 0, why: known ? 'last' : 'first', rest, done: [], state: 'todo', fresh: !known }
    const it: Item = { id, role, sets, reps: known?.reps ?? reps, load: known?.load ?? firstLoad(machine(id), this.bodyKg), why: known ? 'last' : 'first', rest, done: [], state: 'todo', fresh: !known }
    if (known?.pins) it.pins = true
    if (!known && this.lifter && role === 'main') {
      const g = this.guessed(id)
      it.load = firstTry(g, this.lifter, grainOf(id))
      it.find = { tries: [], most: mostTries(g), over: false, found: null }
    }
    return it
  }

  /** What to expect of somebody here, from the person and from what was found on other machines, today's too. */
  private guessed(id: string): Guess {
    const today = Object.fromEntries((this.items ?? []).filter((x) => x.find?.over && x.find.found && !x.fresh).map((x) => [x.id, { load: x.find!.found!, reps: x.reps, pins: x.pins }]))
    return guess(machine(id), this.lifter!, { ...this.memory, ...today })
  }

  /** What is done after this rest: the next set of the same, or in a circuit the next in turn. −1 when all is done. */
  private upcoming(): number {
    if (this.finding) return this.at
    if (!this.circuit) return this.now.state === 'todo' ? this.at : this.following()
    const n = this.items.length
    // One that is behind the others in rounds comes first, so that a movement put in later keeps the turn.
    for (let i = 1; i <= n; i++) { const j = (this.at + i) % n; if (this.items[j].state === 'todo') return j }
    return -1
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
    this.heldMs = 0
    this.otherSide = false
    this.left = 0
    this.doubt = null
    const it = this.now
    const t = thing(it.id)
    const f = this.finding
    if (f && !f.tries.length && !it.pins && this.lifter && it.why === 'first') {
      // Something found a few minutes ago may say more than what was known when the plan was made.
      const g = this.guessed(it.id)
      it.load = firstTry(g, this.lifter, this.grain(it))
      f.most = Math.min(f.most, mostTries(g))
    }
    this.asked = it.fresh && t.step ? 'weight' : 'none'
    this.say(greeting, { machine: `@${it.id}` })
    if (f && !f.tries.length) this.sayFind()
    else if (t.step) this.say(machine(it.id).pair ? 'say_plan_pair' : 'say_plan', { sets: it.sets, reps: it.reps, load: it.load })
    else if (it.fresh) this.say(`setup_${it.id}`)
    this.say(it.fresh && t.step && !f ? 'say_first_time' : 'say_when_ready')
    this.changed()
  }

  /** Closes the current machine and goes to the next one, or ends the workout. */
  private moveOn(state: Item['state']): void {
    this.now.state = setsOf(this.now).length ? 'done' : state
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

  private swap(wanted?: string): void {
    // Between machines it is the coming one that is not wanted.
    if (this.changing) { const to = this.upcoming(); if (to < 0) return; this.at = to }
    const it = this.now
    const other = wanted ?? instead(it.id, this.items.map((x) => x.id), this.sore, this.around)
    if (!other) { this.say('say_no_other'); this.moveOn('skipped'); return }
    const left = Math.max(1, it.sets - it.done.length)
    const fresh = this.item(other, left, setFor(it, other), it.rest, it.role)
    if (setsOf(it).length) { it.state = 'done'; this.items.splice(this.at + 1, 0, fresh); this.arrive(this.at + 1, 'say_instead') }
    else { this.items[this.at] = fresh; this.arrive(this.at, 'say_instead') }
  }

  /** The machine is taken: do the others first. False when that does not help. */
  private comeBackLater(asked = false): boolean {
    if (!asked && this.changing) { const to = this.upcoming(); if (to < 0) return false; this.at = to }
    const it = this.now
    if ((!asked && (it.waited || it.done.length)) || this.following() < 0) return false
    it.waited = true
    this.items.splice(this.at, 1)
    this.items.push(it)
    this.say('say_come_back', { machine: `@${it.id}` })
    this.arrive(this.at < this.items.length && this.now.state === 'todo' ? this.at : this.following())
    return true
  }

  // ---------------------------------------------------------------- choosing by hand

  /** The one that can be changed now: what is done next. */
  get target(): number { return this.changing ? this.upcoming() : this.at }
  private get open(): boolean { return this.stage === 'plan' || this.stage === 'ready' || this.stage === 'rest' }
  /** What could be done instead of an exercise of the plan, the best first. */
  choices(index: number): string[] {
    const it = this.items[index]
    return it ? choices(it.id, this.items.map((x) => x.id), this.sore, this.around) : []
  }
  /** Takes `id` instead: before the start anywhere in the plan, later for what comes next. */
  choose(index: number, id: string): void {
    const it = this.items[index]
    if (!this.open || !it || it.state !== 'todo' || this.items.some((x) => x.id === id)) return
    if (this.stage !== 'plan') { if (index === this.target) this.swap(id); return }
    this.items[index] = this.item(id, it.sets, setFor(it, id), it.rest, it.role)
    this.changed()
  }
  /** Whether something else could come first. */
  canWait(index: number): boolean {
    const it = this.items[index]
    return !!it && this.open && it.state === 'todo' && this.items.some((x, i) => x.state === 'todo' && x.role === it.role && (this.stage === 'plan' ? i > index : i !== index))
  }
  /** Does the others first. */
  later(index: number): void {
    if (!this.canWait(index)) return
    if (this.stage !== 'plan') { this.at = index; this.now.waited = true; this.comeBackLater(true); return }
    const [it] = this.items.splice(index, 1)
    this.items.push(it)
    this.changed()
  }
  canGo(index: number): boolean { return this.open && this.items.filter((x) => x.state === 'todo' && x.role === 'main').length > (this.items[index]?.role === 'main' ? 1 : 0) }
  drop(index: number): void {
    if (!this.canGo(index)) return
    if (this.stage === 'plan') { this.items.splice(index, 1); this.changed(); return }
    this.at = index
    this.leaveOut()
  }
  /** This is not there, or not wanted: it is not offered again. */
  avoid(id: string): void { this.around = { ...this.around, never: [...(this.around.never ?? []), equipmentOf(id)] }; this.changed() }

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
      if (x.state !== 'todo' || current || !thing(x.id).loads.includes(part)) return [x]
      const other = instead(x.id, this.items.map((y) => y.id), this.sore, this.around)
      return other ? [this.item(other, x.sets - x.done.length, setFor(x, other), x.rest, x.role)] : [{ ...x, state: x.done.length ? 'done' as const : 'skipped' as const }]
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
    const f = this.finding
    if (reps > 0) { if (f) f.tries.push({ reps, load: it.load, more: null }); else it.done.push({ reps, load: it.load, feel: 'hard' }) }
    this.moment = 0
    this.heldMs = 0
    this.otherSide = false
    this.paused = false
    this.asked = 'none'
    if (it.done.length >= it.sets) it.state = 'done'
    if (this.upcoming() < 0) { this.finish(); return }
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
      const t = thing(x.id)
      const machine = t.kind === 'machine'
      // Two test sets is what it takes more often than not.
      if (x.find && !x.find.over) ms += Math.max(0, Math.min(3, x.find.most) - x.find.tries.length) * (TEST_REST * 1000 + COUNT_MS + (TEST_REPS * this.timing.repMs) / this.pace)
      if (!x.done.length && machine) ms += SETUP_MS
      const once = t.unit === 'secs' ? x.reps * 1000 : (x.reps * (machine ? this.timing.repMs : REP_MS)) / this.pace
      ms += sets * ((t.sides ? 2 * once + SWITCH_MS : once) + COUNT_MS) + Math.max(0, machine ? sets - 1 : sets) * x.rest * 1000
    })
    const open = items.filter((x) => x.state === 'todo' && thing(x.id).kind === 'machine').length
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
    // One test set and then the working sets, a little less exact.
    if (!fits()) for (const x of open()) if (x.find && !x.find.over) x.find.most = Math.min(x.find.most, Math.max(1, x.find.tries.length))
    for (const most of [2, 1]) {
      if (fits()) break
      for (const x of open().reverse()) { if (!fits()) x.sets = Math.min(x.sets, Math.max(most, x.done.length + (x === this.now ? 1 : 0))) }
      if (most === 2) while (!fits() && open().length > 3) {
        const drop = open().reverse().find((x) => x !== this.now)
        if (!drop) break
        drop.state = drop.done.length ? 'done' : 'skipped'
      }
    }
    while (!fits() && open().length > 1) {
      const drop = open().reverse().find((x) => x !== this.now)
      if (!drop) break
      drop.state = drop.done.length ? 'done' : 'skipped'
    }
    this.say('say_time_shorter', { n: open().length, min: minutes })
  }

  private lighten(): void {
    this.items.forEach((x) => {
      if (x.state !== 'todo') return
      const { step } = thing(x.id)
      if (step) x.load = Math.min(x.load, roundTo(x.load * 0.85, step))
      else x.reps = Math.max(1, Math.round(x.reps * 0.8))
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
      case 'why': this.say(`why_${thing(it.id).job}`); return
      case 'weight': if (thing(it.id).step) this.say(`why_load_${it.why}`, { load: it.load }); else this.say('say_no_weight'); return
      case 'left': {
        const sets = this.now.sets - this.now.done.length
        const machines = this.items.filter((x) => x.state === 'todo' && x !== this.now).length
        const min = Math.max(1, Math.round(this.remaining() / 60_000))
        if (this.stage === 'set' && this.timed) this.say('say_left_secs', { n: this.now.reps - this.rep })
        else if (this.stage === 'set') this.say('say_left_reps', { n: this.now.reps - this.rep })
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
      if (!d) { if (it.find?.over && it.find.found) out[it.id] = keep(it, { load: it.find.found, reps: it.reps }); continue }
      const target = it.reps
      if (!thing(it.id).step) { if (it.role === 'main') out[it.id] = { load: 0, reps: nextSet(it) }; continue }
      const m = this.grain(it)
      if (d.feel === 'hard' || d.reps < target - 2) out[it.id] = keep(it, { load: it.load < d.load ? it.load : Math.max(m.least, Math.min(d.load - m.step, roundTo(d.load * 0.9, m.step))), reps: target })
      else if (d.feel === 'easy') out[it.id] = keep(it, { load: Math.max(d.load + m.step, roundTo(d.load * 1.1, m.step)), reps: target })
      else if (d.reps >= 12) out[it.id] = keep(it, { load: d.load + m.step, reps: Math.min(target, 10) })
      else out[it.id] = keep(it, { load: d.load, reps: Math.min(12, target + 1) })
    }
    return out
  }

  /** Weight times repetitions over the whole workout, kg. */
  get moved(): number { return this.items.reduce((sum, x) => sum + setsOf(x).reduce((s, d) => s + d.reps * d.load, 0), 0) }
  get setsDone(): number { return this.items.reduce((n, x) => n + setsOf(x).length, 0) }
  /** Repetitions and seconds of the main work, both sides counted. */
  get amount(): { reps: number; secs: number } {
    const out = { reps: 0, secs: 0 }
    for (const x of this.items) if (x.role === 'main') { const t = thing(x.id); for (const d of setsOf(x)) out[t.unit] += d.reps * (t.sides ? 2 : 1) }
    return out
  }

  // ----------------------------------------------------------------

  private say(key: string, vars?: Line['vars'], cue = false): void {
    const about = typeof vars?.machine === 'string' ? vars.machine.slice(1) : this.items.length ? this.now.id : ''
    const line: Line = vars ? { key, vars, cue } : { key, cue }
    if (vars && 'load' in vars && this.now?.pins) line.pins = true
    // "Set up the machine" does not fit a barbell either; easing off is about the weight, as with a machine.
    if (about && (thing(about).kind === 'move' || (isLift(about) && key !== 'say_tired' && key !== 'say_pain'))) line.move = true
    if (!cue) this.last = line
    this.out(line)
  }
  private changed(): void { this.version++ }
}

/** Everything lifted on it, the test sets first. */
export const setsOf = (it: Pick<Item, 'done' | 'find'>): SetDone[] => [...(it.find?.tries ?? []).map(({ reps, load }) => ({ reps, load })), ...it.done]

const keep = (it: Item, m: Memory): Memory => (it.pins ? { ...m, pins: true } : m)

/** A set of `other` that asks about as much as one of `it`. */
function setFor(it: Item, other: string): number {
  const a = thing(it.id), b = thing(other)
  if (a.unit === b.unit && a.kind === b.kind && a.kind === 'machine') return it.reps
  const share = Math.min(1, Math.max(0, (it.reps - a.range[0]) / Math.max(1, a.range[1] - a.range[0])))
  const n = b.range[0] + share * (b.range[1] - b.range[0]) * 0.8
  return b.unit === 'secs' ? Math.max(5, Math.round(n / 5) * 5) : Math.round(n)
}

/** The set to try next time: from the best of today and how the last one felt. */
export function nextSet(it: Pick<Item, 'id' | 'reps' | 'done'>): number {
  const t = thing(it.id)
  const best = Math.max(...it.done.map((d) => d.reps))
  const last = it.done[it.done.length - 1]
  const secs = t.unit === 'secs'
  const step = secs ? Math.max(2, Math.round(best * 0.1)) : 1
  const n = last.feel === 'hard' || last.reps < it.reps * 0.75 ? Math.round(best * 0.9) : last.feel === 'easy' ? best + step * 2 : best + step
  return Math.min(Math.round(t.range[1] * 1.5), Math.max(secs ? 3 : 1, n))
}
