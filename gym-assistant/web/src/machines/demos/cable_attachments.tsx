import { Beam, Bent, Block, Cable, FloorBar, Skin, Tube } from '../kit'
import { type DemoPose, defineDemo, jointsOf, lerpN, mixV, STANDING_HIP, type V3 } from '../demo'
import { add, addScaled, normalize, perpendicular, sub } from '../../three/vec'
import { AdjustableColumn, BAR_RING, CableBar, drawn, exitAt, forearm, ringOf, RopeEnds, ropeRing, Stirrup, swing } from '../shared/cables'
import { feetOn } from '../shared/body'

// The attachments themselves are the subject: a peg rack full of them beside a plain cable
// column, and three of them in use, each for the movement it is made for.
type Piece = 'rope' | 'bar' | 'stirrup'
const HEIGHT = 2.15
const RACK_X = -0.78

/** Peg board on two posts, on the figure's right, facing it (+x). The piece in use is missing from its peg. */
function PegRack({ z, used }: { z: number; used: Piece }) {
  const x = RACK_X
  const face = x + 0.02
  const peg = (y: number, d: number, l = 0.075) => (
    <group key={`${y}${d}`}>
      <Tube from={[face, y, z + d]} to={[face + l, y + 0.012, z + d]} r={0.008} finish="steel" />
      <Tube from={[face + l - 0.004, y + 0.012, z + d]} to={[face + l + 0.006, y + 0.013, z + d]} r={0.013} finish="red" solid="ignore" />
    </group>
  )
  const o = face + 0.045 // where things hang
  return (
    <group>
      {[-0.5, 0.5].map((d) => <group key={d}>
        <Beam from={[x - 0.02, 0.04, z + d]} to={[x - 0.02, 1.72, z + d]} w={0.05} d={0.05} />
        <FloorBar from={[x - 0.24, z + d]} to={[x + 0.2, z + d]} w={0.06} />
      </group>)}
      <Beam from={[x - 0.02, 0.4, z - 0.5]} to={[x - 0.02, 0.4, z + 0.5]} w={0.04} d={0.04} face={[0, 1, 0]} />
      <Block at={[x, 1.3, z]} size={[0.025, 0.8, 1.06]} finish="dark" name="board" />
      {[1.62, 1.2].flatMap((y) => [-0.42, -0.14, 0.14, 0.42].map((d) => peg(y, d)))}
      {/* thick rope, doubled over its peg, with rubber stoppers */}
      {used !== 'rope' && <>
        <Bent points={[[o, 1.27, z - 0.48], [o, 1.52, z - 0.46], [o, 1.635, z - 0.42], [o, 1.52, z - 0.38], [o, 1.27, z - 0.36]] as V3[]} r={0.013} finish="touch" tension={0.5} segments={50} />
        {[-0.48, -0.36].map((d) => <Tube key={d} from={[o, 1.28, z + d]} to={[o, 1.24, z + d]} r={0.024} finish="rubber" />)}
      </>}
      {/* stirrup handles on their straps */}
      {[-0.14, ...(used === 'stirrup' ? [] : [0.14])].map((d) => <group key={d}>
        <Cable path={() => [[o, 1.47, z + d - 0.06], [o, 1.625, z + d], [o, 1.47, z + d + 0.06]]} r={0.007} finish="belt" />
        <Tube from={[o, 1.47, z + d - 0.068]} to={[o, 1.47, z + d + 0.068]} r={0.016} finish="touch" />
      </group>)}
      {/* V-handle (close grip triangle) */}
      <Bent points={[[o, 1.63, z + 0.41], [o, 1.5, z + 0.34], [o, 1.39, z + 0.34], [o, 1.36, z + 0.42], [o, 1.39, z + 0.5], [o, 1.5, z + 0.5], [o, 1.63, z + 0.43]] as V3[]} r={0.011} finish="steel" segments={80} />
      {[0.34, 0.5].map((d) => <Tube key={d} from={[o, 1.4, z + d]} to={[o, 1.5, z + d]} r={0.016} finish="touch" />)}
      {/* short straight bar with its swivel, hanging by the ring */}
      {used !== 'bar' && <>
        <Tube from={[o, 1.215, z - 0.42]} to={[o, 1.14, z - 0.42]} r={0.012} finish="steel" />
        <Tube from={[o, 1.13, z - 0.59]} to={[o, 1.13, z - 0.25]} r={0.013} finish="steel" />
        {[-0.53, -0.31].map((d) => <Tube key={d} from={[o, 1.13, z + d - 0.055]} to={[o, 1.13, z + d + 0.055]} r={0.0165} finish="touch" />)}
      </>}
      {/* padded ankle cuff with its metal ring */}
      <mesh position={[o + 0.005, 1.115, z - 0.05]} rotation={[0, Math.PI / 2, 0]} castShadow userData={{ solid: 'ignore' }}><torusGeometry args={[0.05, 0.022, 12, 36]} /><Skin of="pad" /></mesh>
      <mesh position={[o + 0.005, 1.19, z - 0.05]} rotation={[0, Math.PI / 2, 0]} userData={{ solid: 'ignore' }}><torusGeometry args={[0.018, 0.004, 8, 24]} /><Skin of="steel" /></mesh>
      <Tube from={[face, 1.2, z - 0.05]} to={[face + 0.075, 1.212, z - 0.05]} r={0.008} finish="steel" />
      {/* long lat bar across the lower pegs */}
      <Bent points={[[o, 0.9, z - 0.58], [o, 0.985, z - 0.44], [o, 0.985, z + 0.44], [o, 0.9, z + 0.58]] as V3[]} r={0.013} finish="steel" segments={60} />
      {[-0.3, 0.3].map((d) => <Tube key={d} from={[face - 0.01, 0.955, z + d]} to={[face + 0.075, 0.965, z + d]} r={0.008} finish="steel" />)}
    </group>
  )
}

