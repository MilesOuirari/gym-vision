import type { RigPose } from '../../contracts/figure'
import type { AuthoredAnimation } from '../../three/rig'

// Reverse lunge with dumbbells: the left foot stays planted, the right steps back onto its
// toes and both knees bend to about 90°, then the right leg comes back.
const arms = (lean: number): Pick<RigPose, 'leftShoulder' | 'rightShoulder' | 'leftElbow' | 'rightElbow'> => ({
  leftShoulder: { flex: -lean, abduct: 9 },
  rightShoulder: { flex: -lean, abduct: 9 },
  leftElbow: 6,
  rightElbow: 6,
})
const stand: RigPose = { leftHip: { abduct: 3 }, rightHip: { abduct: 3 }, ...arms(0) }
const stepping: RigPose = {
  pelvis: { pitch: 6 },
  leftHip: { flex: 38, abduct: 3 },
  leftKnee: 42,
  rightHip: { flex: -8, abduct: 3 },
  rightKnee: 52,
  ...arms(6),
}
const down: RigPose = {
  pelvis: { pitch: 6 },
  spine: { pitch: 2 },
  head: { pitch: -6 },
  leftHip: { flex: 95, abduct: 3 },
  leftKnee: 90,
  rightHip: { flex: 3, abduct: 3 },
  rightKnee: 97,
  ...arms(8),
}

export const lunge: AuthoredAnimation = {
  id: 'lunge',
  durationMs: 3400,
  viewAngle: 72,
  prop: 'dumbbells',
  grip: 'neutral',
  plant: 'left',
  keyframes: [
    { t: 0, pose: stand },
    { t: 0.2, pose: stepping },
    { t: 0.44, pose: down },
    { t: 0.54, pose: down },
    { t: 0.8, pose: stepping },
    { t: 1, pose: stand },
  ],
  muscles: { quads: 1, glutes: 0.95, hamstrings: 0.5, adductors: 0.35, calves: 0.3, abs: 0.3, forearms: 0.25 },
}
