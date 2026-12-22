import { addScaled, DEG } from '../../three/vec'
import { Beam, Both, Handle, Pivot, Swing, Tube } from '../kit'
import { defineDemo, type V3 } from '../demo'
import { ArmPad, at, CamDrive, elbowRep, ElbowBearings, elev, leftShoulder, LongBase, SeatOnPost } from '../shared/arms'

// One seat, one arm pad and one lever for both movements. The lever carries a crossbar (held
// palms up for curls) with two upright grips on it (palms facing each other for extensions);
// the dial at the elbow sets where it starts: low for curls, high for extensions.
const HIPS: V3 = [0, 0.56, -0.08]
const LEAN = 8
const SLOPE = -33
const S = leftShoulder(HIPS, LEAN)
const CURL_X = 0.265
const GRIP_X = 0.17
const CURL = elbowRep({ shoulder: S, slope: SLOPE, start: 14, end: 124, hold: 'under', handleX: CURL_X })
const PRESS = elbowRep({ shoulder: S, slope: SLOPE, start: 122, end: 9, hold: 'neutral', handleX: GRIP_X })
const E = CURL.elbow
const POST: V3 = [0, E[1] - 0.12, E[2] - 0.03]
const XP = 0.38
const ARM = XP + 0.045

// The lever as it lies for a forearm of elevation 0: where its crossbar is, along the forearm and out of the palm.
const along = (p: V3, e: number): readonly [number, number] => {
  const f = elev(e), n = elev(e + 90)
  const d: V3 = [0, p[1] - E[1], p[2] - E[2]]
  return [d[1] * f[1] + d[2] * f[2], d[1] * n[1] + d[2] * n[2]]
}
const [barF, barN] = along(CURL.grip, CURL.fore)
// The upright grips stand on the crossbar, so the lever trails the forearm a little when they are held.
const [pf, pn] = along(PRESS.grip, PRESS.fore)
const reachOut = Math.hypot(pf, pn)
const gripN = barN + 0.082
const gripF = Math.sqrt(reachOut * reachOut - gripN * gripN)
const PRESS_LEVER = PRESS.fore + (Math.atan2(pn, pf) - Math.atan2(gripN, gripF)) / DEG

/** `lever` is the elevation the lever starts at, `turn` how it moves. The upright grips are where the hands need them. */
function makeMachine(lever: number, turn: (k: number) => number) {
  const on = (f: number, n: number): V3 => addScaled(addScaled(E, elev(lever), f), elev(lever + 90), n)
  const bar = on(barF, barN)
  const up = elev(lever + 90)
  return function Machine() {
    return (
      <>
        <LongBase back={-0.3} front={0.62} />
        <SeatOnPost hips={HIPS} z={-0.06} />
        <Beam from={[0, 0.05, 0.4]} to={POST} w={0.08} d={0.08} />
        <ArmPad shoulder={S} elevation={SLOPE} width={0.6} />
        <ElbowBearings elbow={E} x={XP} post={POST} />
        {/* start-position dial with its holes, fixed to the frame */}
        <Tube from={at(XP + 0.018, E)} to={at(XP + 0.027, E)} r={0.105} finish="dark" segments={40} name="dial" />
        {[-60, -30, 0, 30, 60, 90, 120, 150].map((d) => {
          const p = addScaled(E, elev(d), 0.087)
          return <Tube key={d} from={at(XP + 0.022, p)} to={at(XP + 0.029, p)} r={0.008} finish="steel" solid="ignore" segments={12} />
        })}
        <Swing pivot={E} angle={turn}>
          <Both>{(s) => <group key={s}>
            <Pivot at={at(s * ARM, E)} r={0.05} width={0.03} />
            <Beam from={at(s * ARM, E)} to={at(s * ARM, bar)} w={0.03} d={0.05} face={up} finish="accent" />
            <Handle from={at(s * (CURL_X + 0.06), bar)} to={at(s * (CURL_X - 0.06), bar)} />
            <Tube from={at(s * GRIP_X, on(gripF, barN))} to={at(s * GRIP_X, on(gripF, gripN - 0.06))} r={0.016} finish="accent" solid="ignore" />
            <Handle from={at(s * GRIP_X, on(gripF, gripN - 0.055))} to={at(s * GRIP_X, on(gripF, gripN + 0.065))} r={0.018} />
          </group>}</Both>
          <Tube from={at(-ARM - 0.01, bar)} to={at(ARM + 0.01, bar)} r={0.0135} finish="steel" solid="ignore" />
          <Tube from={at(XP + 0.02, addScaled(E, elev(lever), 0.087))} to={at(XP + 0.085, addScaled(E, elev(lever), 0.087))} r={0.011} finish="red" solid="ignore" />
        </Swing>
        <CamDrive at={at(-(XP + 0.085), E)} stack={[-0.7, 0.3]} lift={(k) => 0.28 * k} />
      </>
    )
  }
}

const body = {
  hips: HIPS,
  pelvis: { pitch: LEAN },
  head: { pitch: -4 },
  legs: { foot: [0.2, 0, 0.36] as V3, forward: [0.2, 0, 1] as V3 },
}
const bounds: readonly [V3, V3] = [[-0.88, 0, -0.45], [0.52, 1.6, 0.78]]

export const demos = [
  defineDemo({
    id: 'biceps_curl',
    name: { en: 'Biceps curl', de: 'Bizepscurl', fr: 'Curl biceps', ar: 'ثني العضلة ذات الرأسين' },
    phases: ['curl', 'lower'],
    tempo: { out: 1.3, hold: 0.45, back: 2.1 },
    view: 56, elevation: 14, bounds,
    muscles: { biceps: 1, forearms: 0.4 },
    pose: (k) => ({ ...body, arms: CURL.arms(k) }),
    expect: [
      { joint: 'elbow', start: [5, 30], end: [110, 135] },
      { joint: 'shoulder', start: [50, 80], end: [50, 80] },
      { joint: 'trunk', start: [0, 20], end: [0, 20] },
    ],
    Machine: makeMachine(CURL.fore, CURL.turn),
  }),
  defineDemo({
    id: 'triceps_extension',
    name: { en: 'Triceps extension', de: 'Trizepsstrecken', fr: 'Extension des triceps', ar: 'تمديد العضلة ثلاثية الرؤوس' },
    phases: ['extend', 'return'],
    tempo: { out: 1.2, hold: 0.45, back: 2 },
    view: 68, elevation: 14, bounds,
    muscles: { triceps: 1, forearms: 0.25 },
    pose: (k) => ({ ...body, arms: { ...PRESS.arms(k), r: 0.018 } }),
    expect: [
      { joint: 'elbow', start: [105, 135], end: [0, 25] },
      { joint: 'shoulder', start: [50, 80], end: [50, 80] },
      { joint: 'trunk', start: [0, 20], end: [0, 20] },
    ],
    Machine: makeMachine(PRESS_LEVER, PRESS.turn),
  }),
]