function Station({ z, pulley, end, used }: { z: number; pulley: number; end: (k: number) => V3; used: Piece }) {
  const exit = exitAt([0, z], 180, pulley)
  return (
    <>
      <AdjustableColumn at={[0, z]} yaw={180} pulley={pulley} height={HEIGHT} lift={(k) => drawn(exit, end(0), end(k))} end={end} />
      <Beam from={[0, 0.031, z - 0.17]} to={[0, 0.031, z + 0.12]} w={0.08} d={0.05} face={[0, 1, 0]} />
      <PegRack z={z - 0.55} used={used} />
    </>
  )
}
const shoulderOf = (b: DemoPose): V3 => jointsOf(b).left_shoulder as V3
const barUp = (bar: V3, exit: V3): V3 => normalize(sub(exit, bar))

// ---- rope: pushdown, the two ends spread apart at the bottom
const ROPE_BODY: DemoPose = {
  hips: [0, STANDING_HIP - 0.012, -0.03], pelvis: { pitch: 9 }, head: { pitch: -4 },
  legs: { ...feetOn(0.14, 0.045, 12), knee: [0.15, 0, 1] },
}
const ROPE_Z = 0.74
const ROPE_EXIT = exitAt([0, ROPE_Z], 180, 2.0)
const rope = (k: number) => forearm(shoulderOf(ROPE_BODY), 8, 2, lerpN(104, 9, k), 0, lerpN(0.065, 0.225, k * k))
/** Along the grip toward the thumb: that is where the rope comes in. */
const ropeIn = (k: number): V3 => perpendicular([0, 1, 0.35], rope(k).dir)
const ropeRingAt = (k: number): V3 => ropeRing(addScaled(rope(k).hand, ropeIn(k), 0.045), ROPE_EXIT, 0.31)

// ---- straight bar: straight-arm pulldown, leaning forward from the hips
const BAR_BODY: DemoPose = {
  hips: [0, 0.905, -0.13], pelvis: { pitch: 24 }, head: { pitch: -12 },
  legs: { ...feetOn(0.14, 0.02, 12), knee: [0.15, 0.1, 1] },
}
const BAR_Z = 1.3
const BAR_EXIT = exitAt([0, BAR_Z], 180, 2.0)
const barHand = (k: number): V3 => addScaled(shoulderOf(BAR_BODY), swing([0.01, 0.5, 0.86], [0.01, -1, 0.1], k), 0.634)
const barMid = (k: number): V3 => { const h = barHand(k); return [0, h[1], h[2]] }

// ---- single handle: one-arm row in a split stance
const ONE_BODY = (k: number): DemoPose => ({
  hips: [0, 0.86, -0.08], pelvis: { pitch: 24, yaw: lerpN(-6, 0, k) }, spine: { yaw: lerpN(-8, 4, k) }, head: { pitch: -12, yaw: lerpN(8, -2, k) },
  legs: {
    left: { foot: [0.13, 0.03, -0.42], at: 'ball', up: [0, 0.9, 0.43], forward: [0.12, -0.43, 0.9], knee: [0.12, 0.1, 1] },
    right: { foot: [-0.12, 0, 0.2], forward: [-0.1, 0, 1], knee: [-0.12, 0.3, 1] },
  },
})
const ONE_Z = 1.45
const ONE_EXIT = exitAt([0, ONE_Z], 180, 0.95)
const oneHand = (k: number): V3 => mixV([0.15, 1.03, 0.79], [0.235, 0.975, 0.2], k)
const ONE_AXIS: V3 = [0.12, 1, 0.12]
const restHand = (k: number): V3 => { const j = jointsOf(ONE_BODY(k)); return add(mixV(j.right_hip as V3, j.right_knee as V3, 0.8), [0, 0.088, 0.01]) }

