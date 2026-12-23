/**
 * Placing a body that has no machine to lead it. In bodyweight work the hands or feet stay where
 * they are and the body moves about them, so each helper starts from what is fixed (hands on the
 * floor, hands on a bar, toes on the floor) and works out where the hips have to be.
 *
 * Angles in degrees, trunk `pitch` as everywhere: 0 upright, 90 face down, −90 on the back,
 * 180 upside down.
 */
import { DEG, addScaled, normalize } from '../three/vec'
import { BODY, type Arm, type DemoPose, type FootOn, type Girdle, type HandOn, type Leg, type LegFree, type V3 } from '../machines/demo'
import { Beam, Block, Mat, Tube } from '../machines/kit'
import { girdled, hipsUnder, Wall } from '../machines/shared/cables'
import { FOOT } from '../three/body/proportions'

export { hipsUnder }

// ---------------------------------------------------------------- hands

/** Straight arm (a hair bent, as arms are): shoulder joint to the middle of a held bar, to the floor under an upright arm. */
export const ARM_TO_BAR = 0.6415
export const ARM_TO_FLOOR = 0.582
/** Shoulder to wrist, and the wrist of a flat hand: behind the palm and above the surface. */
const ARM = 0.5605
const WRIST_BACK = 0.08
const WRIST_UP = 0.025
/** A flat left hand on the floor (or on something `y` high) with its palm over (x, z). `turnOut` turns the fingers outward. */
export function palmOn(x: number, z: number, { y = 0.012, turnOut = 0, elbow = [0.5, 0.15, -1] as V3 } = {}): HandOn {
  const a = turnOut * DEG
  return { hand: [x, y, z], axis: [1, 0, 0], palm: [0, -1, 0], flat: [Math.sin(a), 0, Math.cos(a)], elbow, curl: 'open' }
}
/** Both forearms on the floor, elbows under the shoulders. */
export const forearmsOn = (x: number, zElbow: number): HandOn => ({ hand: [x, 0.045, zElbow + 0.36], axis: [0, 1, 0], palm: [-1, 0, 0], elbow: [0.1, -1, -0.12], curl: 'fist' })

/**
 * Where the middle of the shoulders is when straight arms press down on `hand` (a flat hand from
 * `palmOn`, written for the left) and lean by `lean` degrees: 0 the shoulders are straight above
 * the wrists, + they are in front of them, toward where the fingers point.
 */
export function shouldersOver(hand: HandOn, lean: number): V3 {
  const f = hand.flat ?? [0, 0, 1]
  const wrist: V3 = [hand.hand[0] - f[0] * WRIST_BACK, hand.hand[1] + WRIST_UP, hand.hand[2] - f[2] * WRIST_BACK]
  const wide = wrist[0] - BODY.shoulderHalf
  const long = Math.sqrt(Math.max(0.01, ARM * ARM - wide * wide))
  return [0, wrist[1] + long * Math.cos(lean * DEG), wrist[2] + long * Math.sin(lean * DEG)]
}
/** The same for hands holding a bar or handles at `grip`. `under`: hanging below it. + lean is forward in both cases. */
export function shouldersFrom(grip: V3, lean: number, under = false): V3 {
  const wide = grip[0] - BODY.shoulderHalf
  const long = Math.sqrt(Math.max(0.01, ARM_TO_BAR * ARM_TO_BAR - wide * wide))
  return [0, grip[1] + (under ? -1 : 1) * long * Math.cos(lean * DEG), grip[2] + long * Math.sin(lean * DEG)]
}

/** Trunk and hips for a shoulder position: spread the result into the pose. */
export function trunkFrom(shoulders: V3, pitch: number, { spine = 0, girdle = {} as Girdle, head = 0 } = {}): Pick<DemoPose, 'hips' | 'pelvis' | 'spine' | 'girdle' | 'head'> {
  return { hips: hipsUnder(shoulders, pitch, spine, girdle), pelvis: { pitch }, spine: { pitch: spine }, girdle, head: { pitch: head } }
}

// ---------------------------------------------------------------- legs in the air

