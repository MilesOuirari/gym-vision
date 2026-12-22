import { defineDemo, lerpN, mixV, type DemoPose } from '../demo'
import { Block, Tube } from '../kit'
import { smooth } from '../shared/functional'

// Single-leg balance on the soft pad: shift over the standing foot, lift the other knee to hip
// height and hold, hips level and trunk tall.
const Y = 0.052
function pose(k: number): DemoPose {
  const e = smooth((k - 0.2) / 0.8)
  const shift = smooth(k / 0.45)
  return {
    hips: [lerpN(0, -0.085, shift), Y + 0.925, -0.01],
    legs: {
      left: { foot: mixV([0.1, Y, 0], [0.11, 0.41, 0.13], e), forward: mixV([0.1, 0, 1], [0.05, -0.35, 1], e), up: mixV([0, 1, 0], [0, 1, 0.35], e) },
      right: { foot: [-0.1, Y, 0], forward: [-0.1, 0, 1] },
    },
    arms: { flex: 4, abduct: lerpN(10, 32, k), bend: 14 },
  }
}

function Machine() {
  return (
    <>
      <Block at={[0, 0.032, 0.01]} size={[0.52, 0.064, 0.42]} radius={0.028} finish="accent" solid="soft" name="pad" />
      {/* the moulded tread of the foam */}
      {Array.from({ length: 9 }, (_, i) => <Tube key={i} from={[-0.23, 0.063, -0.15 + i * 0.04]} to={[0.23, 0.063, -0.15 + i * 0.04]} r={0.0028} finish="frame" solid="ignore" segments={6} />)}
    </>
  )
}

export const demos = [defineDemo({
  id: 'single_leg_balance',
  name: { en: 'Single-leg balance', de: 'Einbeinstand', fr: 'Équilibre sur une jambe', ar: 'التوازن على ساق واحدة' },
  tempo: { out: 1.3, hold: 2, back: 1.3, rest: 0.5 },
  phases: ['balance', 'lower'],
  view: 34,
  bounds: [[-0.75, 0, -0.35], [0.75, 1.85, 0.45]],
  muscles: { calves: 1, shins: 0.8, glutes: 0.8, abs: 0.4, hip_flexors: 0.4 },
  pose,
  expect: [
    { joint: 'knee', side: 'left', start: [0, 35], end: [70, 110] },
    { joint: 'hip', side: 'left', start: [0, 25], end: [60, 100] },
    { joint: 'knee', side: 'right', start: [0, 35], end: [0, 35] },
  ],
  Machine,
})]
