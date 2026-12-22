import { Beam, Block, Both, Carry, Skin, Tube } from '../kit'
import { defineDemo, lerpN, type V3 } from '../demo'
import { addScaled, cross, DEG } from '../../three/vec'
import { dip, Gallows, pullUp, Strap } from '../shared/cables'

// Two wooden rings on long straps. The hand closes around the lowest point of the ring; the ring
// turns with it. Dip: rings at hip height. Pull-up: straps shortened, rings overhead.
const TOP = 2.86
const R = 0.1025
type Way = (k: number) => { at: V3; /** Grip line, degrees from sideways (0) to forward (90), and beyond when turned out. */ turn: number }
const axisOf = (turn: number): V3 => [Math.cos(turn * DEG), 0, Math.sin(turn * DEG)]

/** `tilt`: the forearm inside the ring presses its upper edge outward. */
function Rings({ way, spare, tilt = 0 }: { way: Way; spare: number; tilt?: number }) {
  const hang = way(0).at
  return (
    <>
      <Gallows height={TOP} half={0.78} />
      <Both>{(s) => {
        const up: V3 = [s * Math.sin(tilt * DEG), Math.cos(tilt * DEG), 0]
        const at = (k: number, d = 0): V3 => { const p = way(k).at; return addScaled([s * p[0], p[1], p[2]], up, d) }
        const top: V3 = [s * (hang[0] + 0.02 + 2 * R * Math.sin(tilt * DEG)), TOP + 0.005, 0]
        const axis = (k: number): V3 => { const a = axisOf(way(k).turn); return [s * a[0], a[1], a[2]] }
        return (
          <group key={s}>
            <Strap finish="accent" from={(k) => at(k, 2 * R + 0.012)} to={() => top} w={0.03} />
            {/* strap round the beam, cam buckle and the loose end */}
            <Block at={[top[0], TOP + 0.04, 0]} size={[0.034, 0.094, 0.094]} radius={0.004} finish="accent" solid="ignore" />
            <Block at={[top[0], TOP - 0.16, -0.008]} size={[0.045, 0.055, 0.022]} finish="steel" solid="ignore" name="buckle" />
            <Tube from={[top[0] + s * 0.02, TOP - 0.16, -0.01]} to={[top[0] + s * 0.07, TOP - 0.17 - spare, -0.03]} r={0.006} finish="accent" solid="ignore" />
            <Carry at={(k) => at(k, R)} along={() => up} front={(k) => cross(axis(k), up)}>
              <mesh castShadow receiveShadow name="ring" userData={{ solid: 'ignore' }}>
                <torusGeometry args={[R, 0.0145, 16, 56]} />
                <Skin of="wood" />
              </mesh>
              <Block at={[0, R, 0]} size={[0.034, 0.036, 0.036]} radius={0.004} finish="accent" solid="ignore" />
            </Carry>
          </group>
        )
      }}</Both>
      <Beam from={[-0.78, 0.031, 0]} to={[0.78, 0.031, 0]} w={0.06} d={0.05} face={[0, 1, 0]} />
    </>
  )
}

const LOW = 1.16
const HIGH = 2.3
// at the top of the dip the rings are turned out, thumbs away from the body
const dipWay: Way = (k) => ({ at: [lerpN(0.275, 0.285, k), LOW, 0], turn: lerpN(66, 88, k) })
// hanging, the palms look forward; on the way up they turn to face each other
const pullWay: Way = (k) => ({ at: [lerpN(0.25, 0.265, k), HIGH, 0], turn: lerpN(-12, -78, k) })

export const demos = [
  defineDemo({
    id: 'ring_dip',
    name: { en: 'Ring dip', de: 'Dips an den Ringen', fr: 'Dips aux anneaux', ar: 'الغطس على الحلق' },
    phases: ['lower', 'press'],
    tempo: { out: 2, hold: 0.3, back: 1.4, rest: 0.6 },
    view: 50,
    bounds: [[-0.9, 0, -0.65], [0.9, 2.96, 0.65]],
    muscles: { chest: 0.9, triceps: 1, front_delts: 0.7, side_delts: 0.3, abs: 0.4, biceps: 0.25, forearms: 0.35 },
    pose: (k) => {
      const w = dipWay(k)
      const p = dip(LOW, w.at[0], 0, k)
      return {
        ...p,
        arms: { hand: w.at, axis: axisOf(w.turn), palm: [-0.05, -1, 0], elbow: [0.12, 0.1, -1] },
        legs: { flex: lerpN(12, 30, k), abduct: -4, bend: 5, ankle: 32 },
      }
    },
    expect: [
      { joint: 'elbow', start: [0, 25], end: [80, 112] },
      { joint: 'shoulder', start: [0, 25], end: [50, 85] },
      { joint: 'blades_up', start: [-3, 0], end: [1, 3] },
      { joint: 'trunk', start: [0, 15], end: [15, 38] },
      { joint: 'knee', start: [0, 15], end: [0, 15] },
    ],
    Machine: () => <Rings way={dipWay} spare={0.35} tilt={19} />,
  }),
  defineDemo({
    id: 'ring_pull_up',
    name: { en: 'Ring pull-up', de: 'Klimmzug an den Ringen', fr: 'Traction aux anneaux', ar: 'العقلة على الحلق' },
    phases: ['pull', 'lower'],
    tempo: { out: 1.4, hold: 0.35, back: 2.1, rest: 0.45 },
    view: 142,
    bounds: [[-0.9, 0, -0.65], [0.9, 2.96, 0.65]],
    muscles: { lats: 1, biceps: 0.8, mid_back: 0.6, rear_delts: 0.35, forearms: 0.55, abs: 0.35 },
    pose: (k) => {
      const w = pullWay(k)
      const p = pullUp([HIGH, 0], w.at[0], k)
      const a = axisOf(w.turn)
      return { ...p, arms: { hand: w.at, axis: a, palm: [a[2], 0, a[0]], elbow: [lerpN(0.8, 0.45, k), -1, lerpN(0.12, 0.05, k)] } }
    },
    expect: [
      { joint: 'elbow', start: [0, 30], end: [115, 150] },
      { joint: 'shoulder', start: [150, 180], end: [5, 48] },
      { joint: 'blades_up', start: [2, 5], end: [-3, 0] },
      { joint: 'trunk', start: [-12, 6], end: [-25, -2] },
    ],
    Machine: () => <Rings way={pullWay} spare={0.5} />,
  }),
]
