import { defineDemo, jointsOf, lerpN, type DemoPose, type V3 } from '../demo'
import { add } from '../../three/vec'
import { Mat, Shift, Tube } from '../kit'
import { feetOn } from '../shared/body'

// Rolling the upper back: the roller across the shoulder blades, head held in the hands, hips just
// off the floor; the feet push the body slowly over it and draw it back.
const R = 0.075
const Z = -0.34

function pose(k: number): DemoPose {
  const body: DemoPose = {
    hips: [0, 0.25, lerpN(0, -0.13, k)],
    pelvis: { pitch: -99 },
    spine: { pitch: 6 },
    head: { pitch: 16 },
    legs: { ...feetOn(0.14, 0.47, 8), knee: [0.1, 1, 0.4] },
  }
  const j = jointsOf(body)
  const arm = (s: 1 | -1) => ({
    hand: add(s === 1 ? j.left_ear : j.right_ear, [-s * 0.01, -0.035, -0.08]),
    axis: [0, 0.3, -1] as V3, palm: [-s * 0.3, 1, 0] as V3, elbow: [s * 0.8, 0.45, 0.4] as V3, curl: 'relaxed' as const,
  })
  return { ...body, arms: { left: arm(1), right: arm(-1) } }
}

function Machine() {
  return (
    <>
      <Mat at={[0, -0.15]} size={[0.66, 1.6]} />
      <Shift by={(k) => [0, 0, -0.065 * k]}>
        <Tube from={[-0.3, R + 0.012, Z]} to={[0.3, R + 0.012, Z]} r={R} finish="accent" solid="soft" segments={40} name="foam roller" />
        {/* ridges, and the hollow ends */}
        {Array.from({ length: 9 }, (_, i) => <Tube key={i} from={[-0.25 + i * 0.0625 - 0.01, R + 0.012, Z]} to={[-0.25 + i * 0.0625 + 0.01, R + 0.012, Z]} r={R + 0.006} finish="frame" solid="ignore" segments={40} />)}
        {[1, -1].map((s) => <Tube key={s} from={[s * 0.298, R + 0.012, Z]} to={[s * 0.303, R + 0.012, Z]} r={R * 0.45} finish="dark" solid="ignore" segments={28} />)}
      </Shift>
    </>
  )
}

export const demos = [defineDemo({
  id: 'upper_back_roll',
  name: { en: 'Upper-back rolling', de: 'Oberen Rücken ausrollen', fr: 'Auto-massage du haut du dos', ar: 'تدليك أعلى الظهر بالأسطوانة' },
  tempo: { out: 2.2, hold: 0.5, back: 2.2, rest: 0.4 },
  phases: ['roll', 'return'],
  view: 82,
  elevation: 14,
  bounds: [[-0.45, 0, -1], [0.45, 0.75, 0.75]],
  muscles: { mid_back: 1, lats: 0.4, glutes: 0.3, quads: 0.3 },
  pose,
  expect: [
    { joint: 'knee', start: [95, 140], end: [65, 105] },
  ],
  Machine,
})]
