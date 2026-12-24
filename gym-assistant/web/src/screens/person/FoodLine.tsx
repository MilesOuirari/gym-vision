/** While a weight-loss programme runs: what today's food means for today's training, on the training screen. */
import { useMemo } from 'react'
import { navigate } from '../../app/router'
import { clock } from '../../diet/fasting'
import { useDietDay } from '../../diet/today'
import { type DKey, dietWords } from '../../diet/words'
import { useI18n } from '../../i18n'
import { Icon } from '../../ui/icons'
import { load } from '../fuel/store'

export function FoodLine() {
  const { lang } = useI18n()
  const d = useMemo(() => dietWords(lang), [lang])
  const profile = useMemo(() => load().profile, [])
  const x = useDietDay(profile)
  if (!x) return null
  const bad = x.fit && x.training && !x.today.done && x.fit.verdict !== 'good' ? d(`fit_${x.fit.verdict}` as DKey) : null
  const next = x.meals.map((m) => clock(m.at)).join(' · ')
  return (
    <div className="pad">
      <button type="button" className="row coach-cam food-line" onClick={() => navigate('/fuel')}>
        <Icon name="fuel" />
        <span><b>{d('title')}: {d('per_day', { n: x.today.kcal.toLocaleString('en-US') })}</b><small>{x.asks.length ? d(`ask_${x.asks[0]}`) : bad ?? <bdi dir="ltr">{next}</bdi>}</small></span>
        <Icon name="fwd" className="flip-rtl chev" />
      </button>
    </div>
  )
}