export const STRAIGHT: LegFree = { flex: 2, abduct: -4, bend: 3, ankle: 45 }
/** Knees to the chest. */
export const TUCK: LegFree = { flex: 122, abduct: 2, bend: 138, ankle: 35 }
/** Hips open to a right angle, knees bent: the advanced tuck. */
export const OPEN_TUCK: LegFree = { flex: 88, abduct: 2, bend: 112, ankle: 35 }
export const STRADDLE: LegFree = { flex: 14, abduct: 46, bend: 4, ankle: 45 }

// ---------------------------------------------------------------- toes on the floor

const ALONG = BODY.thigh + BODY.shin - 0.002
/** The sole when the body leans on its toes: up along the body, toes pressed into the floor. */
export function onToes(x: number, y: number, z: number, line: number): { foot: FootOn; ankle: V3 } {
  // the foot stands on its ball, tipped so that the ankle keeps close to a right angle
  const tip = Math.min(78, Math.max(48, 72 - line * 0.6)) * DEG
  const up: V3 = [0, Math.cos(tip), Math.sin(tip)]
  const forward: V3 = [0, -Math.sin(tip), Math.cos(tip)]
  const foot: V3 = [x, y + 0.048, z]
  const ankle = addScaled(addScaled(foot, up, BODY.ankleHeight), forward, -FOOT.ball)
  return { foot: { foot, at: 'ball', up, forward, knee: [0, -1, 0.15] }, ankle }
}

/**
 * The body as one straight line on its toes, face down (push-up, plank): hips, trunk and legs for
 * shoulders at height `shoulderY`. `toeZ` is where the toes stand, `toeY` the height they stand
 * on, `sag` bends the hips (+ hips up), `feet` half the distance between the feet.
 */
export function plankLine(shoulderY: number, { toeZ = -1.2, toeY = 0, sag = 0, feet = 0.075, head = -14, girdle = {} as Girdle } = {}): DemoPose {
  let line = 15
  let hips: V3 = [0, 0, 0]
  let foot = onToes(feet, toeY, toeZ, line)
  for (let i = 0; i < 12; i++) {
    foot = onToes(feet, toeY, toeZ, line)
    const leg = (line + sag) * DEG
    hips = [0, foot.ankle[1] + ALONG * Math.sin(leg), foot.ankle[2] + ALONG * Math.cos(leg)]
    const trunk = (line - sag) * DEG
    const s = girdled([0, hips[1] + Math.hypot(...BODY.spineHigh) * 0 + (BODY.spineLow + BODY.spineHigh[0]) * Math.sin(trunk) - BODY.spineHigh[1] * Math.cos(trunk), 0], 90 - (line - sag), girdle)
    line += (shoulderY - s[1]) / 1.32 / DEG
  }
  return { hips, pelvis: { pitch: 90 - (line - sag) }, girdle, head: { pitch: head }, legs: foot.foot }
}
/** Middle of the shoulders of a pose with a straight trunk. */
export function shoulderOf(p: DemoPose): V3 {
  const a = (p.pelvis?.pitch ?? 0) * DEG
  const u = BODY.spineLow + BODY.spineHigh[0], f = BODY.spineHigh[1]
  return girdled([0, p.hips[1] + u * Math.cos(a) - f * Math.sin(a), p.hips[2] + u * Math.sin(a) + f * Math.cos(a)], p.pelvis?.pitch ?? 0, (p.girdle as Girdle | undefined) ?? {})
}

/** A knee on the floor with the shin lying behind it, for the left leg: hip bend from trunk and thigh. */
export function kneeOn(pitch: number, thighBack: number, ankle = 40): LegFree {
  // thighBack: how far the thigh leans back from vertical (hips in front of the knee)
  return { flex: pitch - thighBack, bend: 90 - thighBack, ankle }
}
/** Hip height and place for a knee on the floor at `z`. */
export function hipsOverKnee(z: number, thighBack: number, mat = 0.012): V3 {
  const a = thighBack * DEG
  return [0, mat + 0.052 + (BODY.thigh - 0.003) * Math.cos(a), z + BODY.thigh * Math.sin(a)]
}

// ---------------------------------------------------------------- small movement

