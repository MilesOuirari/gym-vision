import { defineDemo, type V3 } from '../demo'
import { Mat } from '../kit'
import { Ribbon } from '../shared/functional'
import { feetOn } from '../shared/body'

// Band pull-apart: arms long at shoulder height, hands swept out to the sides by squeezing the
// shoulder blades, until the band touches the chest.
const Y = 1.4
const hand = (k: number): V3 => {
  const a = (3 + 79 * k) * (Math.PI / 180)
  return [0.2 + 0.642 * Math.sin(a), Y, 0.02 + 0.642 * Math.cos(a)]
}
/** One side of the flat loop: from fist to fist, with the spare end of the loop sticking out beyond each. */
const strand = (k: number, dy: number): V3[] => {
  const [x, y, z] = hand(k)
  return [[-x - 0.11, y + dy * 0.2, z], [-x - 0.05, y + dy, z], [-x, y + dy * 0.7, z], [-x / 2, y + dy, z], [0, y + dy, z], [x / 2, y + dy, z], [x, y + dy * 0.7, z], [x + 0.05, y + dy, z], [x + 0.11, y + dy * 0.2, z]]
}

function Machine() {
  return (
    <>
      <Ribbon wide={[0, 1, 0]} width={0.026} points={(k) => strand(k, 0.035)} />
      <Ribbon wide={[0, 1, 0]} width={0.026} points={(k) => strand(k, -0.035)} />
      <Mat size={[1.3, 0.8]} />
    </>
  )
}

export const demos = [defineDemo({
  id: 'pull_apart',
  name: { en: 'Band pull-apart', de: 'Band Pull-apart', fr: 'Écartement d’élastique', ar: 'سحب الشريط للجانبين' },
  tempo: { out: 1.4, hold: 0.5, back: 1.8, rest: 0.3 },
  phases: ['pull', 'return'],
  view: 25,
  elevation: 16,
  bounds: [[-1, 0, -0.45], [1, 1.8, 0.75]],
  muscles: { rear_delts: 0.8, mid_back: 1, side_delts: 0.5, upper_traps: 0.3 },
  pose: (k) => ({
    hips: [0, 0.93, 0],
    legs: feetOn(0.14, 0, 10),
    arms: {
      hand: hand(k),
      axis: [Math.cos((3 + 79 * k) * (Math.PI / 180)), 0, -Math.sin((3 + 79 * k) * (Math.PI / 180))],
      palm: [0, -1, 0],
      elbow: [0.2, -1, -0.3],
      curl: 'fist',
    },
  }),
  expect: [
    { joint: 'shoulder_out', start: [-15, 15], end: [55, 90] },
    { joint: 'shoulder', start: [70, 100], end: [70, 100] },
    { joint: 'elbow', start: [0, 35], end: [0, 35] },
  ],
  Machine,
})]
