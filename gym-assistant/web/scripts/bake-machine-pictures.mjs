// Bakes the library's pictures: every machine in use, on a transparent background.
//   npx vite --port 5180 &   then   node scripts/bake-machine-pictures.mjs [equipment id ...]
// Writes public/machines/<id>.webp, or with --moves the movements of src/moves into public/moves.
// Run it again after changing a demonstration.
import { createRequire } from 'node:module'
import { execSync } from 'node:child_process'
import { mkdirSync, readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const require = createRequire(import.meta.url)
let playwright
try { playwright = require('playwright') } catch { playwright = require(join(execSync('npm root -g').toString().trim(), 'playwright')) }

const args = process.argv.slice(2)
const opt = (name, fallback) => { const i = args.indexOf(name); return i < 0 ? fallback : args.splice(i, 2)[1] }
const base = opt('--url', 'http://localhost:5180')
const jobs = Number(opt('--jobs', '4'))
const moves = args.includes('--moves') && !!args.splice(args.indexOf('--moves'), 1)
// --lifts name=equipment:demo …: the cable and free weight exercises (src/train/machines.ts) into public/lifts
const lifts = args.includes('--lifts') && !!args.splice(args.indexOf('--lifts'), 1)
const root = new URL('..', import.meta.url).pathname
const out = opt('--out', join(root, moves ? 'public/moves' : lifts ? 'public/lifts' : 'public/machines'))
mkdirSync(out, { recursive: true })
const ids = args.length ? args : [...readdirSync(join(root, moves ? 'src/moves/demos' : 'src/machines/demos')).filter((f) => f.endsWith('.tsx')).map((f) => f.slice(0, -4)), ...(moves ? ['dip', 'dumbbell_lateral_raise', 'dumbbell_overhead_press', 'glute_bridge', 'jump_rope', 'pull_up', 'ring_dip', 'shadow_boxing', 'step_up'] : [])]
const queue = [...ids]
const failed = []
const browser = await playwright.chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
await Promise.all(Array.from({ length: Math.min(jobs, queue.length) }, async () => {
  const page = await browser.newPage({ viewport: { width: 420, height: 420 }, deviceScaleFactor: 1 })
  const lab = await browser.newPage()
  for (let id; (id = queue.shift()); ) {
    try {
      await page.goto('about:blank')
      const [name, on = name, n = 0] = id.split(/[=:]/)
      await page.goto(`${base}/#/dev/machine/${moves ? 'm.' : ''}${on}?picture=1&t=0&demo=${n}`)
      await page.waitForFunction(() => window.__lab?.ready, null, { timeout: 25000 })
      await page.evaluate(() => { const l = window.__lab; l.show(l.cycle ? 0.12 : l.peakT * 0.55, l.view, 8) })
      await page.waitForTimeout(350)
      const png = (await page.screenshot({ omitBackground: true })).toString('base64')
      // crop to what is there and set it in a square with a small margin
      const webp = await lab.evaluate(async (png) => {
        const img = new Image()
        img.src = `data:image/png;base64,${png}`
        await img.decode()
        const c = Object.assign(document.createElement('canvas'), { width: img.width, height: img.height })
        const g = c.getContext('2d', { willReadFrequently: true })
        g.drawImage(img, 0, 0)
        const d = g.getImageData(0, 0, c.width, c.height).data
        let x0 = c.width, x1 = 0, y0 = c.height, y1 = 0
        for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) if (d[(y * c.width + x) * 4 + 3] > 40) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y) }
        if (x1 <= x0) throw new Error('empty picture')
        const S = 216, side = Math.max(x1 - x0, y1 - y0) * 1.06
        const o = Object.assign(document.createElement('canvas'), { width: S, height: S })
        const h = o.getContext('2d')
        h.imageSmoothingQuality = 'high'
        const k = S / side
        h.drawImage(c, S / 2 - ((x0 + x1) / 2) * k, S / 2 - ((y0 + y1) / 2) * k, c.width * k, c.height * k)
        return o.toDataURL('image/webp', 0.82).split(',')[1]
      }, png)
      writeFileSync(join(out, `${name}.webp`), Buffer.from(webp, 'base64'))
    } catch (e) { failed.push(`${id}: ${String(e.message).split('\n')[0]}`) }
  }
}))
await browser.close()
console.log(`${ids.length - failed.length} pictures in ${out}`)
if (failed.length) { console.log(failed.join('\n')); process.exitCode = 1 }
