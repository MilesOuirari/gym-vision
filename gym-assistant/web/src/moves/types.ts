/** A movement done with the body: calisthenics, training at home, cardio, warming up. */
import type { MuscleId } from '../contracts/body'
import type { BodyPart } from '../train/machines'

/** What a movement trains. Movements of the same job can stand in for each other. */
export type Job = 'push' | 'overhead' | 'dip' | 'pull' | 'row' | 'core' | 'legs' | 'hinge' | 'skill' | 'cardio' | 'warm'

/** What has to be there. Floor space is always there. */
export type Need =
  | 'bar' | 'low_bar' | 'dip_bars' | 'parallettes' | 'rings' | 'pole'
  | 'wall' | 'chair' | 'table' | 'anchor'
  | 'band' | 'dumbbells' | 'backpack' | 'rope' | 'outdoors'

export interface Move {
  id: string
  job: Job
  /** How hard it is, 1 (anyone) … 10 (years of training). */
  level: number
  /** The muscles that do the work, the main one first. */
  main: readonly MuscleId[]
  /** Joints that carry load or bend far under load: left out when one of them hurts. */
  loads: readonly BodyPart[]
  needs: readonly Need[]
  /** Held for seconds instead of repeated. */
  hold: boolean
  /** Done on one side, then on the other. */
  sides: boolean
  /** Leaves the ground, or lands loudly: not for a flat with neighbours below, nor for a sore knee. */
  jump: boolean
  /** Energy use, multiples of sitting still, while doing it. */
  met: number
  /** A usual set, fewest to most: repetitions, or seconds for a hold and for cardio. Per side. */
  range: readonly [number, number]
  /** Counted in seconds although the body moves (jumping jacks, running). */
  timed: boolean
  /** The movement the camera coach can check, if it knows this one. */
  camera?: string
  /** A demonstration that already exists among the machines, instead of src/moves/demos/<id>.tsx. */
  demo?: { equipment: string; n: number }
}
