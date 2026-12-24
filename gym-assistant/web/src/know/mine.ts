/** Answers from the person's own data, in finished sentences: a language model has no business with these numbers. */
import type { MuscleId } from '../contracts/body'
import type { Lang } from '../contracts/catalogue'
import { extraOf, itemsOf, REFERENCE, rows, totalsOf } from '../diet/micros'
import { clock } from '../diet/fasting'
import { diet, taking, weights } from '../diet/store'
import { dietDay } from '../diet/today'
import { type DKey, dietWords } from '../diet/words'
import { targets } from '../nutrition'
import { wayTo } from '../moves/ladders'
import { dayStart } from '../person/log'
import { todayNow } from '../person/use'
import { personWords } from '../person/words'
import { dateKey } from '../screens/fuel/logic'
import { eatenItems, load } from '../screens/fuel/store'
import { focusName, placeName, whyText } from '../screens/person/names'
import { heatOf } from '../session/build'
import { thing } from '../train/things'
import { machineName } from '../train/words'
import type { Answer } from './answer'
import type { Mine } from './query'
import { listed, speech } from './speech'

const int = (n: number): string => String(Math.round(n))
const one = (n: number): string => String(Math.round(n * 10) / 10)
const name = (id: string, lang: Lang): string => machineName(id, lang)
const own = (say: string, more: Partial<Answer> = {}): Answer => ({ say, facts: [say], items: [], ...more })
const join = (...xs: string[]): string => xs.filter(Boolean).join(' ')

/** What a day of food should be, with or without a programme; null while nothing is known. */
export function foodDay(lang: Lang, now = Date.now()): { kcal: number; protein: number; carbs: number; fat: number; line: string; x: ReturnType<typeof dietDay> } | null {
  const f = load()
  if (!f.profile) return null
  const d = diet.get()
  const t = todayNow()
  const x = d ? dietDay(d, f.profile, t, t.log, weights.get(), now) : null
  const plain = targets(f.profile)
  const n = x ? x.today : plain.ok ? { kcal: plain.value.calories, protein: plain.value.protein, carbs: plain.value.carbs, fat: plain.value.fat } : null
  if (!n) return null
  return { kcal: n.kcal, protein: n.protein, carbs: n.carbs, fat: n.fat, x, line: speech(lang)('f_day', { kcal: int(n.kcal), p: int(n.protein), c: int(n.carbs), f: int(n.fat) }) }
}

