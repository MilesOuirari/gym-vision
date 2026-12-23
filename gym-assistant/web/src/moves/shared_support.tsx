/** Bodies upside down over their hands, and bodies held on two bars: shared by handstands, pikes and L-sits. */
import { DEG } from '../three/vec'
import { FOOT } from '../three/body/proportions'
import { BODY, type DemoPose, type FootOn, type Girdle, type HandOn, type V3 } from '../machines/demo'
import { hipsUnder } from '../machines/shared/cables'
import { Tube } from '../machines/kit'
import { trunkFrom } from './body'

/** Feet on their balls at height `y`, heels lifted by `heel` degrees, and where that puts the ankles. */
function ballsOn(x: number, y: number, z: number, heel: number): { foot: FootOn; ankle: V3 } {
  const c = Math.cos(heel * DEG), n = Math.sin(heel * DEG)
  const high = BODY.ankleHeight - 0.02
  return { foot: { foot: [x, y, z], at: 'ball', heel, knee: [0.05, -0.6, 1] }, ankle: [x, y + 0.02 + high * c + FOOT.ball * n, z + high * n - FOOT.ball * c] }
}

/**
 * Pike: hands and toes stay, the hips are as high as nearly straight legs let them be. Gives the
 * whole pose (without arms) for the middle of the shoulders at `shoulders`.
 */
export function pike(shoulders: V3, feet: { x?: number; y?: number; z: number; heel: number }, { soft = 0.004, girdle = {} as Girdle, head = 0 } = {}): DemoPose {
  const { foot, ankle } = ballsOn(feet.x ?? 0.09, feet.y ?? 0.012, feet.z, feet.heel)
  const leg = BODY.thigh + BODY.shin - soft
  let lo = 60, hi = 185
  for (let i = 0; i < 30; i++) {
    const p = (lo + hi) / 2
    const h = hipsUnder(shoulders, p, 0, girdle)
    if (Math.hypot(ankle[0] - BODY.hipHalf, h[1] - ankle[1], h[2] - ankle[2]) > leg) hi = p; else lo = p
  }
  return { ...trunkFrom(shoulders, lo, { girdle, head }), legs: foot }
}

/** From the shoulder line to the ankles of a straight body. */
export const SHOULDER_TO_ANKLE = BODY.spineLow + BODY.spineHigh[0] + BODY.thigh + BODY.shin - 0.002

/** Shoulders pushed down, away from the ears: straight arms carrying the body on bars. */
export const PRESSED: Girdle = { up: -0.025 }
/** Straight arms on two handles along z, `half` from the middle and `y` high. */
export const onBars = (half: number, y: number, r = 0.02): HandOn => ({ hand: [half, y, 0], axis: [0, 0, 1], palm: [-0.1, -1, 0], elbow: [0.2, 0, -1], r })

// ---------------------------------------------------------------- the flag

/** The upright pole; the body hangs out from it toward +x. */
const POLE = { x: -0.5, z: 0.045, r: 0.024 }
/** Middle of the shoulders, and how high the hands hold above and below it. */
const FLAG: V3 = [0, 1.22, 0]
const HIGH = 0.624, LOW = 0.635

/** Trunk level and sideways, left side up, chest to +z; the left hand pulls above, the right one pushes below. `dip` lets the hips down by degrees. */
export function flag(dip = 0): DemoPose {
  const roll = -90 + dip
  const girdle = { left: { up: 0.02 }, right: { up: 0.035 } }
  // rolled by −90 the head points to −x: the hips are the trunk's length toward +x
  const c = Math.cos(dip * DEG), n = Math.sin(dip * DEG), l = BODY.spineLow + BODY.spineHigh[0]
  return {
    hips: [FLAG[0] + l * c, FLAG[1] - l * n, FLAG[2] - BODY.spineHigh[1]],
    pelvis: { roll }, girdle,
    head: { pitch: 0 },
    arms: {
      left: { hand: [POLE.x, FLAG[1] + HIGH, POLE.z], axis: [0, 1, 0], palm: [-0.4, 0, 1], elbow: [0, 0.3, -1], r: POLE.r },
      right: { hand: [POLE.x, FLAG[1] - LOW, POLE.z], axis: [0, 1, 0], palm: [-0.7, 0, 1], elbow: [0, -0.3, -1], r: POLE.r },
    },
  }
}

/** A steel pole from floor to ceiling height, bolted to a base plate. */
export function Pole() {
  return (
    <>
      <Tube from={[POLE.x, 0.02, POLE.z]} to={[POLE.x, 2.38, POLE.z]} r={POLE.r} finish="touch" name="pole" />
      <Tube from={[POLE.x, 0, POLE.z]} to={[POLE.x, 0.02, POLE.z]} r={0.15} finish="frame" segments={40} />
      <Tube from={[POLE.x, 0.02, POLE.z]} to={[POLE.x, 0.08, POLE.z]} r={0.036} finish="steel" />
      {[0, 1, 2, 3].map((i) => { const a = (i + 0.5) * Math.PI / 2, x = POLE.x + 0.11 * Math.cos(a), z = POLE.z + 0.11 * Math.sin(a); return <Tube key={i} from={[x, 0.02, z]} to={[x, 0.032, z]} r={0.011} finish="steel" segments={6} /> })}
    </>
  )
}
