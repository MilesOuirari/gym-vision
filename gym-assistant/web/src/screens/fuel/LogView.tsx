import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useMemo, useRef, useState } from 'react'
import type { Food } from '../../contracts/nutrition'
import { FOODS, nutrientsOf, remaining } from '../../nutrition'
import type { LogEntry, MealSlot, Nutrients, Targets } from '../../nutrition'
import { dec, foodName, gramMax, gramStep, int, searchFoods, slotForHour } from './logic'
import { CountUp, EASE, Icon, Page, PageHeader, Sheet, useFuel } from './parts'

const GROUPS = ['protein', 'grain', 'vegetable', 'fruit', 'dairy', 'fat', 'legume', 'dish', 'snack', 'drink'] as const
const SLOTS: MealSlot[] = ['breakfast', 'lunch', 'dinner', 'snack']

function PortionSheet({ food, onClose, onAdd }: { food: Food | null; onClose: () => void; onAdd: (f: Food, grams: number, slot: MealSlot) => void }) {
  const { t, lang } = useFuel()
  const [grams, setGrams] = useState(0)
  const [slot, setSlot] = useState<MealSlot>(() => slotForHour(new Date().getHours()))
  const shown = useRef<Food | null>(null)
  if (food) shown.current = food
  const f = food ?? shown.current
  useEffect(() => {
    if (food) setGrams(food.portion.grams)
  }, [food])
  const n = useMemo(() => (f ? nutrientsOf(f, grams) : null), [f, grams])
  const step = f ? gramStep(f) : 5
  const max = f ? gramMax(f) : 500
  return (
    <Sheet open={!!food} onClose={onClose} title={f ? foodName(f, lang) : ''}>
      {f && n ? (
        <>
          <p className="fx-note">
            {t('perPortion', { kcal: int((f.per100g.kcal * f.portion.grams) / 100), label: f.portion.label })}
            {f.estimate ? ` · ${t('estimate')}` : ''}
          </p>
          <div className="fx-amount">
            <button type="button" className="fx-round" aria-label={`${t('amount')} −`} onClick={() => setGrams((g) => Math.max(step, g - step))}>
              <Icon name="minus" size={22} />
            </button>
            <div className="fx-num-box">
              <b className="fx-num">{int(grams)}</b>
              <span className="fx-unit">{t('g')}</span>
            </div>
            <button type="button" className="fx-round" aria-label={`${t('amount')} +`} onClick={() => setGrams((g) => Math.min(max, g + step))}>
              <Icon name="plus" size={22} />
            </button>
          </div>
          <input className="fx-range" type="range" min={step} max={max} step={step} value={Math.min(max, Math.max(step, grams))} style={{ ['--p' as string]: `${(Math.min(max, grams) / max) * 100}%` }} aria-label={t('amount')} onChange={(e) => setGrams(Number(e.target.value))} />
          <div className="fx-presets" role="group" aria-label={t('portion')}>
            {[0.5, 1, 1.5, 2].map((k) => (
              <button key={k} type="button" className="fx-chip" aria-pressed={Math.round(f.portion.grams * k) === grams} onClick={() => setGrams(Math.min(max, Math.max(step, Math.round((f.portion.grams * k) / step) * step)))}>
                <span className="fx-num">{dec(k)}×</span>
              </button>
            ))}
          </div>
          <dl className="fx-nut">
            <div>
              <dt>{t('kcal')}</dt>
              <dd className="fx-num">{int(n.kcal)}</dd>
            </div>
            <div>
              <dt>{t('protein')}</dt>
              <dd className="fx-num">{dec(n.protein)}</dd>
            </div>
            <div>
              <dt>{t('carbs')}</dt>
              <dd className="fx-num">{dec(n.carbs)}</dd>
            </div>
            <div>
              <dt>{t('fat')}</dt>
              <dd className="fx-num">{dec(n.fat)}</dd>
            </div>
          </dl>
          <div className="fx-field">
            <div className="fx-label">{t('addToMeal')}</div>
            <div className="fx-seg" style={{ gridTemplateColumns: 'repeat(4,1fr)' }} role="radiogroup" aria-label={t('addToMeal')}>
              {SLOTS.map((s) => (
                <button key={s} type="button" role="radio" aria-checked={slot === s} className="fx-opt is-tight" onClick={() => setSlot(s)}>
                  <span>{t(s)}</span>
                </button>
              ))}
            </div>
          </div>
          <button type="button" className="fx-pill is-primary fx-wide" onClick={() => onAdd(f, grams, slot)}>
            {t('addToLog')}
          </button>
        </>
      ) : null}
    </Sheet>
  )
}