export function mine(what: Mine, lang: Lang, now = Date.now()): Answer {
  const s = speech(lang)
  const p = personWords(lang)
  const t = todayNow()
  const day = t.week.today
  const heat: Partial<Record<MuscleId, number>> = t.session ? heatOf(t.session.steps) : {}
  switch (what) {
    case 'today': case 'why': {
      const steps = t.session?.steps.filter((x) => x.role !== 'warm') ?? []
      const items = [...new Set(steps.map((x) => x.id))].slice(0, 4)
      const why = day.why.filter((w) => w.k !== 'done').map((w) => whyText(p, w, lang)).slice(0, 2).join(' ')
      if (day.status === 'done') return own(s('t_done', { n: int(day.done.reduce((a, e) => a + e.minutes, 0)) }))
      if (!day.focus || !day.place) return own(join(s('t_rest'), what === 'why' ? why : ''))
      const head = s('t_is', { focus: focusName(p, day.focus), n: int(t.lasts), place: placeName(p, day.place) })
      if (what === 'why') return own(join(why || head), { items, heat })
      if (t.cardio) return own(join(head, `${p(`act_${t.cardio.activity}`)}: ${p(`st_${t.cardio.style}`)}.`))
      if (!steps.length) return own(head, { heat })
      const a = steps[0]
      const secs = thing(a.id).unit === 'secs'
      const how = s(a.sets === 1 ? (secs ? 'sec1' : 'set1') : secs ? 'secs' : 'sets', { n: a.sets, r: a.reps })
      const rest = items.slice(1).map((id) => name(id, lang))
      return own(join(head, s('t_first', { x: name(a.id, lang), how }), rest.length ? s('t_then', { list: listed(rest, lang) }) : ''), { items, heat })
    }
    case 'last': {
      const e = t.log[0]
      if (!e) return own(s('l_none'))
      const ago = Math.round((dayStart(e.at) - dayStart(now)) / 86_400_000)
      const when = new Intl.RelativeTimeFormat(lang === 'ar' ? 'ar-u-nu-latn' : lang, { numeric: 'auto' }).format(ago, 'day')
      const ids = [...new Set(e.items.map((x) => x.id))].slice(0, 4)
      return own(s('l_did', { when: when.charAt(0).toUpperCase() + when.slice(1), n: int(e.minutes), list: ids.length ? `${listed(ids.map((id) => name(id, lang)), lang)}.` : '' }).trim(), { items: ids, heat: heatOf(e.items.map((x) => ({ id: x.id, sets: x.sets.length }))) })
    }
    case 'week': {
      const days = t.week.days.filter((d) => d.focus)
      const next = days.find((d) => d.status === 'today' || d.status === 'plan')
      const label = next ? new Intl.DateTimeFormat(lang, { weekday: 'long' }).format(next.at) : ''
      return own(join(s('w_done', { n: days.filter((d) => d.status === 'done').length, all: days.length }), next ? s('w_next', { day: label, focus: focusName(p, next.focus) }) : ''), { go: '/week' })
    }
    case 'goal': {
      const d = t.person
      const g = diet.get()
      const ws = weights.get()
      const kg = g ? s('g_kg', { now: one(ws.length ? ws[ws.length - 1].kg : g.startKg), goal: one(g.goalKg) }) : ''
      if (!d.skill) return own(join(s('g_aim', { list: listed(d.aims.map((a) => p(`aim_${a}`)), lang) }), kg))
      const all = wayTo(d.skill, new Set())
      const left = wayTo(d.skill, new Set(d.passed))
      return own(join(left.length ? s('g_skill', { name: name(d.skill, lang), n: all.length - left.length, all: all.length, next: name(left[0], lang) }) : s('g_there', { name: name(d.skill, lang) }), kg), { items: left.length ? [left[0], d.skill] : [d.skill] })
    }
    case 'food': {
      const f = foodDay(lang, now)
      if (!f) return own(s('f_none'), { go: '/fuel' })
      const eaten = (load().logs[dateKey(new Date(now))]?.entries ?? []).reduce((a, e) => a + e.kcal, 0)
      const left = f.kcal - eaten
      const x = f.x
      const d = dietWords(lang)
      return own(join(
        f.line,
        eaten > 0 ? s(left >= 0 ? 'f_left' : 'f_over', { n: int(eaten), left: int(left), over: int(-left) }) : '',
        x && x.diet.pattern !== 'none' && x.diet.pattern !== 'five_two' ? s('f_window', { a: clock(x.window.open), b: clock(x.window.close) }) : '',
        x ? s('f_meals', { list: listed(x.meals.map((m) => clock(m.at)), lang) }) : '',
        ...(x?.asks.slice(0, 1).map((a) => d(`ask_${a}`)) ?? []),
      ), { go: '/fuel' })
    }
    case 'vitamins': {
      const f = load()
      const need = foodDay(lang, now)
      const e = eatenItems(f.logs)
      if (!f.profile || !need || !(e.days || f.plan)) return own(s('f_none'), { go: '/fuel' })
      const items = e.days ? e.items : itemsOf(f.plan!)
      const list = rows(totalsOf(items), { sex: f.profile.sex, age: f.profile.age, kcal: need.kcal }, e.days || 1, extraOf(taking.get())).filter((r) => REFERENCE[r.id].kind !== 'max' && r.state !== 'unknown')
      const low = list.filter((r) => r.state === 'short').sort((a, b) => a.share - b.share).slice(0, 5)
      const d = dietWords(lang)
      return own(join(s(e.days ? 'v_eaten' : 'v_plan', { n: list.length - list.filter((r) => r.state === 'short').length, all: list.length }), low.length ? s('v_low', { list: listed(low.map((r) => d(`n_${r.id}` as DKey)), lang) }) : ''), { go: '/fuel' })
    }
  }
}
