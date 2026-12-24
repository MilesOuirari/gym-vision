/** The honest list: what works, what only fills a gap, what has little proof, and what to leave. */
import { useMemo, useState } from 'react'
import type { Profile } from '../../../contracts/nutrition'
import { itemsOf, type Row, SUPPLEMENTS, tooMuch } from '../../../diet/micros'
import { advise } from '../../../diet/advise'
import { type Diet, taking as store, useTaking } from '../../../diet/store'
import type { DKey } from '../../../diet/words'
import type { DayPlan } from '../../../nutrition'
import { type Supplement, UNIT } from '../../../nutrition/nutrients'
import { useToday } from '../../../person/use'
import { Icon, Page, PageHeader, Sheet, Stepper, useFuel } from '../parts'
import { useD } from './common'
import { amount, Sources } from './Nutrients'

const GRADES = ['works', 'lack', 'weak', 'avoid'] as const
const usual = (s: Supplement): number => { const m = /(\d+(?:[.,]\d+)?)/.exec(s.dose.en.replace(/(\d),(\d{3})/g, '$1$2')); return m ? Number(m[1].replace(',', '.')) : 0 }

export function SupplementsView({ profile, plan, list, diet, onBack }: { profile: Profile; plan: DayPlan | null; list: Row[]; diet: Diet | null; onBack: () => void }) {
  const { lang } = useFuel()
  const d = useD()
  const taking = useTaking()
  const { person, week } = useToday()
  const [id, setId] = useState<string | null>(null)
  const [draft, setDraft] = useState('')
  const advice = useMemo(() => advise({ profile, rows: list, strength: week.needs.some((f) => !f.startsWith('cardio') && f !== 'light'), long: person.minutes >= 75, month: new Date().getMonth() }), [profile, list, week, person])
  const over = useMemo(() => tooMuch(plan ? itemsOf(plan) : [], taking), [plan, taking])
  const s = SUPPLEMENTS.find((x) => x.id === id)
  const mine = taking.find((x) => x.id === id)
  const doctor = !!diet && diet.health.some((h) => h !== 'eating_disorder')
  const Item = ({ x, why }: { x: Supplement; why?: string }) => (
    <li>
      <button type="button" className={`dt-srow is-${x.grade}`} onClick={() => { setId(x.id); setDraft(String(taking.find((y) => y.id === x.id)?.amount ?? usual(x))) }}>
        <span><b>{x.name[lang]}</b><small>{why ?? x.what[lang]}</small></span>
        {taking.some((y) => y.id === x.id) ? <Icon name="check" size={18} /> : <Icon name="chevron" size={18} />}
      </button>
    </li>
  )
  return (
    <Page label={d('x_title')}>
      <PageHeader title={d('x_title')} sub={d('x_sub')} onBack={onBack} />
      <div className="fx-scroll">
        {over.map((o) => <p key={o.id} className="dt-note" role="alert"><Icon name="warn" size={18} className="fx-tri" /><span>{d('x_too_much', { name: d(`n_${o.id}` as DKey), n: amount(o.sum), m: amount(o.upper), u: UNIT[o.id] })}</span></p>)}
        {doctor && <p className="dt-note"><Icon name="warn" size={18} className="fx-tri" /><span>{d('x_doctor')}</span></p>}
        {advice.length > 0 && <section className="dt-block"><h3>{d('x_you')}</h3><ul>{advice.map((a) => { const x = SUPPLEMENTS.find((y) => y.id === a.id); return x ? <Item key={a.id} x={x} why={d(a.why)} /> : null })}</ul></section>}
        {GRADES.map((g) => <section key={g} className="dt-block"><h3>{d(`x_${g}`)}</h3><ul>{SUPPLEMENTS.filter((x) => x.grade === g).map((x) => <Item key={x.id} x={x} />)}</ul></section>)}
      </div>
      <Sheet open={!!s} onClose={() => setId(null)} title={s?.name[lang] ?? ''}>
        {s && (
          <div className="dt-sheet">
            <p className={`dt-grade is-${s.grade}`}><i /><i /><i /><span>{d(`x_${s.grade}`)}</span></p>
            <p>{s.what[lang]}</p>
            <dl>
              {s.dose[lang] && <><dt>{d('x_dose')}</dt><dd>{s.dose[lang]}</dd></>}
              {s.when[lang] && <><dt>{d('x_when')}</dt><dd>{s.when[lang]}</dd></>}
              {s.care[lang] && <><dt>{d('x_care')}</dt><dd>{s.care[lang]}</dd></>}
            </dl>
            {s.origin !== 'vegan' && <p className="fx-small">{d(s.origin === 'animal' ? 'x_animal' : 'x_both')}</p>}
            {s.grade !== 'avoid' && (
              <>
                <button type="button" role="switch" aria-checked={!!mine} className="dt-take" onClick={() => store.set((l) => (mine ? l.filter((y) => y.id !== s.id) : [...l, { id: s.id, amount: s.fills ? Number(draft) || usual(s) : 0 }]))}>
                  <span>{d('x_take')}</span><i aria-hidden="true"><u /></i>
                </button>
                {mine && s.fills && <Stepper label={d('x_amount')} unit={UNIT[s.fills]} draft={draft} onDraft={(v) => { setDraft(v); const n = Number(v.replace(',', '.')); if (v !== '' && n >= 0) store.set((l) => l.map((y) => (y.id === s.id ? { ...y, amount: n } : y))) }} min={0} max={Math.max(10, usual(s) * 5)} note={s.fills === 'vit_d' ? '\u200e1 µg = 40 IU' : undefined} step={usual(s) >= 100 ? 50 : usual(s) >= 20 ? 5 : 1} />}
              </>
            )}
            <Sources list={s.sources} />
          </div>
        )}
      </Sheet>
    </Page>
  )
}