function Left({ targets, totals }: { targets: Targets; totals: Nutrients }) {
  const { t } = useFuel()
  const r = remaining({ calories: targets.calories, protein: targets.protein, carbs: targets.carbs, fat: targets.fat, fibre: targets.fibre }, totals)
  const cell = (label: string, v: number, over: boolean, unit: string) => (
    <div className={over ? 'is-over' : ''}>
      <dt>{label}</dt>
      <dd className="fx-num">
        {over ? <Icon name="warn" size={13} className="fx-tri" /> : null}
        <CountUp value={Math.abs(v)} format={int} duration={0.5} />
        <small>
          {' '}
          {unit} {over ? t('over') : t('left')}
        </small>
      </dd>
    </div>
  )
  return (
    <section className="fx-leftbar" aria-label={t('leftToday')}>
      <h3 className="fx-label">{t('leftToday')}</h3>
      <dl>
        {cell(t('kcal'), r.kcal, r.over.kcal, '')}
        {cell(t('protein'), r.protein, r.over.protein, t('g'))}
        {cell(t('carbs'), r.carbs, r.over.carbs, t('g'))}
        {cell(t('fat'), r.fat, r.over.fat, t('g'))}
      </dl>
    </section>
  )
}

export function LogView({ entries, targets, totals, focus, onAdd, onRemove, onBack }: { entries: LogEntry[]; targets: Targets; totals: Nutrients; focus: boolean; onAdd: (f: Food, grams: number, slot: MealSlot) => void; onRemove: (index: number) => void; onBack: () => void }) {
  const { t, lang, reduce } = useFuel()
  const [q, setQ] = useState('')
  const [group, setGroup] = useState<string | null>(null)
  const [pick, setPick] = useState<Food | null>(null)
  const input = useRef<HTMLInputElement>(null)
  useEffect(() => {
    if (focus) input.current?.focus({ preventScroll: true })
  }, [focus])
  const searching = q.trim() !== '' || group !== null
  const results = useMemo(() => (searching ? searchFoods(FOODS, q, lang, group) : []), [searching, q, lang, group])
  return (
    <Page label={t('logTitle')}>
      <PageHeader title={t('logTitle')} onBack={onBack} />
      <div className="fx-scroll">
        <Left targets={targets} totals={totals} />
        <div className="fx-searchbox">
          <Icon name="search" size={20} />
          <input ref={input} type="search" enterKeyHint="search" placeholder={t('search')} aria-label={t('search')} value={q} onChange={(e) => setQ(e.target.value)} />
          {q ? (
            <button type="button" className="fx-clear" onClick={() => { setQ(''); input.current?.focus() }} aria-label={t('remove')}>
              <Icon name="x" size={18} />
            </button>
          ) : null}
        </div>
        <div className="fx-groups" role="group" aria-label={t('search')}>
          {GROUPS.map((g) => (
            <button key={g} type="button" className="fx-chip" aria-pressed={group === g} onClick={() => setGroup(group === g ? null : g)}>
              {t(`gr_${g}` as 'gr_protein')}
            </button>
          ))}
        </div>

        {searching ? (
          results.length === 0 ? (
            <p className="fx-empty-note" role="status">
              {t('noResults', { q })}
            </p>
          ) : (
            <ul className="fx-results">
              {results.map((f) => (
                <li key={f.id}>
                  <button type="button" onClick={() => setPick(f)}>
                    <span className="fx-item-t">
                      <b>{foodName(f, lang)}</b>
                      <small>
                        {f.portion.label} · <bdi className="fx-num">{int(f.portion.grams)} {t('g')}</bdi>
                      </small>
                    </span>
                    <em className="fx-num">
                      {int((f.per100g.kcal * f.portion.grams) / 100)} {t('kcal')}
                    </em>
                    <Icon name="plus" size={20} />
                  </button>
                </li>
              ))}
            </ul>
          )
        ) : (
          <section className="fx-logged" aria-label={t('loggedToday')}>
            <h3 className="fx-label">{t('loggedToday')}</h3>
            {entries.length === 0 ? (
              <p className="fx-empty-note">{t('nothingLogged')}</p>
            ) : (
              <ul>
                <AnimatePresence initial={false}>
                  {entries.map((e, i) => {
                    const f = FOODS.find((x) => x.id === e.foodId)
                    const name = f ? foodName(f, lang) : e.name
                    return (
                      <motion.li key={`${e.foodId}-${i}-${e.grams}`} layout={reduce ? false : 'position'} initial={reduce ? false : { opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={reduce ? { opacity: 0 } : { opacity: 0, x: -24, height: 0 }} transition={{ duration: reduce ? 0 : 0.24, ease: EASE }}>
                        <span className="fx-item-t">
                          <b>{name}</b>
                          <small>
                            {e.meal ? `${t(e.meal)} · ` : ''}
                            <bdi className="fx-num">{int(e.grams)} {t('g')}</bdi> · {t('protein')} {dec(e.protein)} {t('g')}
                          </small>
                        </span>
                        <em className="fx-num">
                          {int(e.kcal)} {t('kcal')}
                        </em>
                        <button type="button" className="fx-icon-btn" onClick={() => onRemove(i)} aria-label={t('removeEntry', { name })}>
                          <Icon name="x" size={20} />
                        </button>
                      </motion.li>
                    )
                  })}
                </AnimatePresence>
              </ul>
            )}
          </section>
        )}
      </div>
      <PortionSheet
        food={pick}
        onClose={() => setPick(null)}
        onAdd={(f, g, s) => {
          onAdd(f, g, s)
          setPick(null)
        }}
      />
    </Page>
  )
}
