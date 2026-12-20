import { AnimatePresence, motion } from 'motion/react'
import { useState } from 'react'
import type { Profile } from '../../contracts/nutrition'
import { checkProfile, LIMITS } from '../../nutrition'
import type { Region } from '../../nutrition'
import { Chips, Choice, EASE, Icon, Segmented, Stepper, useFuel } from './parts'

interface Draft {
  sex: Profile['sex']
  age: string
  heightCm: string
  weightKg: string
  bodyFat: string | null
  activity: Profile['activity']
  trainingDays: number
  goal: Profile['goal']
  pace: Profile['pace']
  diet: Profile['diet']
  avoid: string[]
  mealsPerDay: 3 | 4 | 5
  region: Region
}

const STEP_FIELDS: string[][] = [['sex', 'age', 'heightCm', 'weightKg'], ['activity', 'trainingDays'], ['goal', 'pace'], ['diet', 'avoid', 'mealsPerDay']]
const AVOID = ['pork', 'fish', 'shellfish', 'dairy', 'egg', 'gluten', 'nuts', 'peanut', 'sesame', 'soy'] as const

export function draftFrom(p: Profile | null, region: Region): Draft {
  return {
    sex: p?.sex ?? 'male',
    age: String(p?.age ?? 30),
    heightCm: String(p?.heightCm ?? 175),
    weightKg: String(p?.weightKg ?? 75),
    bodyFat: p?.bodyFatPercent !== undefined ? String(p.bodyFatPercent) : null,
    activity: p?.activity ?? 'light',
    trainingDays: p?.trainingDays ?? 3,
    goal: p?.goal ?? 'maintain',
    pace: p?.pace ?? 'normal',
    diet: p?.diet ?? 'none',
    avoid: p?.avoid ?? [],
    mealsPerDay: p?.mealsPerDay ?? 4,
    region,
  }
}

/** A profile from the draft. Empty or non-numeric boxes become NaN so the engine explains them. */
export function profileFromDraft(d: Draft): Profile {
  const n = (s: string) => (s.trim() === '' ? NaN : Number(s.replace(',', '.')))
  const p: Profile = {
    sex: d.sex,
    age: n(d.age),
    heightCm: n(d.heightCm),
    weightKg: n(d.weightKg),
    activity: d.activity,
    trainingDays: d.trainingDays,
    goal: d.goal,
    pace: d.pace,
    diet: d.diet,
    avoid: d.avoid,
    mealsPerDay: d.mealsPerDay,
  }
  if (d.bodyFat !== null && d.bodyFat.trim() !== '' && Number.isFinite(n(d.bodyFat))) p.bodyFatPercent = n(d.bodyFat)
  return p
}

export function errorsByField(p: Profile): Record<string, string> {
  const r = checkProfile(p)
  const out: Record<string, string> = {}
  if (!r.ok) for (const e of r.errors) if (!out[e.field]) out[e.field] = e.message
  return out
}

