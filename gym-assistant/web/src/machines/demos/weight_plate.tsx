import { defineDemo, lerpN, type V3 } from '../demo'
import { DEG } from '../../three/vec'
import { At, Disc, PlateTree, Platform } from '../shared/weights'
import { feetOn } from '../shared/body'

// Plate front raise: held at three and nine o'clock, raised with almost straight arms to
// shoulder height, without swinging.
const angle = (k: number): number => lerpN(16, 93, k) * DEG
const plate = (k: number): V3 => [0, 1.385 - 0.632 * Math.cos(angle(k)), 0.0 + 0.632 * Math.sin(angle(k))]

function Machine() {
  return (
    <>
      <Platform width={1.9} depth={1.3} z={0.05} />
      <PlateTree at={[-0.9, -0.3]} face={[1, 0, 0]} />
      <PlateTree at={[0.85, -0.45]} face={[-1, 0, 0]} />
      <At at={plate}><Disc dir={[0, 0, 1]} r={0.2} thick={0.04} /></At>
    </>
  )
}

export const demos = [defineDemo({
  id: 'plate_front_raise',
  name: { en: 'Plate front raise', de: 'Frontheben mit der Hantelscheibe', fr: 'Élévation frontale avec un disque', ar: 'الرفع الأمامي بقرص الوزن' },
  phases: ['raise', 'lower'],
  view: 50,
  bounds: [[-1.2, 0, -0.75], [1.15, 1.8, 0.85]],
  muscles: { front_delts: 1, side_delts: 0.4, abs: 0.4, upper_traps: 0.3 },
  pose: (k) => ({
    hips: [0, 0.932, -0.01],
    head: { pitch: 2 },
    legs: feetOn(0.14, -0.01, 10),
    arms: { hand: [0.19, plate(k)[1], plate(k)[2]], axis: [0, Math.sin(angle(k)), Math.cos(angle(k))], palm: [-1, 0, 0], elbow: [0.5, -1, -0.3] },
  }),
  expect: [
    { joint: 'shoulder', start: [0, 25], end: [78, 105] },
    { joint: 'elbow', start: [0, 40], end: [0, 40] },
    { joint: 'trunk', start: [-5, 5], end: [-5, 5] },
  ],
  Machine,
})]
