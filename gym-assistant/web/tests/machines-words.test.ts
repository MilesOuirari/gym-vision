/** Every machine page is complete in every language. */
import { expect, it } from 'vitest'
import { EQUIPMENT } from '../src/app/catalogue'
import { machineText } from '../src/know/machineWords'

it.each(['en', 'de', 'fr', 'ar'] as const)('every machine speaks %s', (lang) => {
  const bad: string[] = []
  for (const e of EQUIPMENT) {
    const own = machineText(e.id, lang), en = machineText(e.id, 'en')
    if (!(e.name as Record<string, string>)[lang]?.trim()) bad.push(`${e.id} name`)
    for (const k of Object.keys(en) as (keyof typeof en)[]) {
      const a = en[k] as unknown, b = own[k] as unknown
      if (Array.isArray(a) ? !Array.isArray(b) || a.length !== b.length || b.some((x) => !String(x ?? '').trim()) : a && !b) bad.push(`${e.id} ${k}`)
      if (lang !== 'en' && Array.isArray(a) && Array.isArray(b)) a.forEach((x, i) => { if (typeof x === 'string' && x.length > 25 && x === b[i]) bad.push(`${e.id} ${k} still English`) })
      if (lang === 'ar' && Array.isArray(b)) for (const x of b) if (typeof x === 'string' && !/\p{Script=Arabic}/u.test(x)) bad.push(`${e.id} ${k} not Arabic`)
    }
  }
  expect(bad).toEqual([])
  expect(EQUIPMENT.length).toBe(194)
})
