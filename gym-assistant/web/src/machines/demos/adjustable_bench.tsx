import { defineDemo, lerpN, type V3 } from '../demo'
import { chestPad, feetOn } from '../shared/body'
import { HeldDumbbells } from '../shared/gear'
import { dumbbellPress, LadderBench, onChest, squeeze } from '../shared/racks'

// Backrest at 35° and the seat tipped up a notch so the hips do not slide.
const PITCH = -55
const HIPS: V3 = [0, 0.545, 0.06]
const press = dumbbellPress({ hips: HIPS, pitch: PITCH, elbow: [0.85, -0.7, -0.4], toFeet: 0.12, down: 0.185, reachUp: 0.615, wide: 0.46, legs: { ...feetOn(0.21, 0.5, 14), knee: [0.3, 0.6, 1] } })
// Where the planes of seat and backrest meet.
const HINGE: V3 = [0, HIPS[1] - 0.085, HIPS[2] - 0.045]

// Row lying face down on the same bench, turned round.
const R_PITCH = 52
const R_HIPS: V3 = [0, 0.735, -0.2]
const pad = chestPad(R_HIPS, R_PITCH, 0.16)
const sh = onChest(R_HIPS, R_PITCH, [0, 0, 0])
const row = (k: number): V3 => [lerpN(0.24, 0.3, k), sh[1] + lerpN(-0.645, -0.365, k), sh[2] + lerpN(0.015, -0.16, k)]
const rowAxis = (k: number): V3 => [lerpN(0.55, 0.15, k), 0, 1]
// The backrest's lower end, in the turned bench's own space (its head end points forward here).
const R_HINGE: V3 = [0, pad.at[1] - Math.cos((R_PITCH * Math.PI) / 180) * 0.47, -(pad.at[2] - Math.sin((R_PITCH * Math.PI) / 180) * 0.47)]

export const demos = [defineDemo({
  id: 'incline_dumbbell_press',
  name: { en: 'Incline dumbbell press', de: 'Schrägbankdrücken mit Kurzhanteln', fr: 'Développé incliné haltères', ar: 'ضغط الصدر المائل بالدمبل' },
  phases: ['lower', 'press'],
  tempo: { out: 1.8, hold: 0.3, back: 1.2, rest: 0.35 },
  view: 56,
  elevation: 13,
  bounds: [[-0.65, 0, -0.85], [0.65, 1.5, 0.75]],
  muscles: { chest: 1, front_delts: 0.8, triceps: 0.5 },
  pose: press.pose,
  expect: [
    { joint: 'blades_back', start: [0.5, 2.5], end: [0.5, 2.5] },
    { joint: 'elbow', start: [0, 30], end: [90, 125] },
    { joint: 'shoulder', start: [110, 140], end: [40, 80] },
    { joint: 'trunk', start: [-65, -45], end: [-65, -45] },
    { joint: 'knee', start: [70, 105], end: [70, 105] },
  ],
  Machine: () => <><LadderBench hinge={HINGE} incline={35} seatTilt={12} /><HeldDumbbells at={press.at} axis={press.axis} head={0.062} /></>,
}), defineDemo({
  id: 'chest_supported_row',
  name: { en: 'Chest-supported dumbbell row', de: 'Rudern bäuchlings auf der Schrägbank', fr: 'Rowing buste appuyé', ar: 'تجديف بالدمبل مع إسناد الصدر' },
  phases: ['row', 'lower'],
  tempo: { out: 1.2, hold: 0.4, back: 1.8, rest: 0.35 },
  view: 66,
  bounds: [[-0.6, 0, -0.85], [0.6, 1.35, 0.9]],
  muscles: { mid_back: 1, lats: 0.8, rear_delts: 0.6, biceps: 0.5 },
  pose: (k) => ({
    hips: R_HIPS, pelvis: { pitch: R_PITCH }, head: { pitch: -12 }, girdle: squeeze(k),
    legs: { foot: [0.21, 0, -0.73], at: 'ball', forward: [0.15, -0.6, 1], up: [0, 1, 0.6], knee: [0.25, -0.3, 1] },
    arms: { hand: row(k), axis: rowAxis(k), palm: [-1, 0, lerpN(-0.55, -0.15, k) * -1], elbow: [lerpN(0.4, 0.35, k), 0.3, -1] },
  }),
  expect: [
    { joint: 'blades_back', start: [-3, -1], end: [2, 4] },
    { joint: 'elbow', start: [0, 25], end: [75, 115] },
    { joint: 'shoulder', start: [40, 75], end: [-1, 35] },
    { joint: 'trunk', start: [40, 65], end: [40, 65] },
    { joint: 'spine', start: [-5, 5], end: [-5, 5] },
  ],
  Machine: () => <><group rotation={[0, Math.PI, 0]}><LadderBench hinge={R_HINGE} incline={90 - R_PITCH} /></group><HeldDumbbells at={row} axis={rowAxis} head={0.062} /></>,
})]
