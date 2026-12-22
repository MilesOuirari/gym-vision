import { Carry, KettlebellShape, Mat } from '../kit'
import { defineDemo, lerpN, mixV, type V3 } from '../demo'
import { DEG } from '../../three/vec'
import { onTrunk } from '../shared/weights'
import { feetOn } from '../shared/body'

// Two-handed swing: from the hike back between the legs, the hips snap forward and the bell
// floats to chest height on straight arms. The hips do the work.
const pitch = (k: number): number => lerpN(55, -2, k)
/** Angle of the arms from straight down: behind (−) to level in front. */
const arm = (k: number): number => lerpN(-36, 90, k) * DEG
const hips = (k: number): V3 => mixV([0, 0.79, -0.215], [0, 0.93, -0.005], k)
const shoulder = (k: number): V3 => onTrunk(hips(k), pitch(k), 0.458, 0.025)
const hand = (k: number): V3 => {
  const s = shoulder(k)
  return [0, s[1] - 0.585 * Math.cos(arm(k)), s[2] + 0.585 * Math.sin(arm(k))]
}

function Machine() {
  return (
    <>
      <Mat at={[0, 0]} size={[1.1, 1.0]} />
      {/* the bell hangs on along the line of the arms */}
      <Carry at={hand} along={(k) => [0, Math.cos(arm(k)), -Math.sin(arm(k))]} front={(k) => [0, Math.sin(arm(k)), Math.cos(arm(k))]}>
        <KettlebellShape size={0.105} />
      </Carry>
      {[[-0.75, -0.25, 0.085], [-0.98, -0.12, 0.105], [-1.22, 0.04, 0.125]].map(([x, z, r]) => (
        <group key={x} position={[x, 0.075 + 2 * r, z]}><KettlebellShape size={r} /></group>
      ))}
    </>
  )
}

export const demos = [defineDemo({
  id: 'kettlebell_swing',
  name: { en: 'Kettlebell swing', de: 'Kettlebell-Swing', fr: 'Swing avec kettlebell', ar: 'أرجحة الكيتل بيل' },
  phases: ['swing', 'return'],
  tempo: { out: 0.75, hold: 0.12, back: 0.85, rest: 0.1 },
  view: 72,
  bounds: [[-1.4, 0, -0.65], [0.55, 1.75, 0.95]],
  muscles: { glutes: 1, hamstrings: 1, abs: 0.6, front_delts: 0.3, mid_back: 0.4 },
  pose: (k) => ({
    hips: hips(k),
    pelvis: { pitch: pitch(k) },
    head: { pitch: lerpN(-28, 0, k) },
    legs: { ...feetOn(0.22, 0.0, 18), knee: [0.3, 0, 1] },
    arms: { hand: [0.045, hand(k)[1], hand(k)[2]], axis: [1, 0, 0], palm: [0, -Math.sin(arm(k)), -Math.cos(arm(k))], elbow: [0.8, -0.2, -0.5] },
  }),
  expect: [
    { joint: 'hip', start: [70, 110], end: [0, 15] },
    { joint: 'knee', start: [25, 65], end: [0, 25] },
    { joint: 'shoulder', start: [5, 40], end: [75, 110] },
    { joint: 'elbow', start: [0, 40], end: [0, 40] },
  ],
  Machine,
})]
