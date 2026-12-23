/** The session that was put together last: what the training screen leads. Survives closing the app. */
import { persisted, useStore } from '../app/store'
import { navigate } from '../app/router'
import { type Session, validSession } from './build'

export const current = persisted<Session | null>('gym.session.v1', null, validSession)
export const useCurrent = (): Session | null => useStore(current)
export const startSession = (s: Session): void => { current.set(s); navigate('/session') }
