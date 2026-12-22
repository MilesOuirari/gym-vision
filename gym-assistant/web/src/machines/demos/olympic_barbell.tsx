import { Beam, Both, FloorBar, Tube } from '../kit'
import { defineDemo, lerpN, type V3 } from '../demo'
import { At, Disc, Loaded, OlympicBar, Platform } from '../shared/weights'
import { feetOn } from '../shared/body'

// Hinged at the hips with a flat back and soft knees, the bar hanging just below them. It is
// rowed to the upper belly, elbows travelling back past the trunk; nothing else moves.
const HIPS: V3 = [0, 0.875, -0.21]
const PITCH = 58
const bar = (k: number): V3 => [0, lerpN(0.46, 0.775, k), lerpN(0.215, 0.085, k)]

/** A plate tree with the spare pairs, and a second bar standing in its holder. */
function Machine() {
  return (
    <>
      <Platform width={2.5} depth={1.5} z={-0.05} />
      <At at={bar}>
        <OlympicBar />
        <Loaded from={0.73} count={1} r={0.225} />
      </At>
      <Beam from={[-0.7, 0.03, -0.75]} to={[0.7, 0.03, -0.75]} w={0.09} d={0.05} face={[0, 1, 0]} />
      <Both>{(s) => <group key={s}>
        <Beam from={[s * 0.62, 0.03, -0.75]} to={[s * 0.62, 0.62, -0.75]} />
        <FloorBar from={[s * 0.62, -0.95]} to={[s * 0.62, -0.55]} />
      </group>}</Both>
      <Tube from={[-0.68, 0.62, -0.75]} to={[0.68, 0.62, -0.75]} r={0.022} />
      {[-0.42, -0.3, 0.3, 0.42].map((x) => <Disc key={x} at={[x, 0.2, -0.75]} r={0.17} thick={0.05} />)}
    </>
  )
}

export const demos = [defineDemo({
  id: 'bent_over_row',
  name: { en: 'Barbell bent-over row', de: 'Vorgebeugtes Rudern mit der Langhantel', fr: 'Rowing barre buste penché', ar: 'التجديف بالبار مع ميل الجذع' },
  phases: ['row', 'lower'],
  view: 118,
  bounds: [[-1.15, 0, -1.0], [1.15, 1.45, 0.7]],
  muscles: { mid_back: 1, lats: 0.9, biceps: 0.6, rear_delts: 0.5, hamstrings: 0.4 },
  pose: (k) => ({
    hips: HIPS,
    pelvis: { pitch: PITCH },
    head: { pitch: -22 },
    girdle: { back: lerpN(-0.02, 0.03, k) },
    legs: feetOn(0.15, -0.02, 10),
    arms: { hand: [0.265, bar(k)[1], bar(k)[2]], axis: [1, 0, 0], palm: [0, 0, -1], elbow: [lerpN(0.4, 0.12, k), lerpN(-0.2, 0.7, k), -1] },
  }),
  expect: [
    { joint: 'elbow', start: [0, 35], end: [75, 120] },
    { joint: 'shoulder', start: [40, 80], end: [0, 30] },
    { joint: 'blades_back', start: [-3, -1], end: [2, 4] },
    { joint: 'trunk', start: [45, 70], end: [45, 70] },
    { joint: 'knee', start: [15, 45], end: [15, 45] },
  ],
  Machine,
})]
