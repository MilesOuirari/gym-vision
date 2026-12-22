/** Ways of placing the body that many machines share. */
import { BODY, CONTACT, type FootOn, type V3 } from '../demo'
import { add, addScaled, DEG } from '../../three/vec'

/** Both feet flat on the floor. `half` is half the distance between them, `out` how far the toes turn out (degrees). */
export function feetOn(half = 0.14, z = 0, out = 10, y = 0): FootOn {
  return { foot: [half, y, z], forward: [Math.sin(out * DEG), 0, Math.cos(out * DEG)] }
}

/** The trunk of a figure whose pelvis is pitched by `pitch`: the direction hips→head, and the direction its chest faces. */
export function trunkOf(pitch: number): { up: V3; front: V3 } {
  const a = pitch * DEG
  return { up: [0, Math.cos(a), Math.sin(a)], front: [0, -Math.sin(a), Math.cos(a)] }
}

/** Where to put a <Cushion> behind the trunk: `along` metres from the hips toward the head. Spread the result: <Cushion {...backPad(HIPS, PITCH, 0.3)} size={[0.36, 0.6]} />. */
export function backPad(hips: V3, pitch: number, along = 0.3): { at: V3; normal: V3; long: V3 } {
  const { up, front } = trunkOf(pitch)
  return { at: addScaled(addScaled(hips, up, along), front, -(CONTACT.hipToBack + 0.006)), normal: front, long: up }
}
/** The same for a pad in front of the chest (chest-supported rows and rear-delt machines). */
export function chestPad(hips: V3, pitch: number, along = 0.36): { at: V3; normal: V3; long: V3 } {
  const { up, front } = trunkOf(pitch)
  return { at: addScaled(addScaled(hips, up, along), front, CONTACT.chestToPad + 0.012), normal: [-front[0], -front[1], -front[2]], long: up }
}
/** A seat under the hips. */
export function seatPad(hips: V3, forward = 0.12): { at: V3; normal: V3; long: V3 } {
  return { at: add(hips, [0, -CONTACT.hipToSeat, forward]), normal: [0, 1, 0], long: [0, 0, 1] }
}

/** Middle of the shoulder line when the trunk is straight, for a given hip point and pelvis pitch. */
export function shouldersOf(hips: V3, pitch: number): V3 {
  const { up, front } = trunkOf(pitch)
  return addScaled(addScaled(hips, up, 0.4584), front, 0.025)
}
/** Half the distance between the shoulder joints. */
export const SHOULDER_HALF = BODY.shoulderHalf
