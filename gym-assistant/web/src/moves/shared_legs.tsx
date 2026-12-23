/** Positions the split squat and the reverse lunge share: the same bottom, seen from the same front foot. */
import type { FootOn } from '../machines/demo'
import { onBall } from '../machines/shared/weights'

/** Where the left (front) foot stands: the middle of its sole. */
export const FRONT: FootOn = { foot: [0.12, 0, 0.3], forward: [0.05, 0, 1], knee: [0.04, 0.2, 1] }
/** The right foot behind, on its ball: `z` of the ball, heel lifted by `heel` degrees, `lift` off the floor. */
export const behind = (z: number, heel: number, lift = 0): FootOn => ({ ...onBall(-0.12, lift, z, heel), knee: [-0.03, -0.55, 1] })
/** Ball of the back foot when both knees are bent. */
export const BACK_Z = -0.54
/** Arms long by the sides. */
export const ARMS_DOWN = { flex: 2, abduct: 8, bend: 10, palm: [-1, 0, 0] as [number, number, number], axis: [0, 0, 1] as [number, number, number] }
/** The thumb line of a free arm swinging fore and aft, `forearm` degrees forward of hanging: always across the forearm, so the hand never turns over. */
export const thumb = (forearm: number): [number, number, number] => [0, Math.sin((forearm * Math.PI) / 180), Math.cos((forearm * Math.PI) / 180)]
