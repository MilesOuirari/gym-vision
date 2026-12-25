/** Your body: the weight over time, and what the photos show of it. */
import { useEffect, useMemo, useState } from 'react'
import { navigate } from '../../app/router'
import { useReducedMotion, useSettings } from '../../app/settings'
import { compare, dropAll, dropScan, mayPhoto, type Scan, useScans, weightAt } from '../../body/scan'
import { useBodyWords } from '../../body/words'
import { trend } from '../../diet/programme'
import { useDiet, useWeights, weigh } from '../../diet/store'
import { useI18n } from '../../i18n'
import { bridge } from '../../native/bridge'
import { usePersonOr } from '../../person/person'
import { GhostButton, Pill, TopBar } from '../../ui/controls'
import { Icon } from '../../ui/icons'
import { Sheet } from '../../ui/Sheet'
import { WeightChart } from '../fuel/diet/charts'
import { FuelCtx } from '../fuel/parts'
import { makeT } from '../fuel/strings'
import { Dial } from '../person/parts'
import { Compare, placed, VIEWS } from './Compare'
import '../fuel/diet/diet.css'
import '../../styles/person.css'
import '../../styles/body.css'

const LB = 0.45359237

export function BodyScreen() {
  const w = useBodyWords()
  const { lang, rtl, t } = useI18n()
  const { units } = useSettings()
  const reduce = useReducedMotion()
  const person = usePersonOr()
  const ws = useWeights()
  const diet = useDiet()
  const all = useScans()
  const line = useMemo(() => trend(ws), [ws])
  const now = line.length ? line[line.length - 1].kg : person.basics.weightKg
  const [kg, setKg] = useState(now)
  const [weighing, setWeighing] = useState(false)
  const [deleting, setDeleting] = useState<Scan | 'all' | null>(null)
  const [pair, setPair] = useState<[number, number] | null>(null)
  const last = all[all.length - 1]
  const a = all.find((s) => s.at === pair?.[0]) ?? all[0], b = all.find((s) => s.at === pair?.[1]) ?? last
  useEffect(() => { if (weighing) setKg(ws.length ? ws[ws.length - 1].kg : person.basics.weightKg) }, [weighing]) // eslint-disable-line react-hooks/exhaustive-deps

  const locale = lang === 'ar' ? 'ar-TN-u-nu-latn' : lang
  const u = t(units)
  const show = (n: number): string => new Intl.NumberFormat(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(units === 'kg' ? n : n / LB)
  const whole = (n: number): string => String(Math.max(1, Math.round(units === 'kg' ? n : n / LB)))
  const signed = (n: number): string => `\u200e${n > 0 ? '+' : '−'}${show(Math.abs(n))}`
  const dates = useMemo(() => new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short' }), [locale])
  const dateOf = (at: number): string => dates.format(at)
  const change = line.length > 1 ? now - line[0].kg : 0
  const fuel = useMemo(() => ({ t: makeT(lang), lang, rtl, reduce }), [lang, rtl, reduce])
  const photos = mayPhoto() && bridge.bodyReady()

  const choose = (s: Scan): void => {
    // The earlier picture is always the "before".
    const other = s.at === a.at || s.at === b.at ? null : s.at < a.at ? [s.at, b.at] : [a.at, s.at]
    if (other) setPair(other as [number, number])
    else if (s.at === a.at && all.length > 2) { const next = all[all.indexOf(s) + 1]; if (next && next.at !== b.at) setPair([next.at, b.at]) }
  }

  return (
    <main className="screen bodypage" aria-labelledby="body-title">
      <TopBar titleId="body-title" title={w('title')} />
      <section className="pad bweight">
        <div className="bw-now">
          <p className="disp-xl num ltr">{show(now)}<small>{u}</small></p>
          <GhostButton onClick={() => setWeighing(true)}><Icon name="scales" />{w('weigh')}</GhostButton>
        </div>
        {line.length > 1
          ? <p className="t2">{Math.abs(change) >= 0.05 && <b>{w('since', { n: signed(change), u, d: dateOf(line[0].at) })}. </b>}{w('smooth')}</p>
          : <p className="t2">{w('first_weigh')}</p>}
        <FuelCtx.Provider value={fuel}><WeightChart ws={ws} start={ws[0]?.at ?? 0} goal={diet?.goalKg ?? null} per={units === 'kg' ? 1 : LB} /></FuelCtx.Provider>
      </section>

      {photos && (
        <section className="bphotos">
          <h2 className="pad">{all.length > 1 ? w('compare') : w('photos')}</h2>
          {all.length === 0 && (
            <div className="pad bnone">
              <Outline />
              <h3>{w('none')}</h3><p className="t2">{w('none_sub')}</p>
            </div>
          )}
          {all.length === 1 && <div className="pad bone-more"><Thumbs s={last} /><p className="t2">{dateOf(last.at)}. {w('one_more')}</p></div>}
          {all.length > 1 && <><Compare a={a} b={b} dateOf={dateOf} /><Verdict a={a} b={b} show={show} signed={signed} whole={whole} u={u} /></>}
          {all.length > 1 && (
            <ul className="bdays">{all.map((s) => {
              const v = VIEWS.find((x) => s.shots[x])!
              const role = s.at === a.at ? 'before' : s.at === b.at ? 'after' : null
              return <li key={s.at}><button type="button" aria-pressed={!!role} onClick={() => choose(s)}><span className="bframe"><img src={bridge.bodyPhoto(s.shots[v]!.file)} alt="" style={placed(s.shots[v]!)} /></span><b>{dateOf(s.at)}</b><small>{role ? w(role) : '\u00a0'}</small></button></li>
            })}</ul>
          )}
          <div className="pad bdo">
            <Pill onClick={() => navigate('/body/photo')}>{w('take')}</Pill>
            <button type="button" className="link" onClick={() => navigate('/body/photo?pick=1')}>{w('pick')}</button>
          </div>
          <div className="pad bprivate">
            <p><Icon name="shield" />{w('private')}</p>
            {all.length === 0 ? <p><Icon name="info" />{w('not_you')}</p> : <div><button type="button" className="link" onClick={() => setDeleting(all.length > 1 ? b : last)}>{w('delete')} ({dateOf((all.length > 1 ? b : last).at)})</button>{all.length > 1 && <button type="button" className="link" onClick={() => setDeleting('all')}>{w('delete_all')}</button>}</div>}
          </div>
        </section>
      )}

      <Sheet open={weighing} onClose={() => setWeighing(false)} title={w('weigh')}>
        <Dial label={w('weight')} value={units === 'kg' ? kg : Math.round(kg / LB)} min={units === 'kg' ? 40 : 88} max={units === 'kg' ? 180 : 396} step={units === 'kg' ? 0.1 : 1} text={<>{units === 'kg' ? kg.toFixed(1) : Math.round(kg / LB)}<small>{u}</small></>} onChange={(n) => setKg(units === 'kg' ? Math.round(n * 10) / 10 : n * LB)} />
        <div className="bsave"><Pill onClick={() => { weigh(kg); bridge.haptic('success'); setWeighing(false) }}>{w('save')}</Pill></div>
      </Sheet>
      <Sheet open={deleting !== null} onClose={() => setDeleting(null)} title={w(deleting === 'all' ? 'delete_all' : 'delete')}>
        <p className="t2">{w('delete_sure')}</p>
        <div className="train-two"><GhostButton onClick={() => { if (deleting === 'all') dropAll(); else if (deleting) dropScan(deleting); setPair(null); setDeleting(null) }}>{w(deleting === 'all' ? 'delete_all' : 'delete')}</GhostButton><Pill small onClick={() => setDeleting(null)}>{w('keep')}</Pill></div>
      </Sheet>
    </main>
  )
}

/** What the two days say, in words that leave room for how far off it can be. */
function Verdict({ a, b, show, signed, whole, u }: { a: Scan; b: Scan; show: (n: number) => string; signed: (n: number) => string; whole: (n: number) => string; u: string }) {
  const w = useBodyWords()
  const person = usePersonOr()
  const before = weightAt(a.at), after = weightAt(b.at)
  const c = compare(a, b, before ?? after ?? person.basics.weightKg)
  const scale = before !== null && after !== null && Math.abs(after - before) >= 0.05 && show(after - before) ? after - before : null
  if (!c.ok) return <div className="pad bverdict"><p className="t2">{w(`why_${c.why}`)}</p>{scale !== null && <p className="bv-scale">{w('by_scale', { n: signed(scale), u })}</p>}</div>
  const size = Math.abs(c.kg)
  const seen = c.clearKg ? w(c.kg < 0 ? 'kg_less' : 'kg_more', { a: whole(size - c.offKg), b: whole(size + c.offKg), u }) : w('kg_none')
  return (
    <div className="pad bverdict" role="status">
      {/* The scales are the better judge; where they have spoken, the pictures come second. */}
      <h3>{scale !== null ? w('by_scale', { n: signed(scale), u }) : seen}</h3>
      <p>{scale !== null && <>{seen}. </>}<span className="t2">{w('by_photo')}.{!c.clearKg && <> {w('kg_none_sub', { n: whole(c.offKg), u })}</>}</span></p>
      {c.clearCm && <p>{w(c.cm < 0 ? 'cm_less' : 'cm_more', { n: Math.round(Math.abs(c.cm)) })}, <span className="t2">{w('cm_off', { n: Math.round(c.offCm) })}</span></p>}
      {scale === null && <p className="t2">{w('no_scale')}</p>}
    </div>
  )
}

export function Thumbs({ s }: { s: Scan }) {
  const w = useBodyWords()
  const have = VIEWS.filter((v) => s.shots[v])
  return <ul className="bthumbs" data-n={have.length}>{have.map((v) => <li key={v}><span className="bframe"><img src={bridge.bodyPhoto(s.shots[v]!.file)} alt={w(v)} style={placed(s.shots[v]!)} /></span><small>{w(v)}</small></li>)}</ul>
}

/** A standing person as one line, dashed like the guide of the camera. */
export function Outline({ className }: { className?: string }) {
  return (
    <svg className={`boutline ${className ?? ''}`} viewBox="0 0 120 200" aria-hidden="true">
      <path d="M60 6c-8 0-12 6-12 13 0 6 2 10 5 13v5c-3 4-15 5-20 9-5 5-7 17-10 29l-7 28c-1 4 5 6 7 2l9-25 7-19c1 11 1 17-1 27-2 12-1 27 1 41l3 34c0 5-6 9-6 13h17c1-6 0-11 1-17l5-44h2l5 44c1 6 0 11 1 17h17c0-4-6-8-6-13l3-34c2-14 3-29 1-41-2-10-2-16-1-27l7 19 9 25c2 4 8 2 7-2l-7-28c-3-12-5-24-10-29-5-4-17-5-20-9v-5c3-3 5-7 5-13 0-7-4-13-12-13z" />
    </svg>
  )
}
