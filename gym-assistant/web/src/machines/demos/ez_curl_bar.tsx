import { Bent, Both, Tube } from '../kit'
import { defineDemo, lerpN, type V3 } from '../demo'
import { DEG } from '../../three/vec'
import { At, Loaded, PlateTree, Platform, SpringCollar } from '../shared/weights'
import { feetOn } from '../shared/body'

// Standing curl on the inner slopes of the W: elbows stay at the sides, only the forearms move.
const angle = (k: number): number => lerpN(14, 128, k) * DEG
const bar = (k: number): V3 => {
  const a = angle(k)
  return [0, 1.095 - 0.34 * Math.cos(a), 0.005 + 0.34 * Math.sin(a)]
}
/** How far the shaft is cranked out of line, in the plane seen from the front and above. */
const W = (d: number): [number, number] => [-d * 0.75, d * 0.66]
const half: [number, number][] = [[0, 0], [0.045, 0], [0.11, -0.055], [0.19, 0], [0.265, -0.045], [0.33, 0], [0.4, 0]]
const shaft: V3[] = [...half.slice(1).reverse().map(([x, d]): V3 => [-x, ...W(d)]), ...half.map(([x, d]): V3 => [x, ...W(d)])]

function EzBar() {
  return (
    <group>
      <Bent points={shaft} r={0.0145} finish="steel" tension={0.04} segments={200} />
      <Both>{(s) => <group key={s}>
        <Tube from={[s * 0.4, 0, 0]} to={[s * 0.435, 0, 0]} r={0.038} finish="steel" />
        <Tube from={[s * 0.435, 0, 0]} to={[s * 0.62, 0, 0]} r={0.025} finish="steel" />
      </group>}</Both>
    </group>
  )
}

function Machine() {
  return (
    <>
      <Platform width={1.8} depth={1.2} z={0.05} />
      <PlateTree at={[-0.95, -0.35]} face={[1, 0, 0]} />
      <At at={bar}>
        <EzBar />
        <Loaded from={0.44} count={2} r={0.13} thick={0.034} style="iron" collar={false} />
        <Both>{(s) => <SpringCollar key={s} x={s * 0.53} />}</Both>
      </At>
    </>
  )
}

export const demos = [defineDemo({
  id: 'ez_curl',
  name: { en: 'EZ-bar biceps curl', de: 'Bizepscurls mit der SZ-Stange', fr: 'Curl biceps à la barre EZ', ar: 'تمرين البايسبس بالبار المتعرج' },
  phases: ['curl', 'lower'],
  view: 25,
  bounds: [[-1.25, 0, -0.75], [0.75, 1.8, 0.65]],
  muscles: { biceps: 1, forearms: 0.5 },
  pose: (k) => ({
    hips: [0, 0.932, 0],
    head: { pitch: 6 },
    legs: feetOn(0.14, 0, 10),
    arms: { hand: [0.19, bar(k)[1] + W(-0.027)[0], bar(k)[2] + W(-0.027)[1]], axis: [0.08, -0.042, 0.037], palm: [0, Math.sin(angle(k)), Math.cos(angle(k))], elbow: [0.15, -1, -0.45] },
  }),
  expect: [
    { joint: 'elbow', start: [5, 40], end: [110, 145] },
    { joint: 'shoulder', start: [0, 30], end: [0, 35] },
    { joint: 'trunk', start: [-5, 5], end: [-5, 5] },
  ],
  Machine,
})]
