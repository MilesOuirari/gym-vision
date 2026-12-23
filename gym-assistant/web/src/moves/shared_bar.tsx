/** What the hanging movements share: hands on the high bar and a body hanging from straight arms. */
import type { DemoPose, Girdle, HandOn, V3 } from '../machines/demo'
import { BAR, HighBar, shouldersFrom, trunkFrom } from './body'

/** Overhand on the bar, `half` metres from the middle. The palm looks forward however the body turns below. */
export const over = (half: number, elbow: V3 = [0.8, -0.6, -0.2]): HandOn => ({ hand: [half, BAR.y, 0], axis: [1, 0, 0], palm: [0, 0, 1], elbow })

/**
 * Hanging from straight arms. `lean` is where the shoulders are: 0 under the bar, − behind it,
 * + in front of it; it is chosen so that the centre of mass is under the hands.
 */
export function hang(hands: HandOn, lean: number, pitch: number, o: { spine?: number; girdle?: Girdle; head?: number } = {}): DemoPose {
  return { ...trunkFrom(shouldersFrom(hands.hand, lean, true), pitch, o), arms: hands }
}

/** The bar for hands set very wide: the posts stand further out. */
export const WideBar = () => <HighBar half={0.95} />
