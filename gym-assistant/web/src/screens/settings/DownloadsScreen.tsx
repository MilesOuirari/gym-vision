/** What can be loaded on top of the app: one place for both models. */
import { useEffect, useRef, useState } from 'react'
import { navigate } from '../../app/router'
import { useBodyWords } from '../../body/words'
import type { LiveFilesEvent, ThinkFilesEvent } from '../../contracts/bridge'
import { askWords } from '../../know/askWords'
import { thinker, useThinker } from '../../know/thinker'
import { bytes, useLiveWords } from '../../live/words'
import { useI18n } from '../../i18n'
import { bridge, type LiveLink } from '../../native/bridge'
import { GhostButton, Pill, TopBar } from '../../ui/controls'
import { usePersonWords } from '../../person/words'
import { Icon, type IconName } from '../../ui/icons'
import { Sheet } from '../../ui/Sheet'
import '../../styles/person.css'
import '../../styles/live.css'
import '../../styles/body.css'

type Files = Omit<LiveFilesEvent, 'type'> | Omit<ThinkFilesEvent, 'type'>

function Model({ icon, name, sub, files, get, pause, open, remove, loading }: { icon: IconName; loading: string; remove: { title: string; run: () => void }; name: string; sub: string; files: Files; get: () => void; pause: () => void; open: () => void }) {
  const w = useBodyWords()
  const l = useLiveWords()
  const { lang } = useI18n()
  const p = usePersonWords()
  const [removing, setRemoving] = useState(false)
  const size = bytes(files.size, lang)
  const busy = files.state === 'loading' || files.state === 'checking'
  return (
    <section className="dl" data-state={files.state}>
      <Icon name={icon} />
      <div><h2>{name}</h2><p className="t2">{sub}</p></div>
      {(busy || files.state === 'paused') && <div className="dl-bar" role="status"><i style={{ transform: `scaleX(${files.have / files.size})` }} /><p><span>{files.state === 'loading' ? loading : l(files.state as 'paused')}</span><b className="num">{Math.floor((files.have / files.size) * 100)} %</b></p></div>}
      {files.trouble && !busy && <p className="live-trouble" role="alert">{l(`t_${files.trouble}`, { missing: bytes(files.missing, lang) })}</p>}
      {files.metered && files.state !== 'ready' && <p className="t2 dl-note">{l('metered', { size: bytes(files.size - files.have, lang) })}</p>}
      <div className="dl-do">
        {files.state === 'impossible' ? <p className="t2">{w('d_no')}</p>
          : files.state === 'ready' ? <p className="dl-on"><Icon name="check" />{w('d_on')}, {size}</p>
          : files.state === 'loading' ? <GhostButton onClick={pause}>{l('pause')}</GhostButton>
          : files.state === 'checking' ? null
          : <Pill onClick={get}>{files.state === 'paused' ? l('go_on') : `${w('d_get')} (${size})`}</Pill>}
        <div>
          <button type="button" className="link" onClick={open}>{w('d_about')}</button>
          {(files.state === 'ready' || files.state === 'paused') && <button type="button" className="link" onClick={() => setRemoving(true)}>{remove.title}</button>}
        </div>
      </div>
      <Sheet open={removing} onClose={() => setRemoving(false)} title={remove.title}>
        <p className="t2">{l('remove_sub', { size: bytes(files.have || files.size, lang) })}</p>
        <div className="train-two"><GhostButton onClick={() => { remove.run(); setRemoving(false) }}>{remove.title}</GhostButton><Pill small onClick={() => setRemoving(false)}>{p('close')}</Pill></div>
      </Sheet>
    </section>
  )
}

export function DownloadsScreen() {
  const w = useBodyWords()
  const l = useLiveWords()
  const { lang } = useI18n()
  const mind = useThinker()
  const link = useRef<LiveLink | null>(null)
  const [live, setLive] = useState<Files | null>(null)
  useEffect(() => thinker.look(), [])
  useEffect(() => {
    if (!bridge.livePossible()) return
    const x = bridge.openLive((e) => { if (e.type === 'live_files') setLive(e) })
    link.current = x
    setLive(x.files())
    return () => { x.close(); link.current = null }
  }, [])
  return (
    <main className="screen downloads" aria-labelledby="dl-title">
      <TopBar />
      <div className="page-head"><h1 id="dl-title">{w('d_title')}</h1></div>
      <p className="pad t2 dl-text">{w('d_text')}</p>
      <div className="pad">
        {mind && <Model icon="coach" loading={askWords(lang)('loading')} name={w('d_think')} sub={w('d_think_sub')} files={mind.files} get={() => thinker.get(askWords(lang)('notice'))} pause={() => thinker.pause()} open={() => navigate('/ask?about=1')} remove={{ title: askWords(lang)('remove'), run: () => thinker.remove() }} />}
        {live && <Model icon="mic" loading={l('loading')} name={w('d_live')} sub={w('d_live_sub')} files={live} get={() => link.current?.get(l('notice'))} pause={() => link.current?.pause()} open={() => navigate('/live')} remove={{ title: l('remove'), run: () => link.current?.remove() }} />}
      </div>
    </main>
  )
}