export const demos = [
  defineDemo({
    id: 'rope_pushdown',
    name: { en: 'Rope: triceps pushdown', de: 'Seil: Trizepsdrücken', fr: 'Corde : extension des triceps', ar: 'الحبل: ضغط الترايسبس' },
    phases: ['push', 'return'],
    tempo: { out: 1.3, hold: 0.45, back: 1.9, rest: 0.35 },
    view: 66,
    bounds: [[-1.05, 0, -0.38], [0.45, 2.2, 0.9]],
    muscles: { triceps: 1, forearms: 0.3, abs: 0.2 },
    pose: (k) => {
      const f = rope(k)
      return { ...ROPE_BODY, arms: { hand: f.hand, axis: ropeIn(k), palm: mixV([-1, 0, 0], [-0.8, 0, -0.45], k), elbow: sub(f.elbow, shoulderOf(ROPE_BODY)), r: 0.014 } }
    },
    expect: [
      { joint: 'elbow', start: [85, 120], end: [0, 25] },
      { joint: 'shoulder', start: [5, 30], end: [5, 30] },
      { joint: 'trunk', start: [3, 20], end: [3, 20] },
    ],
    Machine: () => (
      <>
        <Station z={ROPE_Z} pulley={2.0} used="rope" end={ropeRingAt} />
        <RopeEnds ring={ropeRingAt} left={(k) => rope(k).hand} end={(k) => { const i = ropeIn(k); return [-i[0] + 0.25 * k, -i[1], -i[2]] }} />
      </>
    ),
  }),
  defineDemo({
    id: 'straight_arm_pulldown',
    name: { en: 'Straight bar: straight-arm pulldown', de: 'Gerade Stange: Überzug mit gestreckten Armen', fr: 'Barre droite : tirage bras tendus', ar: 'البار المستقيم: سحب بذراعين مستقيمتين' },
    phases: ['pull', 'return'],
    view: 72,
    bounds: [[-1.05, 0, -0.42], [0.45, 2.2, 1.45]],
    muscles: { lats: 1, triceps: 0.4, mid_back: 0.35, rear_delts: 0.3, abs: 0.35 },
    pose: (k) => {
      const d = normalize(sub(barHand(k), shoulderOf(BAR_BODY)))
      return { ...BAR_BODY, arms: { hand: barHand(k), axis: [1, 0, 0], palm: [0, -d[2], d[1]], elbow: [1, 0.1, -0.5] } }
    },
    expect: [
      { joint: 'shoulder', start: [115, 155], end: [10, 45] },
      { joint: 'elbow', start: [5, 35], end: [5, 35] },
      { joint: 'trunk', start: [15, 38], end: [15, 38] },
    ],
    Machine: () => (
      <>
        <Station z={BAR_Z} pulley={2.0} used="bar" end={(k) => addScaled(barMid(k), barUp(barMid(k), BAR_EXIT), BAR_RING)} />
        <CableBar at={barMid} up={(k) => barUp(barMid(k), BAR_EXIT)} width={0.56} />
      </>
    ),
  }),
  defineDemo({
    id: 'one_arm_row',
    name: { en: 'Single handle: one-arm row', de: 'Einzelgriff: einarmiges Rudern', fr: 'Poignée simple : tirage à un bras', ar: 'المقبض المفرد: سحب بذراع واحدة' },
    phases: ['pull', 'return'],
    view: 82,
    works: 'left',
    bounds: [[-1.05, 0, -0.62], [0.45, 2.2, 1.6]],
    muscles: { lats: 1, mid_back: 0.8, biceps: 0.6, rear_delts: 0.5, forearms: 0.3 },
    pose: (k) => ({
      ...ONE_BODY(k),
      girdle: { left: { back: lerpN(-0.025, 0.03, k) }, right: {} },
      arms: {
        left: { hand: oneHand(k), axis: ONE_AXIS, palm: [-1, 0, 0], elbow: [0.18, -0.5, -1] },
        right: { hand: restHand(k), axis: [1, 0, 0.1], palm: [0, -1, -0.1], elbow: [-0.6, 0.1, -0.8], curl: 'open' },
      },
    }),
    expect: [
      { joint: 'elbow', start: [0, 30], end: [80, 125] },
      { joint: 'shoulder', start: [65, 110], end: [0, 45] },
      { joint: 'blades_back', start: [-4, -1], end: [2, 4] },
      { joint: 'trunk', start: [15, 38], end: [15, 38] },
    ],
    Machine: () => (
      <>
        <Station z={ONE_Z} pulley={0.95} used="stirrup" end={(k) => ringOf(oneHand(k), ONE_EXIT, 0.17)} />
        <Stirrup at={oneHand} axis={() => ONE_AXIS} to={ONE_EXIT} />
      </>
    ),
  }),
]
