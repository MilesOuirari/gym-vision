import { Block } from '../kit'
import { defineDemo } from '../demo'
import { HeldBarbell } from '../shared/gear'
import { bentRow, deadlift, Pair } from '../shared/racks'

// The lifter stands on the wooden middle, the bumper plates land on the rubber at both sides.
const TOP = 0.045
const HALF = 1.2 // half its width
const DEEP = 2.05
const WOOD = 1.16

function Platform() {
  const side = HALF - WOOD / 2 - 0.06
  return (
    <>
      <Block at={[0, TOP / 2, 0]} size={[WOOD, TOP, DEEP - 0.12]} radius={0.004} finish="wood" name="wooden panel" />
      {[-2, -1, 1, 2].map((i) => <Block key={i} at={[(i * WOOD) / 5, TOP + 0.0004, 0]} size={[0.003, 0.002, DEEP - 0.13]} radius={0.0005} finish="dark" solid="ignore" />)}
      <Pair>{(s) => <>
        {[-1, 0, 1].map((i) => <Block key={i} at={[s * (WOOD / 2 + side / 2), TOP / 2 + 0.001, (i * (DEEP - 0.12)) / 3]} size={[side - 0.004, TOP, (DEEP - 0.12) / 3 - 0.004]} radius={0.005} finish="rubber" name="rubber strip" />)}
        <Block at={[s * (HALF - 0.03), TOP / 2 + 0.004, 0]} size={[0.06, TOP + 0.008, DEEP]} radius={0.004} finish="frame" name="steel frame" />
        <Block at={[s * (HALF - 0.029), TOP + 0.009, DEEP / 2 - 0.08]} size={[0.03, 0.003, 0.03]} radius={0.001} finish="steel" solid="ignore" />
        <Block at={[s * (HALF - 0.029), TOP + 0.009, -DEEP / 2 + 0.08]} size={[0.03, 0.003, 0.03]} radius={0.001} finish="steel" solid="ignore" />
      </>}</Pair>
      {[1, -1].map((e) => <Block key={e} at={[0, TOP / 2 + 0.004, e * (DEEP / 2 - 0.03)]} size={[HALF * 2, TOP + 0.008, 0.06]} radius={0.004} finish="frame" name="steel frame" />)}
    </>
  )
}

const pull = deadlift({ floor: TOP })
const row = bentRow({ floor: TOP })

export const demos = [defineDemo({
  id: 'deadlift',
  name: { en: 'Deadlift', de: 'Kreuzheben', fr: 'Soulevé de terre', ar: 'الرفعة المميتة' },
  phases: ['lift', 'lower'],
  tempo: { out: 1.7, hold: 0.4, back: 1.9, rest: 0.5 },
  view: 64,
  elevation: 14,
  bounds: [[-1.23, 0, -1.05], [1.23, 1.85, 1.05]],
  muscles: { glutes: 1, hamstrings: 0.9, quads: 0.7, lower_back: 0.6, mid_back: 0.5, upper_traps: 0.4, forearms: 0.4 },
  pose: pull.pose,
  expect: [
    { joint: 'knee', start: [55, 90], end: [0, 15] },
    { joint: 'hip', start: [95, 130], end: [-5, 15] },
    { joint: 'trunk', start: [50, 75], end: [-6, 10] },
    { joint: 'spine', start: [-5, 5], end: [-5, 5] },
    { joint: 'elbow', start: [0, 15], end: [0, 15] },
  ],
  Machine: () => <><Platform /><HeldBarbell at={pull.bar} length={2.2} plate={0.225} count={2} /></>,
}), defineDemo({
  id: 'barbell_row',
  name: { en: 'Barbell row', de: 'Langhantelrudern', fr: 'Rowing barre', ar: 'التجديف بالبار' },
  phases: ['row', 'lower'],
  tempo: { out: 1.2, hold: 0.3, back: 1.7, rest: 0.35 },
  view: 122,
  elevation: 14,
  bounds: [[-1.23, 0, -1.05], [1.23, 1.6, 1.05]],
  muscles: { mid_back: 1, lats: 0.9, rear_delts: 0.5, biceps: 0.5, lower_back: 0.5, hamstrings: 0.3 },
  pose: row.pose,
  expect: [
    { joint: 'blades_back', start: [-3, -1], end: [2, 4] },
    { joint: 'elbow', start: [0, 30], end: [80, 120] },
    { joint: 'shoulder', start: [35, 65], end: [-1, 40] },
    { joint: 'trunk', start: [40, 60], end: [40, 60] },
    { joint: 'spine', start: [-5, 5], end: [-5, 5] },
    { joint: 'knee', start: [20, 50], end: [20, 50] },
  ],
  Machine: () => <><Platform /><HeldBarbell at={row.bar} length={2.2} plate={0.225} /></>,
})]
