import { DEG } from '../../three/vec'
import { lerpN, STANDING_HIP, type HandOn, type V3 } from '../../machines/demo'
import { Beam, Bent, Block, Carry, Tube } from '../../machines/kit'
import { feetOn } from '../../machines/shared/body'
import { Floor } from '../body'
import { defineMove } from '../demo'

// A full backpack hugged to the chest, both arms round it. The load in front lets the trunk stay
// more upright: hips down between the heels, knees over the toes, elbows inside the thighs' line.
const hips = (k: number): V3 => [0, lerpN(STANDING_HIP - 0.006, 0.45, k), lerpN(-0.04, -0.235, k)]
const lean = (k: number): number => lerpN(-2, 30, k)
/** A point fixed to the chest: `up` along the trunk from the hips, `out` in front of it, `x` to the left. */
const onChest = (k: number, x: number, up: number, out: number): V3 => {
  const a = lean(k) * DEG, h = hips(k)
  return [x, h[1] + up * Math.cos(a) - out * Math.sin(a), h[2] + up * Math.sin(a) + out * Math.cos(a)]
}
const PACK = { up: 0.34, out: 0.222, deep: 0.17 }
const FACE = PACK.out + PACK.deep / 2 + 0.018
const hug = (k: number, side: 1 | -1, up: number): HandOn => {
  const a = lean(k) * DEG
  return {
    hand: onChest(k, side * 0.035, up, FACE),
    axis: [0, Math.cos(a), Math.sin(a)],
    palm: [0, Math.sin(a), -Math.cos(a)],
    flat: [-side, 0.15, 0],
    elbow: [side * 0.75, -1, 0.05],
    curl: 'open',
  }
}

/** A day pack: soft rounded body with a domed top, two wide padded shoulder straps on the side that faces out, side pockets and a grab loop. Drawn upright, straps on +z. */
const STRAP: readonly (readonly [number, number])[] = [[0.155, 0.062], [0.13, 0.09], [0.07, 0.097], [-0.01, 0.097], [-0.07, 0.095]]
function Backpack() {
  return (
    <group>
      <Block at={[0, -0.035, 0]} size={[0.3, 0.27, PACK.deep]} radius={0.065} finish="red" solid="soft" name="backpack" />
      <Block at={[0, 0.07, -0.004]} size={[0.27, 0.2, PACK.deep - 0.008]} radius={0.083} finish="red" solid="soft" name="backpack top" />
      {/* padded back panel, and the thicker base */}
      <Block at={[0, -0.01, PACK.deep / 2 - 0.004]} size={[0.23, 0.27, 0.014]} radius={0.007} finish="pad" solid="ignore" />
      <Block at={[0, -0.158, 0]} size={[0.29, 0.035, PACK.deep - 0.012]} radius={0.016} finish="dark" solid="ignore" />
      {[1, -1].map((s) => (
        <group key={s}>
          <Block at={[s * 0.15, -0.085, -0.005]} size={[0.035, 0.13, 0.11]} radius={0.016} finish="dark" solid="ignore" />
          {/* padded strap in short flat lengths, then webbing down to the bottom corner */}
          {STRAP.slice(1).map((q, i) => {
            const p = STRAP[i]
            const x = (y: number): number => s * (0.052 + (0.155 - y) * 0.2)
            return <Beam key={i} from={[x(p[0]), p[0], p[1]]} to={[x(q[0]), q[0], q[1]]} w={0.048} d={0.018} finish="dark" solid="ignore" />
          })}
          <Tube from={[s * 0.097, -0.07, 0.097]} to={[s * 0.132, -0.15, 0.078]} r={0.006} finish="rubber" solid="ignore" />
          <Block at={[s * 0.098, -0.075, 0.104]} size={[0.034, 0.026, 0.012]} radius={0.004} finish="steel" solid="ignore" />
        </group>
      ))}
      {/* sternum strap and the loop to carry it by */}
      <Tube from={[-0.068, 0.075, 0.108]} to={[0.068, 0.075, 0.108]} r={0.005} finish="rubber" solid="ignore" />
      <Bent points={[[-0.04, 0.16, 0.035], [-0.032, 0.198, 0.035], [0.032, 0.198, 0.035], [0.04, 0.16, 0.035]]} r={0.009} finish="dark" tension={0.4} />
    </group>
  )
}

function Machine() {
  return (
    <>
      <Floor z={0} long={1.3} wide={0.9} />
      <Carry
        at={(k) => onChest(k, 0, PACK.up, PACK.out)}
        along={(k) => [0, Math.cos(lean(k) * DEG), Math.sin(lean(k) * DEG)]}
        front={(k) => [0, -Math.sin(lean(k) * DEG), Math.cos(lean(k) * DEG)]}
      >
        <Backpack />
      </Carry>
    </>
  )
}

export const demo = defineMove('backpack_squat', {
  phases: ['lower', 'stand'],
  tempo: { out: 1.9, hold: 0.3, back: 1.3, rest: 0.4 },
  view: 58,
  bounds: [[-0.5, 0, -0.55], [0.5, 1.8, 0.6]],
  muscles: { quads: 1, glutes: 0.9, adductors: 0.5, hamstrings: 0.4, abs: 0.4, lower_back: 0.35, calves: 0.3 },
  pose: (k) => ({
    hips: hips(k),
    pelvis: { pitch: lean(k) },
    head: { pitch: -lean(k) * 0.55 },
    legs: { ...feetOn(0.17, 0, 17), knee: [0.45, 0.25, 1] },
    arms: { left: hug(k, 1, 0.27), right: hug(k, -1, 0.365) },
  }),
  expect: [
    { joint: 'knee', start: [0, 18], end: [100, 135] },
    { joint: 'hip', start: [-5, 15], end: [95, 130] },
    { joint: 'trunk', start: [-6, 10], end: [20, 40] },
    { joint: 'elbow', start: [70, 115], end: [70, 115] },
  ],
  path: false,
  Machine,
})
