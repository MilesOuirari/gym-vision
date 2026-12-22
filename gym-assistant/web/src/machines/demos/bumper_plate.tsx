import { Both } from '../kit'
import { defineDemo, lerpN, type V3 } from '../demo'
import { At, Disc, hipsUnder, Loaded, OlympicBar, Platform } from '../shared/weights'
import { feetOn } from '../shared/body'

// Romanian deadlift on a lifting platform: hips travel back, the back stays flat and the bar
// slides down the thighs to just below the knees. The knees stay soft, not squatting.
const pitch = (k: number): number => lerpN(2, 66, k)
const shoulders = (k: number): V3 => [0, lerpN(1.386, 1.075, k), lerpN(0.015, 0.2, k)]
const bar = (k: number): V3 => [0, lerpN(0.768, 0.455, k), lerpN(0.135, 0.125, k)]

/** Spare bumpers of every colour standing in a row. */
function Machine() {
  return (
    <>
      <Platform width={2.5} depth={1.6} z={-0.05} />
      <At at={bar}>
        <OlympicBar />
        <Loaded from={0.73} count={2} r={0.225} thick={0.055} colours={['red', 'accent']} />
      </At>
      <Both>{(s) => <group key={s}>
        {(['red', 'accent', 'touch'] as const).map((c, i) => <Disc key={c} at={[s * (0.45 + i * 0.14), 0.225, -0.72]} r={0.225} thick={0.06 - i * 0.008} style="bumper" colour={c} />)}
      </group>}</Both>
    </>
  )
}

export const demos = [defineDemo({
  id: 'romanian_deadlift',
  name: { en: 'Romanian deadlift with bumper plates', de: 'Rumänisches Kreuzheben mit Bumper-Scheiben', fr: 'Soulevé de terre roumain avec disques bumper', ar: 'الرفعة الرومانية بأقراص مطاطية' },
  phases: ['lower', 'lift'],
  tempo: { out: 1.8, hold: 0.25, back: 1.3, rest: 0.4 },
  view: 118,
  bounds: [[-1.15, 0, -1.0], [1.15, 1.75, 0.7]],
  muscles: { hamstrings: 1, glutes: 1, mid_back: 0.5, forearms: 0.3 },
  pose: (k) => ({
    hips: hipsUnder(shoulders(k), pitch(k)),
    pelvis: { pitch: pitch(k) },
    head: { pitch: lerpN(0, -35, k) },
    legs: { ...feetOn(0.13, 0.0, 8), knee: [0.1, 0, 1] },
    arms: { hand: [0.27, bar(k)[1], bar(k)[2]], axis: [1, 0, 0], palm: [0, 0, -1], elbow: [0.4, 0, -1] },
  }),
  expect: [
    { joint: 'hip', start: [0, 20], end: [70, 100] },
    { joint: 'knee', start: [0, 25], end: [10, 40] },
    { joint: 'trunk', start: [-5, 10], end: [60, 85] },
    { joint: 'elbow', start: [0, 35], end: [0, 35] },
  ],
  Machine,
})]