/** Breathing for something that is held: −1 … 1 over one cycle. */
export const breath = (t: number): number => Math.sin(2 * Math.PI * t)
/** Up and down in a jump: 0 on the floor from `off` to `on` … 1 at the top, a true parabola. */
export function flight(t: number, off: number, on: number): number {
  const u = (t - off) / (on - off)
  return u <= 0 || u >= 1 ? 0 : 4 * u * (1 - u)
}

/** The other side of a pose half. */
export const mirrorLeg = (l: Leg): Leg => ('foot' in l ? { ...l, foot: [-l.foot[0], l.foot[1], l.foot[2]], up: l.up && [-l.up[0], l.up[1], l.up[2]], forward: l.forward && [-l.forward[0], l.forward[1], l.forward[2]], knee: l.knee && [-l.knee[0], l.knee[1], l.knee[2]] } : l)
export const mirrorArm = (a: Arm): Arm => ('hand' in a ? { ...a, hand: [-a.hand[0], a.hand[1], a.hand[2]], axis: [-a.axis[0], a.axis[1], a.axis[2]], palm: [-a.palm[0], a.palm[1], a.palm[2]], elbow: a.elbow && [-a.elbow[0], a.elbow[1], a.elbow[2]], flat: a.flat && [-a.flat[0], a.flat[1], a.flat[2]] } : a)

// ---------------------------------------------------------------- what stands around

/** The mat every floor movement is done on. */
export const Floor = ({ z = 0, long = 1.9, wide = 0.72 }: { z?: number; long?: number; wide?: number }) => <Mat at={[0, z]} size={[wide, long]} />

/** The calisthenics bar, as in a park: two posts and a thin bar with nothing above or behind it. Bar along x at height `y`, z = 0. */
export const BAR = { y: 2.32, r: 0.016 } as const
export function HighBar({ y = BAR.y, half = 0.72 }: { y?: number; half?: number }) {
  return (
    <>
      {[-1, 1].map((s) => (
        <group key={s}>
          <Tube from={[s * half, 0, 0]} to={[s * half, y + 0.05, 0]} r={0.034} segments={28} />
          <Tube from={[s * half, y + 0.05, 0]} to={[s * half, y + 0.062, 0]} r={0.037} finish="dark" segments={28} solid="ignore" />
          <Tube from={[s * (half - 0.07), y, 0]} to={[s * (half + 0.045), y, 0]} r={0.027} finish="dark" segments={24} solid="ignore" />
          <Tube from={[s * half, 0, 0]} to={[s * half, 0.014, 0]} r={0.12} finish="dark" segments={32} solid="ignore" />
        </group>
      ))}
      <Tube from={[-half, y, 0]} to={[half, y, 0]} r={BAR.r} finish="touch" name="bar" />
    </>
  )
}
/** A plain chair or box edge, front edge at `z`, facing +z or (turn) −z: what is at home everywhere. */
export function Chair({ z, y = 0.45, face = 1, wide = 0.44 }: { z: number; y?: number; face?: 1 | -1; wide?: number }) {
  const d = 0.42, c = z - face * (d / 2), h = wide / 2
  return (
    <>
      <Block at={[0, y - 0.02, c]} size={[wide, 0.04, d]} radius={0.014} finish="wood" name="seat" />
      {[-1, 1].map((sx) => [0, 1].map((back) => {
        const zz = z - face * (back ? d - 0.03 : 0.03)
        return <Beam key={`${sx}${back}`} from={[sx * (h - 0.025), 0, zz]} to={[sx * (h - 0.025), back ? y + 0.44 : y - 0.03, back ? zz - face * 0.045 : zz]} w={0.034} d={0.034} finish="wood" solid="ignore" />
      }))}
      {[0.2, 0.36].map((up) => <Beam key={up} from={[-h + 0.03, y + up, z - face * (d + 0.008 + up * 0.05)]} to={[h - 0.03, y + up, z - face * (d + 0.008 + up * 0.05)]} w={0.07} d={0.016} face={[0, 1, 0]} finish="wood" solid="ignore" />)}
    </>
  )
}
export { Wall }

/** The arm's direction for free arms held out: unit vector helper. */
export const dirOf = (x: number, y: number, z: number): V3 => normalize([x, y, z])
