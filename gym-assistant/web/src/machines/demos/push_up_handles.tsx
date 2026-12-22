import { defineDemo, lerpN, type DemoPose, type V3 } from '../demo'
import { Block, Both, Handle, Mat, Tube } from '../kit'

// Push-up on the handles: one straight line from head to heels, elbows about 45° from the body,
// down until the chest is level with the hands.
const ANKLE: V3 = [0, 0.165, -0.75]
const LEG = 0.87
const BODY_LINE = 1.33
const lie = (shoulderY: number): number => Math.asin((shoulderY - ANKLE[1]) / BODY_LINE)
const HAND: V3 = [0.29, 0.095, ANKLE[2] + BODY_LINE * Math.cos(lie(0.75)) + 0.02]

function pose(k: number): DemoPose {
  const a = lie(lerpN(0.75, 0.43, k))
  return {
    hips: [0, ANKLE[1] + LEG * Math.sin(a), ANKLE[2] + LEG * Math.cos(a)],
    pelvis: { pitch: 90 - a / (Math.PI / 180) },
    head: { pitch: -16 },
    legs: { flex: 0, bend: 2, ankle: -12 },
    arms: { hand: HAND, axis: [0, 0, 1], palm: [0, -1, 0], elbow: [0.6, 0.1, -0.85], curl: 'fist' },
  }
}

function Machine() {
  return (
    <>
      <Mat at={[0, -0.05]} size={[0.75, 1.75]} />
      <Both>{(s) => (
        <group key={s}>
          {[-0.085, 0.085].map((d) => (
            <group key={d}>
              <Tube from={[s * HAND[0], 0.02, HAND[2] + d]} to={[s * HAND[0], HAND[1], HAND[2] + d]} r={0.014} finish="accent" />
              <Tube from={[s * HAND[0] - 0.055, 0.02, HAND[2] + d * 1.35]} to={[s * HAND[0] + 0.055, 0.02, HAND[2] + d * 1.35]} r={0.016} finish="accent" solid="ignore" />
              <Block at={[s * HAND[0], 0.02, HAND[2] + d * 1.2]} size={[0.13, 0.022, 0.05]} radius={0.008} finish="dark" solid="ignore" />
            </group>
          ))}
          <Handle from={[s * HAND[0], HAND[1], HAND[2] - 0.095]} to={[s * HAND[0], HAND[1], HAND[2] + 0.095]} r={0.019} />
        </group>
      )}</Both>
    </>
  )
}

export const demos = [defineDemo({
  id: 'push_up',
  name: { en: 'Push-up on handles', de: 'Liegestütz auf Griffen', fr: 'Pompe sur poignées', ar: 'تمرين الضغط على المقابض' },
  tempo: { out: 1.6, hold: 0.25, back: 1.2, rest: 0.4 },
  phases: ['lower', 'press'],
  view: 68,
  elevation: 16,
  bounds: [[-0.55, 0, -1], [0.55, 1, 1]],
  muscles: { chest: 1, triceps: 0.8, front_delts: 0.7, abs: 0.5 },
  pose,
  expect: [
    { joint: 'elbow', start: [0, 35], end: [80, 125] },
    { joint: 'hip', start: [0, 12], end: [0, 12] },
    { joint: 'knee', start: [0, 12], end: [0, 12] },
  ],
  Machine,
})]
