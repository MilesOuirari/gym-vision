/** Vitamins and minerals: what the plan or the food log holds, against what the person needs. */
import { useMemo, useState } from 'react'
import type { Profile } from '../../../contracts/nutrition'
import { extraOf, itemsOf, needOf, REFERENCE, richIn, type Row, rows, totalsOf } from '../../../diet/micros'
import { useTaking } from '../../../diet/store'
import type { DKey } from '../../../diet/words'
import { FOODS } from '../../../nutrition'
import type { DayPlan } from '../../../nutrition'
import { type NutrientId, UNIT } from '../../../nutrition/nutrients'
import type { DayLog } from '../store'
import { foodName, int } from '../logic'
import { Bar, Icon, Page, PageHeader, Segmented, Sheet, useFuel } from '../parts'
import { useD } from './common'

export const amount = (n: number): string => (n >= 100 ? int(n) : n >= 10 ? String(Math.round(n)) : String(Math.round(n * 10) / 10))

/** The food of the days on which enough was logged to say anything. */
export function eatenItems(logs: Record<string, DayLog>): { items: { foodId: string; grams: number }[]; days: number } {
  const good = Object.keys(logs).sort().slice(-7).map((k) => logs[k].entries).filter((e) => e.reduce((a, y) => a + y.kcal, 0) >= 900)
  return { items: good.flat(), days: good.length }
}

const isMax = (r: Row): boolean => REFERENCE[r.id].kind === 'max'

export function useRows(profile: Profile, kcal: number, plan: DayPlan | null, logs: Record<string, DayLog>, from: 'plan' | 'eaten'): { list: Row[]; days: number } {
  const taking = useTaking()
  return useMemo(() => {
    const who = { sex: profile.sex, age: profile.age, kcal }
    if (from === 'plan') return { list: plan ? rows(totalsOf(itemsOf(plan)), who, 1, extraOf(taking)) : [], days: 1 }
    const e = eatenItems(logs)
    return { list: e.days ? rows(totalsOf(e.items), who, e.days, extraOf(taking)) : [], days: e.days }
  }, [profile, kcal, plan, logs, from, taking])
}

/** A small skyline: every nutrient one bar, full height is what is needed. */
export function Skyline({ list }: { list: Row[] }) {
  const wants = list.filter((r) => !isMax(r))
  return <span className="dt-sky" aria-hidden="true">{wants.map((r) => <i key={r.id} className={`is-${r.state}`}><u style={{ height: `${Math.min(1, r.share) * 100}%` }} /></i>)}</span>
}

function NutrientRow({ r, onOpen }: { r: Row; onOpen: () => void }) {
  const d = useD()
  const u = UNIT[r.id], max = isMax(r)
  return (
    <li>
      <button type="button" className={`dt-nrow is-${r.state}`} onClick={onOpen}>
        <span className="dt-nname">{(r.state === 'short' || r.state === 'over') && <Icon name="warn" size={15} className="fx-tri" />}{d(`n_${r.id}` as DKey)}</span>
        <Bar value={Math.min(1, r.share)} height={6} />
        <em className="fx-num"><b>{r.known === 0 ? '?' : amount(r.sum)}</b> {max ? '<' : '/'} {amount(r.need)} {u}</em>
      </button>
    </li>
  )
}

