import { ExtrudeGeometry, Shape } from 'three'
import { defineDemo, jointsOf, lerpN, type DemoPose, type V3 } from '../demo'
import { add, addScaled, mid, normalize, perpendicular, sub } from '../../three/vec'
import { Mat, Skin, Tube } from '../kit'
import { smooth } from '../shared/functional'
import { feetOn } from '../shared/body'

// Sit-up over the contoured pad: from a slight arch, shoulders on the floor, curl up to sitting.
function pose(k: number): DemoPose {
  const pitch = lerpN(-93, -6, k)
  const body: DemoPose = {
    hips: [0, 0.11, 0],
    pelvis: { pitch },
    spine: { pitch: lerpN(-10, 16, k) + 14 * Math.sin(Math.PI * smooth(k * 1.6)) },
    head: { pitch: lerpN(2, 4, k) },
    legs: { ...feetOn(0.14, 0.52, 8), knee: [0.15, 1, 0.3] },
  }
  // arms crossed on the chest, moving with the trunk
  const j = jointsOf(body)
  const top = mid(j.left_shoulder, j.right_shoulder)
  const up = normalize(sub(top, mid(j.left_hip, j.right_hip)))
  const front = perpendicular([0, up[2] * -1, up[1]] as V3, up, [0, 1, 0])
  const chest = (x: number, f: number): V3 => add(addScaled(addScaled(top, up, -0.11), front, f), [x, 0, 0])
  const arm = (s: 1 | -1) => ({ hand: chest(-s * 0.09, s === 1 ? 0.17 : 0.145), axis: [0, up[1], up[2]] as V3, palm: [0, -front[1], -front[2]] as V3, elbow: addScaled(addScaled([s * 0.7, 0, 0], up, -1), front, 0.3), curl: 'relaxed' as const })
  return { ...body, arms: { left: arm(1), right: arm(-1) } }
}

/** The side of the wedge (along −z from the hips, height), pushed out across its width. */
const WEDGE = (() => {
  const side = new Shape()
  side.moveTo(0.1, 0)
  side.bezierCurveTo(0.09, 0.05, 0.13, 0.085, 0.19, 0.084)
  side.bezierCurveTo(0.27, 0.082, 0.34, 0.012, 0.42, 0.006)
  side.lineTo(0.42, 0)
  side.closePath()
  return new ExtrudeGeometry(side, { depth: 0.36, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.012, bevelSegments: 3, curveSegments: 24 })
})()

function Machine() {
  return (
    <>
      <Mat at={[0, -0.1]} size={[0.66, 1.75]} />
      {/* the contoured wedge: a thick rounded edge by the hips, tapering away up the back */}
      <mesh geometry={WEDGE} position={[-0.18, 0.012, 0]} rotation={[0, Math.PI / 2, 0]} castShadow receiveShadow name="ab mat" userData={{ solid: 'ignore' }}>
        <Skin of="red" />
      </mesh>
      <Tube from={[-0.178, 0.02, -0.12]} to={[0.178, 0.02, -0.12]} r={0.007} finish="dark" solid="ignore" />
    </>
  )
}

export const demos = [defineDemo({
  id: 'sit_up',
  name: { en: 'Sit-up over the ab mat', de: 'Sit-up über das Bauchkissen', fr: 'Relevé de buste sur coussin', ar: 'تمرين الجلوس فوق وسادة البطن' },
  tempo: { out: 1.5, hold: 0.3, back: 1.9, rest: 0.35 },
  phases: ['crunch', 'return'],
  path: false,
  view: 80,
  elevation: 14,
  bounds: [[-0.45, 0, -0.95], [0.45, 1.1, 0.85]],
  muscles: { abs: 1, hip_flexors: 0.6 },
  pose,
  expect: [
    { joint: 'trunk', start: [-100, -75], end: [-20, 15] },
    { joint: 'hip', start: [30, 70], end: [105, 145] },
    { joint: 'knee', start: [90, 135], end: [90, 135] },
  ],
  Machine,
})]
