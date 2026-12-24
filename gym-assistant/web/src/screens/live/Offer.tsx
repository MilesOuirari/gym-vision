/** Offers a model that is not part of the app: what it is, how big, and the button that fetches it. */
import { type RefObject, useState } from 'react'
import type { LiveFilesEvent } from '../../contracts/bridge'
import { useI18n } from '../../i18n'
import { bytes, type L } from '../../live/words'
import { usePersonWords } from '../../person/words'
import { GhostButton, Pill } from '../../ui/controls'
import { Icon } from '../../ui/icons'
import { Sheet } from '../../ui/Sheet'
import '../../styles/live.css'

export interface Fetching { get(title: string): void; pause(): void; remove(): void }

export function Offer({ files, link, l, start, licence }: { files: Omit<LiveFilesEvent, 'type'>; link: RefObject<Fetching | null>; l: L; start: () => void; licence: string }) {
  const { lang } = useI18n()
  const p = usePersonWords()
  const [reading, setReading] = useState(false)
  const [removing, setRemoving] = useState(false)
  const size = bytes(files.size, lang)
  const fetching = files.state === 'loading' || files.state === 'checking'
  return (
    <section className="pad live-offer">
      <h1 id="live-title" className="disp-xl long">{l('title')}</h1>
      {fetching || files.state === 'paused' ? (
        <div className="live-load" role="status">
          <b className="num">{Math.floor((files.have / files.size) * 100)}<small>%</small></b>
          <p><strong>{l(files.state as 'loading')}</strong><span className="num">{l('of', { have: bytes(files.have, lang), size })}</span></p>
        </div>
      ) : <p className="live-text">{l('text')}</p>}
      {files.trouble && !fetching && <p className="live-trouble" role="alert"><Icon name="info" />{l(`t_${files.trouble}`, { missing: bytes(files.missing, lang) })}</p>}
      {files.state === 'impossible' ? <p className="live-trouble"><Icon name="info" />{l('impossible')}</p>
        : files.state === 'ready' ? <Pill onClick={start}>{l('b_start')}</Pill>
        : files.state === 'loading' ? <GhostButton onClick={() => link.current?.pause()}>{l('pause')}</GhostButton>
        : files.state === 'checking' ? null
        : <Pill onClick={() => link.current?.get(l('notice'))}>{files.state === 'paused' ? l('go_on') : l('get', { size })}</Pill>}
      {files.state === 'loading' && <p className="live-hint">{l('background')}</p>}
      {files.metered && files.state !== 'ready' && files.state !== 'checking' && <p className="live-hint">{l('metered', { size: bytes(files.size - files.have, lang) })}</p>}
      <dl className="live-facts">
        {files.state !== 'ready' && <div><dt>{l('f_once')}</dt><dd>{l('f_once_sub', { size })}</dd></div>}
        <div><dt>{l('f_english')}</dt><dd>{l('f_english_sub')}</dd></div>
        <div><dt>{l('f_here')}</dt><dd>{l('f_here_sub')}</dd></div>
      </dl>
      {files.state === 'ready' && <button type="button" className="row live-remove" onClick={() => setRemoving(true)}><Icon name="trash" /><span><b>{l('remove')}</b><small>{l('ready_sub', { size })}</small></span></button>}
      <p className="live-made"><span dir="auto">{l('made')}</span><button type="button" className="link" onClick={() => setReading(true)}>{l('licence')}</button></p>
      <Sheet open={removing} onClose={() => setRemoving(false)} title={l('remove')}>
        <p className="t2">{l('remove_sub', { size })}</p>
        <div className="train-two"><GhostButton onClick={() => { link.current?.remove(); setRemoving(false) }}>{l('remove')}</GhostButton><Pill small onClick={() => setRemoving(false)}>{p('close')}</Pill></div>
      </Sheet>
      <Sheet open={reading} onClose={() => setReading(false)} title={l('licence')}><pre className="live-licence" dir="ltr" lang="en">{licence}</pre></Sheet>
    </section>
  )
}
