// Merges the researched equipment files (../research/equipment/*.json) into the one
// catalogue the interface loads (src/data/equipment.json), mapping the researchers'
// plain muscle names onto the ids the 3D figure can light up.
//   node scripts/merge-catalogue.mjs
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const sourceDir = join(here, '../../research/equipment')
const target = join(here, '../src/data/equipment.json')

/** Plain names → figure muscle ids. Checked in order; the first pattern that matches wins. */
const MUSCLE_RULES = [
  [/rear (delt|shoulder)|posterior delt/, ['rear_delts']],
  [/front (delt|shoulder)|anterior delt/, ['front_delts']],
  [/(side|lateral|middle|medial) (delt|shoulder)/, ['side_delts']],
  [/delt|shoulder/, ['front_delts', 'side_delts']],
  [/rotator cuff/, ['rear_delts']],
  [/upper (chest|pec)|lower (chest|pec)|chest|pec/, ['chest']],
  [/serratus/, ['obliques']],
  [/tricep/, ['triceps']],
  [/bicep|brachialis/, ['biceps']],
  [/forearm|brachioradialis|grip|wrist|hand/, ['forearms']],
  [/^arms?\b/, ['biceps', 'triceps']],
  [/upper trap|trapezius \(upper\)|^traps?$|^trapezius$|neck|levator/, ['upper_traps']],
  [/lat\b|lats|latissimus/, ['lats']],
  [/rhomboid|mid(dle)?[- ](back|trap)|lower trap|upper back|teres|^back$|trap/, ['mid_back']],
  [/lower back|erector|spinal|lumbar/, ['lower_back']],
  [/oblique|rotat/, ['obliques']],
  [/abdominal|\babs?\b|rectus abdominis|^core|trunk|transverse/, ['abs']],
  [/core/, ['abs', 'obliques']],
  [/hip flexor|iliopsoas/, ['hip_flexors']],
  [/abductor|outer (hip|thigh)|glute(us)? med|hip stabili|tensor fasciae/, ['abductors']],
  [/adductor|inner thigh|groin|gracilis/, ['adductors']],
  [/^hips$/, ['glutes']],
  [/^thighs$/, ['quads', 'hamstrings']],
  [/ankle|feet|foot|toe/, ['calves', 'shins']],
  [/glute|buttock/, ['glutes']],
  [/quad/, ['quads']],
  [/hamstring/, ['hamstrings']],
  [/cal(f|ves)|soleus|gastrocnemius/, ['calves']],
  [/shin|tibialis/, ['shins']],
  [/^legs?\b|lower body/, ['quads', 'hamstrings', 'glutes']],
  [/whole body|full body|total body/, ['quads', 'glutes', 'abs', 'lats']],
  [/heart|cardiovascular|lungs/, []],
]

const unknown = new Set()
function muscles(names) {
  const out = []
  for (const raw of names ?? []) {
    const name = String(raw).toLowerCase().trim()
    const rule = MUSCLE_RULES.find(([pattern]) => pattern.test(name))
    if (!rule) { unknown.add(name); continue }
    for (const id of rule[1]) if (!out.includes(id)) out.push(id)
  }
  return out
}

const localized = (e) => {
  const name = { en: e.name_en }
  for (const lang of ['de', 'fr', 'ar']) if (e[`name_${lang}`]) name[lang] = e[`name_${lang}`]
  return name
}

/** The same equipment researched twice under two ids: the one named here is left out. */
const SAME_AS = {
  assisted_pull_up_dip: 'assisted_dip_chin_machine',
  dip_station: 'dip_bars',
  back_extension_bench: 'hyperextension_45',
}

const seen = new Map()
const files = readdirSync(sourceDir).filter((f) => f.endsWith('.json')).sort()
for (const file of files) {
  const category = file.replace(/\.json$/, '')
  for (const e of JSON.parse(readFileSync(join(sourceDir, file), 'utf8'))) {
    if (SAME_AS[e.id]) continue
    if (seen.has(e.id)) { console.warn(`duplicate id ${e.id} in ${file}; kept the first`); continue }
    const primary = muscles(e.primary_muscles)
    seen.set(e.id, {
      id: e.id,
      name: localized(e),
      aliases: e.aliases_en ?? [],
      category,
      resistance: e.resistance,
      primaryMuscles: primary,
      secondaryMuscles: muscles(e.secondary_muscles).filter((m) => !primary.includes(m)),
      mainExercises: e.main_exercises ?? [],
      exerciseIds: [],
      setup: e.setup ?? [],
      formCues: e.form_cues ?? [],
      commonMistakes: e.common_mistakes ?? [],
      looksLike: e.looks_like ?? '',
      cameraCoaching: e.camera_coaching,
      cameraNote: e.camera_note ?? '',
      exampleModels: e.example_models ?? [],
    })
  }
}

const all = [...seen.values()]
writeFileSync(target, JSON.stringify(all, null, 1) + '\n')
const by = (key) => all.reduce((m, e) => ((m[e[key]] = (m[e[key]] ?? 0) + 1), m), {})
console.log(`${all.length} equipment types from ${files.length} files`)
console.log('by category', by('category'))
console.log('camera coaching', by('cameraCoaching'))
for (const lang of ['de', 'fr', 'ar']) console.log(`with ${lang} name:`, all.filter((e) => e.name[lang]).length)
if (unknown.size) console.log('muscle names not mapped:', [...unknown])
