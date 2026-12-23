import { persisted } from '../app/store'
import { type CardioPlan, validCardio } from './plan'
/** The cardio session chosen last: what the cardio screen leads. */
export const cardioPlan = persisted<CardioPlan | null>('gym.cardio.v1', null, validCardio)
