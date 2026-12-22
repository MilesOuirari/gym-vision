/**
 * Developer view of the machine demonstrations. Not part of the product UI.
 *   #/dev/machine                      all of them
 *   #/dev/machine/<equipment id>       one, playing; ?demo=<n> for its second movement
 *   #/dev/machine/<id>?t=0.4&view=90   a still; &picture=1 without the stage
 * window.__lab lets scripts/shoot-machines.mjs step through the rep and read the checks.
 */
import { useCallback, useEffect, useRef, useState } from 'react'
import type { Group } from 'three'
import { contacts, handGaps } from '../machines/check'
import type { MachineDemo } from '../machines/demo'
import { MachinePlayer } from '../machines/MachinePlayer'
import { DEMO_IDS, loadDemos } from '../machines/registry'

/** While developing, straight from the file, so that a new one shows without restarting the server. */
const load = (id: string): Promise<readonly MachineDemo[]> => import.meta.env.DEV
  ? (import(/* @vite-ignore */ `${location.origin}/src/machines/demos/${id}.tsx`) as Promise<{ demos: readonly MachineDemo[] }>).then((m) => m.demos)
  : loadDemos(id)

interface Lab { ready: boolean; count: number; view: number; peakT: number; cycle: boolean; name: string; drawn: number; show: (t: number, view: number, el?: number) => void; check: (t: number) => unknown }
declare global { interface Window { __lab?: Lab } }

const read = (): { id: string; q: URLSearchParams } => {
  const [path, search = ''] = location.hash.replace(/^#\/dev\/machine\/?/, '').split('?')
  return { id: path, q: new URLSearchParams(search) }
}

export default function MachineLab() {
  const [route, setRoute] = useState(read)
  useEffect(() => {
    const on = (): void => setRoute(read())
    addEventListener('hashchange', on)
    return () => removeEventListener('hashchange', on)
  }, [])
  const { id, q } = route
  const [demos, setDemos] = useState<readonly MachineDemo[]>([])
  const [still, setStill] = useState<{ t: number; view: number; el?: number } | null>(q.has('t') ? { t: Number(q.get('t')), view: Number(q.get('view') ?? 60) } : null)
  const machine = useRef<Group | null>(null)
  useEffect(() => { if (q.has('picture')) for (const el of [document.documentElement, document.body, document.getElementById('root')]) if (el) el.style.background = 'none' }, [q])
  useEffect(() => { if (id) void load(id).then(setDemos) }, [id])
  const demo = demos[Number(q.get('demo') ?? 0)]
  const ready = useCallback((g: Group) => {
    machine.current = g
    if (window.__lab) window.__lab.ready = true
  }, [])
  useEffect(() => {
    if (!demo) return
    window.__lab = {
      ready: !!machine.current, count: demos.length, view: demo.view, peakT: demo.peakT, cycle: !!demo.cycle, name: demo.name.en, drawn: NaN,
      show: (t, view, el) => setStill({ t, view, el }),
      check: (t) => ({ misses: demo.solve(t).misses, contacts: machine.current ? contacts(machine.current, demo.solve(t)) : [], hands: machine.current ? handGaps(machine.current, demo.pose(demo.drive(t), t), demo.solve(t)) : [] }),
    }
  }, [demo, demos])

  if (!id) {
    return (
      <main style={{ padding: 20, color: '#f3efe7', background: '#15191b', minHeight: '100vh', font: '15px/1.8 system-ui' }}>
        <h1 style={{ fontSize: 22 }}>{DEMO_IDS.length} machine demonstrations</h1>
        {DEMO_IDS.map((d) => <div key={d}><a style={{ color: '#a9c4dd' }} href={`#/dev/machine/${d}`}>{d}</a></div>)}
      </main>
    )
  }
  if (!demo) return <p style={{ color: '#f3efe7' }}>No demonstration for {id}</p>
  const picture = q.has('picture')
  return (
    <div style={{ height: '100vh', background: picture ? 'none' : '#15191b' }}>
      <MachinePlayer demo={demo} picture={picture} progress={still?.t} viewAngle={still?.view} elevation={still?.el} onReady={ready} onTick={(t) => { if (window.__lab) window.__lab.drawn = t }} zoom />
    </div>
  )
}
