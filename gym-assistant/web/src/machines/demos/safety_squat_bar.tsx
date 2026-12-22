import { Bent, Both, Handle, Tube } from '../kit'
import { defineDemo, lerpN, type V3 } from '../demo'
import { Rack } from '../shared/gear'
import { Disc, OnBody, onTrunk, Platform, SpringCollar } from '../shared/weights'
import { feetOn } from '../shared/body'

// The padded yoke sits on the upper back and over the shoulders; the hands only steady the
// short forward handles. Sit down between the hips, chest up, then stand.
const pitch = (k: number): number => lerpN(3, 36, k)
const hips = (k: number): V3 => [0, lerpN(0.938, 0.49, k), lerpN(-0.01, -0.235, k)]
/** Where the bar's frame hangs on the trunk: its origin is at the base of the neck. */
const origin = (k: number): V3 => onTrunk(hips(k), pitch(k), 0.475, -0.06)
const GRIP = { u: -0.135, f: 0.37, x: 0.15 }

/** Drawn on the trunk: x left, y up the spine, z forward. */
function SafetyBar() {
  return (
    <group>
      <Tube from={[-0.46, 0, -0.05]} to={[0.46, 0, -0.05]} r={0.018} finish="steel" solid="ignore" />
      {/* the neck pad and the two arms over the shoulders */}
      <Tube from={[-0.14, 0, -0.05]} to={[0.14, 0, -0.05]} r={0.045} finish="pad" solid="ignore" />
      <Both>{(s) => <group key={s}>
        <Bent points={[[s * 0.11, 0.0, -0.045], [s * 0.125, 0.045, 0.04], [s * 0.13, 0.012, 0.13], [s * 0.13, -0.075, 0.19]]} r={0.038} finish="pad" tension={0.5} />
        <Bent points={[[s * 0.13, -0.075, 0.19], [s * 0.14, -0.13, 0.27], [s * GRIP.x, GRIP.u, GRIP.f - 0.07]]} r={0.016} finish="dark" />
        <Handle from={[s * GRIP.x, GRIP.u, GRIP.f - 0.08]} to={[s * GRIP.x, GRIP.u, GRIP.f + 0.07]} />
        {/* cambered ends: the sleeves sit below and ahead of the shaft */}
        <Bent points={[[s * 0.45, 0, -0.05], [s * 0.5, -0.02, -0.03], [s * 0.55, -0.13, 0.06], [s * 0.61, -0.15, 0.07]]} r={0.022} finish="steel" tension={0.1} />
        <Tube from={[s * 0.6, -0.15, 0.07]} to={[s * 0.9, -0.15, 0.07]} r={0.025} finish="steel" />
        <Tube from={[s * 0.6, -0.15, 0.07]} to={[s * 0.64, -0.15, 0.07]} r={0.038} finish="steel" />
        <Disc at={[s * 0.667, -0.15, 0.07]} r={0.225} thick={0.05} style="bumper" />
        <group position={[0, -0.15, 0.07]}><SpringCollar x={s * 0.71} /></group>
      </group>}</Both>
    </group>
  )
}

function Machine() {
  return (
    <>
      <Platform width={2.2} depth={1.5} z={-0.1} />
      <Rack z={-0.72} width={1.1} height={1.75} hooks={1.38} half />
      <OnBody at={origin} pitch={pitch}><SafetyBar /></OnBody>
    </>
  )
}

export const demos = [defineDemo({
  id: 'safety_bar_squat',
  name: { en: 'Safety-bar squat', de: 'Kniebeuge mit der Safety-Squat-Stange', fr: 'Squat à la barre de sécurité', ar: 'القرفصاء بالبار الآمن' },
  phases: ['lower', 'press'],
  tempo: { out: 1.8, hold: 0.25, back: 1.4, rest: 0.4 },
  path: false,
  view: 60,
  bounds: [[-1.0, 0, -1.2], [1.0, 1.85, 0.6]],
  muscles: { quads: 1, glutes: 1, hamstrings: 0.4, abs: 0.4 },
  pose: (k) => ({
    hips: hips(k),
    pelvis: { pitch: pitch(k) },
    head: { pitch: lerpN(0, -20, k) },
    legs: { ...feetOn(0.19, 0, 16), knee: [0.3, 0, 1] },
    arms: { hand: onTrunk(hips(k), pitch(k), 0.475 + GRIP.u, GRIP.f - 0.06, GRIP.x), axis: [0, Math.sin((-pitch(k) * Math.PI) / 180), Math.cos((pitch(k) * Math.PI) / 180)], palm: [-1, 0, 0], elbow: [0.6, -1, -0.1] },
  }),
  expect: [
    { joint: 'knee', start: [0, 15], end: [100, 135] },
    { joint: 'hip', start: [0, 20], end: [95, 130] },
    { joint: 'trunk', start: [0, 12], end: [25, 45] },
  ],
  Machine,
})]