export function NutrientsView({ profile, kcal, plan, logs, onBack }: { profile: Profile; kcal: number; plan: DayPlan | null; logs: Record<string, DayLog>; onBack: () => void }) {
  const { lang, t } = useFuel()
  const d = useD()
  const days = useMemo(() => eatenItems(logs).days, [logs])
  const [from, setFrom] = useState<'plan' | 'eaten'>('plan')
  const { list } = useRows(profile, kcal, plan, logs, from)
  const [id, setId] = useState<NutrientId | null>(null)
  const wants = list.filter((r) => !isMax(r))
  const group = (f: (r: Row) => boolean): Row[] => list.filter(f).sort((a, b) => a.share - b.share)
  const groups: [DKey, Row[]][] = [
    ['v_short', group((r) => r.state === 'short')], ['v_limits', group(isMax)], ['v_unknown', group((r) => !isMax(r) && r.state === 'unknown')], ['v_ok', group((r) => r.state === 'enough')],
  ]
  const ref = id ? REFERENCE[id] : null
  const row = list.find((r) => r.id === id)
  const rich = useMemo(() => (id && ref?.kind !== 'max' ? richIn(id, profile.diet, profile.avoid, 6) : []), [id, ref, profile])
  const need = id ? needOf(id, { sex: profile.sex, age: profile.age, kcal }) : 0
  return (
    <Page label={d('v_title')}>
      <PageHeader title={d('v_title')} onBack={onBack} />
      <div className="fx-scroll">
        <Segmented label="" value={from} cols={2} options={[{ value: 'plan', label: d('v_plan') }, { value: 'eaten', label: days > 1 ? d('v_eaten', { n: days }) : d('v_eaten1') }]} onChange={setFrom} />
        {list.length === 0 ? <p className="fx-empty-note">{d('v_none')}</p> : (
          <>
            <div className="dt-vsum"><b>{d('v_covered', { n: wants.filter((r) => r.state === 'enough').length, m: wants.length })}</b><Skyline list={list} /></div>
            {groups.map(([k, g]) => g.length > 0 && (
              <section key={k} className="dt-block"><h3>{d(k)}</h3><ul>{g.map((r) => <NutrientRow key={r.id} r={r} onOpen={() => setId(r.id)} />)}</ul></section>
            ))}
          </>
        )}
        <p className="fx-disc">{d('v_note')}</p>
      </div>
      <Sheet open={!!id} onClose={() => setId(null)} title={id ? d(`n_${id}` as DKey) : ''}>
        {id && ref && (
          <div className="dt-sheet">
            {row && <p className="dt-big"><b className="fx-num">{row.known < 0.9 && row.known > 0 ? d('v_least', { n: amount(row.sum) }) : row.known === 0 ? '?' : amount(row.sum)}</b> {ref.kind === 'max' ? d('v_limit', { n: amount(need), u: UNIT[id] }) : d('v_of', { n: amount(need), u: UNIT[id] })}</p>}
            {row && row.known < 0.9 && <p className="fx-small">{id === 'vit_b7' ? d('v_biotin') : d('v_known', { n: Math.round(row.known * 100) })}</p>}
            <p>{ref.does[lang]}</p>
            {rich.length > 0 && rich[0].amount > 0 && (
              <>
                <h3>{d('v_rich')}</h3>
                <ul className="dt-rich">{rich.map((x) => { const f = FOODS.find((y) => y.id === x.id)!; return <li key={x.id}><span>{foodName(f, lang)}<small>{int(x.grams)} {t('g')}</small></span><Bar value={Math.min(1, x.amount / need)} height={6} /><em className="fx-num">{amount(x.amount)} {UNIT[id]}</em></li> })}</ul>
              </>
            )}
            {ref.upper !== null && ref.kind !== 'max' && <p className="fx-small">{d(ref.upperFrom === 'supplements' ? 'v_upper_supp' : 'v_upper', { n: amount(ref.upper), u: UNIT[id] })}</p>}
            <Sources list={ref.sources} />
          </div>
        )}
      </Sheet>
    </Page>
  )
}

export function Sources({ list }: { list: readonly { title: string; url: string }[] }) {
  const d = useD()
  if (!list.length) return null
  return <div className="dt-src"><h3>{d('v_sources')}</h3><ul>{list.map((s) => <li key={s.url} dir="ltr">{s.title}<small>{s.url.replace(/^https?:\/\/(www\.)?/, '').split('/')[0]}</small></li>)}</ul></div>
}
