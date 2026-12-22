// Pictures and clipping checks of machine demonstrations.
//   node scripts/shoot-machines.mjs [--out DIR] [--url http://localhost:5180] [--check] <equipment id>[:demo number] ...
// Writes one contact sheet per demo (start / halfway / turning point, from its own view, and
// from a quarter turn away) and prints what the hands miss, hands in the air, and what the
// body sinks into. --check prints only, for every demo of the items named.
import { createRequire } from 'node:module'
import { execSync } from 'node:child_process'
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'

const require = createRequire(import.meta.url)
let playwright
try { playwright = require('playwright') } catch { playwright = require(join(execSync('npm root -g').toString().trim(), 'playwright')) }

const args = process.argv.slice(2)
const opt = (name, fallback) => { const i = args.indexOf(name); return i < 0 ? fallback : args.splice(i, 2)[1] }
const out = opt('--out', '/tmp/machine-shots')
const base = opt('--url', 'http://localhost:5180')
const jobs = Number(opt('--jobs', '3'))
const checkOnly = args.includes('--check') && !!args.splice(args.indexOf('--check'), 1) // no pictures, every demo of each item
const second = opt('--view2', null)
mkdirSync(out, { recursive: true })

const browser = await playwright.chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const CELL = 440
let bad = 0
const queue = [...args]
await Promise.all(Array.from({ length: Math.min(jobs, args.length) }, async () => {
const page = await browser.newPage({ viewport: checkOnly ? { width: 48, height: 48 } : { width: CELL, height: CELL }, deviceScaleFactor: 1 })
const errors = []
page.on('pageerror', (e) => errors.push(e.message))
page.on('console', (m) => { if (m.type() === 'error' && !/favicon|404/.test(m.text())) errors.push(m.text().slice(0, 300)) })
const sheet = await browser.newPage({ viewport: { width: CELL * 3 + 8, height: CELL * 2 + 36 }, deviceScaleFactor: 1 })

for (let arg; (arg = queue.shift()); ) {
  const [id, n = '0'] = arg.split(':')
  errors.length = 0
  try {
    await page.goto('about:blank')
    await page.goto(`${base}/#/dev/machine/${id}?demo=${n}&t=0`, { waitUntil: 'load' })
    await page.waitForFunction(() => window.__lab?.ready, null, { timeout: 20000 })
    const lab = await page.evaluate(() => ({ view: window.__lab.view, peakT: window.__lab.peakT, cycle: window.__lab.cycle, name: window.__lab.name, count: window.__lab.count }))
    const ts = lab.cycle ? [0, 0.25, 0.5] : [0, lab.peakT * 0.44, lab.peakT]
    const v2 = second !== null ? Number(second) : lab.view + (Math.abs(Math.sin((lab.view * Math.PI) / 180)) > 0.7 ? -90 : 90)
    const cells = []
    if (checkOnly && !arg.includes(':')) for (let i = 1; i < lab.count; i++) queue.push(`${id}:${i}`)
    if (!checkOnly) for (const view of [lab.view, v2]) {
      for (const t of ts) {
        await page.evaluate(([t, view]) => window.__lab.show(t, view), [t, view])
        await page.waitForTimeout(260)
        cells.push({ src: (await page.screenshot({ type: 'jpeg', quality: 88 })).toString('base64'), label: `t ${t.toFixed(2)}  view ${Math.round(view)}` })
      }
    }
    if (!checkOnly) await sheet.setContent(`<body style="margin:0;background:#000;color:#f3efe7;font:14px system-ui"><div style="height:32px;line-height:32px;padding-left:10px">${id} [${n}] ${lab.name}</div><div style="display:grid;grid-template-columns:repeat(3,${CELL}px);gap:4px">${cells.map((c) => `<div style="position:relative"><img src="data:image/jpeg;base64,${c.src}" style="display:block"><span style="position:absolute;left:8px;top:6px;opacity:.7">${c.label}</span></div>`).join('')}</div>`)
    const file = join(out, `${id}${n === '0' ? '' : `-${n}`}.jpg`)
    if (!checkOnly) await sheet.screenshot({ path: file, type: 'jpeg', quality: 86 })

    const seen = new Map()
    const pads = new Map()
    for (const t of lab.cycle ? [0, 0.17, 0.33, 0.5, 0.67, 0.83] : [0, lab.peakT * 0.3, lab.peakT * 0.5, lab.peakT * 0.7, lab.peakT]) {
      const r = await page.evaluate(async (t) => {
        window.__lab.show(t, window.__lab.view)
        for (let i = 0; i < 200 && Math.abs(window.__lab.drawn - t) > 1e-6; i++) await new Promise((r) => setTimeout(r, 25))
        await new Promise((r) => requestAnimationFrame(() => setTimeout(r, 30))) // the machine has to be drawn at this moment first
        return window.__lab.check(t)
      }, t)
      for (const m of r.misses) { const k = `MISS ${m.limb} cannot reach by`; seen.set(k, Math.max(seen.get(k) ?? 0, m.cm)) }
      for (const h of r.hands) if (h.gap > 4) { const k = `HAND ${h.hand} hand holds nothing: nearest surface`; seen.set(k, Math.max(seen.get(k) ?? 0, h.gap)) }
      r.contacts.forEach((c, i) => {
        const limit = c.solid === 'soft' ? 3.5 : 1.2
        if (c.depth > limit) { const k = `CLIP ${c.where} is inside ${c.solid} "${c.part}" #${i} by`; seen.set(k, Math.max(seen.get(k) ?? 0, c.depth)) }
        if (c.pad) pads.set(`"${c.part}" #${i}`, Math.min(pads.get(`"${c.part}" #${i}`) ?? 99, c.depth > 0 ? 0 : c.gap))
      })
    }
    const lines = [...seen].map(([k, v]) => `  ${k} ${v} cm`)
    for (const [k, v] of pads) if (v > 2) lines.push(`  GAP  nothing touches pad ${k}: nearest skin ${v} cm`)
    for (const e of new Set(errors)) lines.push(`  ERROR ${e}`)
    if (lines.length) bad++
    console.log(`${lines.length ? 'CHECK' : 'OK   '} ${id}:${n} (${lab.count} demo${lab.count > 1 ? 's' : ''}) ${file}`)
    if (lines.length) console.log(lines.join('\n'))
  } catch (e) {
    bad++
    console.log(`FAIL  ${id}:${n} ${String(e.message).split('\n')[0]}`)
    for (const x of new Set(errors)) console.log(`  ERROR ${x}`)
  }
}
}))
await browser.close()
process.exitCode = bad ? 1 : 0
