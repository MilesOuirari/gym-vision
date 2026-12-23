/** The pulse, by tapping along with it: works on any phone, without a sensor. */
import { useState } from 'react'
import { pulseFromTaps } from '../../cardio/zones'
import { bridge } from '../../native/bridge'
import { usePersonWords } from '../../person/words'
import { Pill } from '../../ui/controls'

export function PulseTap({ resting, zone, onSave }: { resting?: boolean; /** What it should be now. */ zone?: readonly [number, number]; onSave?: (n: number) => void }) {
  const p = usePersonWords()
  const [taps, setTaps] = useState<number[]>([])
  const n = pulseFromTaps(taps)
  const enough = taps.length >= 7
  const tap = (): void => {
    const now = performance.now()
    bridge.haptic('tick')
    // after a pause of two seconds it begins again
    setTaps((t) => (t.length && now - t[t.length - 1] > 2000 ? [now] : [...t, now].slice(-16)))
  }
  const word = n === null ? (enough ? p('tap_uneven') : taps.length ? p('tap_more') : p('tap_pulse')) : zone ? p(n > zone[1] + 3 ? 'pulse_high' : n < zone[0] - 3 ? 'pulse_low' : 'pulse_in') : resting ? p('resting_how') : ''
  return (
    <div className="ptap">
      <p className="t2">{p('tap_pulse_sub')}</p>
      <button type="button" onPointerDown={tap} onKeyDown={(e) => { if (e.key === ' ' || e.key === 'Enter') tap() }} aria-label={p('tap_pulse')}>
        <i key={taps.length} className={taps.length ? 'beat' : ''} />
        <b className="num">{n ?? (taps.length ? '…' : '♥')}</b>
      </button>
      <p className="ptap-say" role="status">{word}</p>
      {resting && onSave && <Pill small disabled={n === null} onClick={() => n && onSave(Math.min(110, Math.max(30, n)))}>{p('save_resting')}</Pill>}
    </div>
  )
}