export function Setup({ initial, region, editing, onDone, onCancel }: { initial: Profile | null; region: Region; editing: boolean; onDone: (p: Profile, r: Region) => void; onCancel: () => void }) {
  const { t, reduce, rtl } = useFuel()
  const [d, setD] = useState<Draft>(() => draftFrom(initial, region))
  const [step, setStep] = useState(0)
  const [dir, setDir] = useState(1)
  const [errs, setErrs] = useState<Record<string, string>>({})
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => {
    setD((x) => ({ ...x, [k]: v }))
    setErrs((e) => {
      if (!(k in e) && !(k === 'bodyFat')) return e
      const { [k]: _gone, ...rest } = e
      return rest
    })
  }
  const last = step === STEP_FIELDS.length - 1
  const go = (to: number) => {
    setDir(to > step ? 1 : -1)
    setStep(to)
  }
  const next = () => {
    const all = errorsByField(profileFromDraft(d))
    const mine = Object.fromEntries(Object.entries(all).filter(([k]) => STEP_FIELDS[step].includes(k)))
    if (Object.keys(mine).length > 0) {
      setErrs(all)
      return
    }
    if (!last) return go(step + 1)
    if (Object.keys(all).length > 0) {
      setErrs(all)
      const bad = STEP_FIELDS.findIndex((fs) => fs.some((f) => all[f]))
      if (bad >= 0) go(bad)
      return
    }
    onDone(profileFromDraft(d), d.region)
  }
  const titles = [t('s1'), t('s2'), t('s3'), t('s4')]
  const subs = [t('s1sub'), t('s2sub'), t('s3sub'), t('s4sub')]
  const x = (rtl ? -1 : 1) * 36 * dir
  const stepErrorHere = STEP_FIELDS[step].some((f) => errs[f])

  return (
    <div className="fx-setup">
      <header className="fx-su-h">
        <div className="fx-su-top">
          <span className="fx-label">{t('stepOf', { a: step + 1, b: STEP_FIELDS.length })}</span>
          {editing ? (
            <button type="button" className="fx-icon-btn" onClick={onCancel} aria-label={t('close')}>
              <Icon name="x" />
            </button>
          ) : null}
        </div>
        <div className="fx-prog" role="progressbar" aria-valuemin={1} aria-valuemax={STEP_FIELDS.length} aria-valuenow={step + 1}>
          {STEP_FIELDS.map((_, i) => (
            <span key={i}>
              <motion.i initial={false} animate={{ scaleX: i <= step ? 1 : 0 }} transition={reduce ? { duration: 0 } : { duration: 0.38, ease: EASE }} />
            </span>
          ))}
        </div>
        <h1 className="fx-num">{titles[step]}</h1>
        <p>{subs[step]}</p>
      </header>

      <div className="fx-su-body">
        <AnimatePresence mode="wait" initial={false} custom={x}>
          <motion.div key={step} className="fx-su-step" initial={reduce ? { opacity: 0 } : { opacity: 0, x }} animate={{ opacity: 1, x: 0 }} exit={reduce ? { opacity: 0 } : { opacity: 0, x: -x }} transition={{ duration: reduce ? 0 : 0.24, ease: EASE }}>
            {step === 0 ? (
              <>
                <Segmented label={t('sex')} value={d.sex} cols={2} options={[{ value: 'male', label: t('male') }, { value: 'female', label: t('female') }]} onChange={(v) => set('sex', v)} />
                <Stepper label={t('age')} unit={t('years')} draft={d.age} onDraft={(s) => set('age', s)} min={LIMITS.age.min} max={80} step={1} error={errs.age} />
                <Stepper label={t('height')} unit={t('cm')} draft={d.heightCm} onDraft={(s) => set('heightCm', s)} min={140} max={210} step={1} error={errs.heightCm} />
                <Stepper label={t('weight')} unit={t('kg')} draft={d.weightKg} onDraft={(s) => set('weightKg', s)} min={40} max={160} step={0.5} decimals={1} error={errs.weightKg} />
                {d.bodyFat === null ? (
                  <div className="fx-field">
                    <div className="fx-label">{t('bodyFat')}</div>
                    <p className="fx-note">{t('bodyFatNote')}</p>
                    <button type="button" className="fx-pill is-ghost" onClick={() => set('bodyFat', '20')}>
                      {t('addBodyFat')}
                    </button>
                  </div>
                ) : (
                  <>
                    <Stepper label={t('bodyFat')} unit="%" draft={d.bodyFat} onDraft={(s) => set('bodyFat', s)} min={LIMITS.bodyFatPercent.min} max={LIMITS.bodyFatPercent.max} step={1} note={t('bodyFatNote')} />
                    <button type="button" className="fx-link" onClick={() => set('bodyFat', null)}>
                      {t('skipBodyFat')}
                    </button>
                  </>
                )}
              </>
            ) : null}
            {step === 1 ? (
              <>
                <Choice
                  label={t('activity')}
                  value={d.activity}
                  options={(['sedentary', 'light', 'moderate', 'active', 'very_active'] as const).map((a) => ({ value: a, label: t(`act_${a}` as 'act_light'), hint: t(`act_${a}_d` as 'act_light_d') }))}
                  onChange={(v) => set('activity', v)}
                />
                <div className="fx-field">
                  <div className="fx-label">{t('trainDays')}</div>
                  <div className="fx-days" role="radiogroup" aria-label={t('trainDays')}>
                    {[0, 1, 2, 3, 4, 5, 6, 7].map((n) => (
                      <button key={n} type="button" role="radio" aria-checked={d.trainingDays === n} className="fx-day fx-num" onClick={() => set('trainingDays', n)}>
                        {n}
                      </button>
                    ))}
                  </div>
                </div>
              </>
            ) : null}
            {step === 2 ? (
              <>
                <Choice
                  label={t('goal')}
                  value={d.goal}
                  options={(['lose_fat', 'maintain', 'build_muscle'] as const).map((g) => ({ value: g, label: t(`goal_${g}` as 'goal_maintain'), hint: t(`goal_${g}_d` as 'goal_maintain_d') }))}
                  onChange={(v) => set('goal', v)}
                />
                {d.goal !== 'maintain' ? (
                  <Segmented label={t('pace')} value={d.pace} cols={3} options={(['slow', 'normal', 'fast'] as const).map((p) => ({ value: p, label: t(`pace_${p}` as 'pace_slow') }))} onChange={(v) => set('pace', v)} />
                ) : null}
                {d.goal !== 'maintain' ? <p className="fx-note">{t('paceNote')}</p> : null}
              </>
            ) : null}
            {step === 3 ? (
              <>
                <Segmented label={t('diet')} value={d.diet} cols={2} options={(['none', 'vegetarian', 'vegan', 'halal', 'pescatarian'] as const).map((x2) => ({ value: x2, label: t(`diet_${x2}` as 'diet_none') }))} onChange={(v) => set('diet', v)} />
                <Chips label={t('avoid')} note={t('avoidNote')} value={d.avoid} options={AVOID.map((a) => ({ value: a, label: t(`av_${a}` as 'av_pork') }))} onToggle={(v) => set('avoid', d.avoid.includes(v) ? d.avoid.filter((x2) => x2 !== v) : [...d.avoid, v])} />
                <Segmented label={t('meals')} value={d.mealsPerDay} cols={3} options={[3, 4, 5].map((n) => ({ value: n as 3 | 4 | 5, label: String(n) }))} onChange={(v) => set('mealsPerDay', v)} />
                <Segmented label={t('cuisine')} value={d.region} cols={3} options={(['tunisia', 'germany', 'any'] as const).map((r) => ({ value: r, label: t(`region_${r}` as 'region_any') }))} onChange={(v) => set('region', v)} />
              </>
            ) : null}
          </motion.div>
        </AnimatePresence>
      </div>

      <footer className="fx-su-f">
        {stepErrorHere ? <p className="fx-err is-bar" role="alert">{t('checkValues')}</p> : null}
        <p className="fx-stays">
          <Icon name="check" size={14} /> {t('stays')}
        </p>
        <div className="fx-su-btns">
          {step > 0 ? (
            <button type="button" className="fx-pill is-ghost" onClick={() => go(step - 1)}>
              {t('back')}
            </button>
          ) : null}
          <button type="button" className="fx-pill is-primary" onClick={next}>
            {last ? (editing ? t('save') : t('finish')) : t('next')}
          </button>
        </div>
      </footer>
    </div>
  )
}
