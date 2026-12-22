/**
 * The body. Draws a realistic skinned figure from joint POSITIONS only, so the same component
 * shows authored exercise animations and camera replays. Muscles are soft masks on the skin
 * that warm up and give off light with intensity; faults are pulsing rings at the joints.
 *
 * Must be rendered inside a react-three-fiber <Canvas> (see Stage).
 */
import { useFrame } from '@react-three/fiber'
import { type RefObject, useEffect, useMemo, useRef } from 'react'
import {
  AdditiveBlending, Bone, Color, DoubleSide, type Group, LessEqualDepth, Matrix4, type Mesh, MeshBasicMaterial,
  MeshStandardMaterial, ShaderMaterial, Skeleton, SkinnedMesh, Vector2,
} from 'three'
import { JOINTS, type JointName, MUSCLES, type MuscleId, type Pose3D } from '../contracts/body'
import type { FigureProps } from '../contracts/figure'
import { bodyGeometry } from './body/geometry'
import type { FigureHints } from './rig'
import { BONE_COUNT, type HandGrip, solveSkin } from './skeleton'
import { type FigureTheme, theme as defaultTheme } from './theme'

/** What the figure shows this instant. Put one in a ref and mutate it to animate without re-rendering React. */
export interface FigureFrame {
  pose: Pose3D
  muscles?: Readonly<Partial<Record<MuscleId, number>>>
  hints?: FigureHints
  /** How much of the muscle light each side of the body shows: [left, right], default [1, 1]. */
  sides?: readonly [number, number]
  /** Written by the figure each frame: where the hands are, for drawing what they hold. */
  hands?: { left: HandGrip; right: HandGrip }
}

export interface FigureExtraProps {
  /** Facts beyond joint positions (elbow and knee hinges, grip) from the rig, when known. */
  hints?: FigureHints
  /** When given, read every frame instead of the pose/muscles/hints props. */
  live?: RefObject<FigureFrame | null>
  theme?: FigureTheme
  /** Draw order priority of the frame update; leave alone unless you know why. */
  visible?: boolean
}

/** useFrame priorities: the pose is produced at POSE, the body solved at SKIN, things in its hands placed at 0. */
export const PRIORITY = { POSE: -2, SKIN: -1 } as const

function solidMaterial(t: FigureTheme, tint: string | undefined, uniforms: SolidUniforms): MeshStandardMaterial {
  const m = new MeshStandardMaterial({ color: tint ?? t.body.skin, roughness: t.body.roughness, metalness: 0 })
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms)
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
attribute vec4 aMuscleId;
attribute vec4 aMuscleWeight;
uniform float uMuscle[${MUSCLES.length}];
uniform vec2 uSides;
uniform vec2 uLift;
varying float vGlow;
varying float vOcclusion;
varying float vShorts;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
vShorts = aMuscleWeight.w;
transformed += objectNormal * vShorts * 0.003;
// When the shoulders lift, the upper trapezius rises with them as one slope from neck to shoulder.
// The bones alone leave a notch beside the neck; this adds what is missing there.
float side = abs(position.x);
float slope = pow(min(1.0, side / 0.22), 0.55) * smoothstep(0.0, 0.05, side) - smoothstep(0.07, 0.19, side)
  + 0.16 * exp(-pow((side - 0.075) / 0.022, 2.0)) - 0.2 * exp(-pow((side - 0.12) / 0.022, 2.0));
transformed.y += mix(uLift.y, uLift.x, step(0.0, position.x)) * slope
  * smoothstep(1.32, 1.46, position.y) * (1.0 - smoothstep(1.5, 1.58, position.y)) * (1.0 - smoothstep(0.03, 0.08, position.z));
// Heat is the intensity of the muscles here, blended by how much of each this spot belongs to,
// so two working muscles meet without a seam and a lone one fades out softly at its edge.
vec3 heatOf = vec3(uMuscle[int(aMuscleId.x + 0.5)], uMuscle[int(aMuscleId.y + 0.5)], uMuscle[int(aMuscleId.z + 0.5)]);
float lit = dot(aMuscleWeight.xyz, step(0.004, heatOf));
float level = lit > 0.001 ? dot(aMuscleWeight.xyz, heatOf) / lit : 0.0;
vGlow = level * min(1.0, lit) * mix(uSides.y, uSides.x, smoothstep(-0.02, 0.02, position.x));
vOcclusion = aMuscleId.w / 255.0;`)
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
uniform vec3 uRamp[5];
uniform float uGlow;
vec3 heatRamp(float h) {
  h = clamp(h, 0.0, 1.0) * 4.0;
  int i = int(floor(h));
  if (i >= 4) return uRamp[4];
  return mix(uRamp[i], uRamp[i + 1], fract(h));
}
uniform float uOcclusion;
uniform vec3 uSheen;
uniform float uSheenAmount;
uniform vec3 uShorts;
varying float vGlow;
varying float vOcclusion;
varying float vShorts;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
float cloth = smoothstep(0.5 - fwidth(vShorts), 0.5 + fwidth(vShorts), vShorts);
diffuseColor.rgb = mix(diffuseColor.rgb, uShorts, cloth);
float glow = clamp(vGlow, 0.0, 1.0);
vec3 glowColor = heatRamp(glow);
// the ramp is lit like the stone (so the form still reads), a little brighter
diffuseColor.rgb = mix(diffuseColor.rgb, glowColor * 1.18, smoothstep(0.015, 0.42, glow) * mix(0.96, 0.62, cloth));`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
roughnessFactor = mix(roughnessFactor, 0.92, cloth);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
float facing = clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0);
// working muscles give off light, a little more toward their middle than their edge
totalEmissiveRadiance += glowColor * glow * glow * uGlow * mix(1.0, 0.62, cloth);
totalEmissiveRadiance += uSheen * pow(1.0 - facing, 2.6) * uSheenAmount * 0.2 * mix(1.0, 0.6, cloth);`)
      .replace('#include <aomap_fragment>', `#include <aomap_fragment>
float crease = mix(1.0, vOcclusion * vOcclusion, uOcclusion);
reflectedLight.indirectDiffuse *= crease;
reflectedLight.directDiffuse *= mix(1.0, crease, 0.45);
reflectedLight.directSpecular *= crease;`)
  }
  return m
}

interface SolidUniforms {
  uMuscle: { value: Float32Array }
  uSides: { value: Vector2 }
  uLift: { value: Vector2 }
  uRamp: { value: Color[] }
  uGlow: { value: number }
  uOcclusion: { value: number }
  uSheen: { value: Color }
  uSheenAmount: { value: number }
  uShorts: { value: Color }
}

function ghostMaterial(t: FigureTheme, tint: string | undefined): ShaderMaterial {
  return new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    depthFunc: LessEqualDepth,
    uniforms: {
      uColor: { value: new Color(tint ?? t.ghost.color) },
      uOpacity: { value: t.ghost.opacity },
      uEdge: { value: t.ghost.edge },
    },
    vertexShader: `
#include <common>
#include <skinning_pars_vertex>
varying vec3 vNormal;
varying vec3 vView;
void main() {
  #include <beginnormal_vertex>
  #include <skinbase_vertex>
  #include <skinnormal_vertex>
  #include <defaultnormal_vertex>
  #include <begin_vertex>
  #include <skinning_vertex>
  #include <project_vertex>
  vNormal = normalize(transformedNormal);
  vView = normalize(-mvPosition.xyz);
}`,
    fragmentShader: `
uniform vec3 uColor;
uniform float uOpacity;
uniform float uEdge;
varying vec3 vNormal;
varying vec3 vView;
void main() {
  // glass: nearly clear where it faces you, bright at grazing edges
  float rim = pow(1.0 - abs(dot(normalize(vNormal), normalize(vView))), 2.0);
  gl_FragColor = vec4(uColor * (0.8 + 0.5 * rim), clamp(uOpacity + rim * uEdge, 0.0, 1.0));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
  })
}

/** The figure mirrored in the polished floor: dim, and fading with distance from the floor. */
function reflectionMaterial(t: FigureTheme, tint: string | undefined): ShaderMaterial {
  return new ShaderMaterial({
    transparent: true,
    uniforms: {
      uColor: { value: new Color(tint ?? t.body.skin) },
      uShorts: { value: new Color(tint ?? t.body.shorts) },
      uKey: { value: new Color(t.light.key) },
      uAmount: { value: t.stage.reflection },
    },
    vertexShader: `
#include <common>
#include <skinning_pars_vertex>
attribute vec4 aMuscleWeight;
varying vec3 vNormal;
varying float vDepth;
varying float vShorts;
void main() {
  #include <beginnormal_vertex>
  #include <skinbase_vertex>
  #include <skinnormal_vertex>
  #include <defaultnormal_vertex>
  #include <begin_vertex>
  #include <skinning_vertex>
  #include <project_vertex>
  vNormal = normalize(transformedNormal);
  vDepth = transformed.y;
  vShorts = aMuscleWeight.w;
}`,
    fragmentShader: `
uniform vec3 uColor;
uniform vec3 uShorts;
uniform vec3 uKey;
uniform float uAmount;
varying vec3 vNormal;
varying float vDepth;
varying float vShorts;
void main() {
  vec3 n = normalize(vNormal);
  float light = 0.35 + 0.65 * clamp(n.y * 0.5 + 0.5 + n.x * 0.25, 0.0, 1.0);
  vec3 c = mix(uColor, uShorts, step(0.5, vShorts)) * uKey * light * 1.6;
  float fade = 1.0 - smoothstep(0.0, 0.75, vDepth);
  gl_FragColor = vec4(c, uAmount * fade * fade);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
  })
}

const FACE: ReadonlySet<JointName> = new Set(['nose', 'left_eye', 'right_eye', 'left_ear', 'right_ear'])

export function Figure(props: FigureProps & FigureExtraProps) {
  const { variant = 'solid', tint, faultJoints, live } = props
  const t = props.theme ?? defaultTheme
  const group = useRef<Group>(null)
  const latest = useRef(props)
  latest.current = props

  const rig = useMemo(() => {
    const bones = Array.from({ length: BONE_COUNT }, () => new Bone())
    const skeleton = new Skeleton(bones, bones.map(() => new Matrix4()))
    return { bones, skeleton, matrices: new Float32Array(BONE_COUNT * 16) }
  }, [])

  const uniforms = useMemo<SolidUniforms>(() => ({
    uMuscle: { value: new Float32Array(MUSCLES.length) },
    uSides: { value: new Vector2(1, 1) },
    uLift: { value: new Vector2(0, 0) },
    uRamp: { value: Array.from({ length: 5 }, () => new Color()) },
    uGlow: { value: 1 },
    uOcclusion: { value: 1 },
    uSheen: { value: new Color() },
    uSheenAmount: { value: 0 },
    uShorts: { value: new Color() },
  }), [])
  t.muscle.ramp.forEach((c, i) => uniforms.uRamp.value[i].set(c))
  uniforms.uGlow.value = t.muscle.glow
  uniforms.uOcclusion.value = t.body.occlusion
  uniforms.uSheen.value.set(t.body.sheen)
  uniforms.uSheenAmount.value = t.body.sheenAmount
  uniforms.uShorts.value.set(tint ?? t.body.shorts)

  const meshes = useMemo(() => {
    const geometry = bodyGeometry()
    const make = (material: MeshStandardMaterial | ShaderMaterial | MeshBasicMaterial, order: number): SkinnedMesh => {
      const mesh = new SkinnedMesh(geometry, material)
      mesh.bindMode = 'detached'
      mesh.bind(rig.skeleton, new Matrix4())
      mesh.frustumCulled = false
      mesh.renderOrder = order
      return mesh
    }
    if (variant === 'ghost') {
      // First lay down depth only, then colour: each pixel of the ghost is blended exactly once,
      // so limbs in front of the body do not show through each other.
      const depth = make(new MeshBasicMaterial({ colorWrite: false, transparent: true }), 5)
      const colour = make(ghostMaterial(t, tint), 6)
      return [depth, colour]
    }
    const body = make(solidMaterial(t, tint, uniforms), 0)
    body.castShadow = true
    body.receiveShadow = true
    if (t.stage.reflection <= 0) return [body]
    const mirror = make(reflectionMaterial(t, tint), -3)
    mirror.scale.y = -1
    return [body, mirror]
  }, [variant, tint, t, rig, uniforms])

  useEffect(() => () => { for (const m of meshes) (m.material as MeshStandardMaterial).dispose() }, [meshes])
  useEffect(() => () => rig.skeleton.dispose(), [rig])

  const rings = useRef<Group>(null)
  const faults = faultJoints ?? []

  useFrame(({ camera, clock }) => {
    const p = latest.current
    const frame = live?.current
    const pose = frame?.pose ?? p.pose
    const muscles = frame ? frame.muscles : p.muscles
    const hands = solveSkin(pose, frame?.hints ?? p.hints, rig.matrices)
    if (frame) frame.hands = hands
    for (let i = 0; i < BONE_COUNT; i++) rig.bones[i].matrixWorld.fromArray(rig.matrices, i * 16)
    const u = uniforms.uMuscle.value
    uniforms.uSides.value.set(frame?.sides?.[0] ?? 1, frame?.sides?.[1] ?? 1)
    const girdle = (frame?.hints ?? p.hints)?.girdle
    uniforms.uLift.value.set(Math.max(0, girdle?.left.up ?? 0), Math.max(0, girdle?.right.up ?? 0))
    for (let i = 0; i < MUSCLES.length; i++) u[i] = Math.min(1, Math.max(0, muscles?.[MUSCLES[i]] ?? 0))

    const g = rings.current
    if (g) {
      const pulse = (clock.elapsedTime * 1.4) % 1
      g.children.forEach((child, i) => {
        const joint = faults[i]
        if (!joint) return
        const at = FACE.has(joint) ? pose.nose : pose[joint]
        child.position.set(at[0], at[1], at[2])
        child.quaternion.copy(camera.quaternion)
        const [ring, wave] = child.children as Mesh[]
        ring.scale.setScalar(1 + 0.06 * Math.sin(clock.elapsedTime * 6))
        wave.scale.setScalar(1 + pulse * 1.1)
        ;(wave.material as MeshBasicMaterial).opacity = 0.7 * (1 - pulse)
      })
    }
  }, PRIORITY.SKIN)

  return (
    <group ref={group} visible={props.visible ?? true}>
      {meshes.map((m, i) => <primitive key={i} object={m} />)}
      <group ref={rings}>
        {faults.filter((j) => JOINTS.includes(j)).map((joint) => (
          <group key={joint} renderOrder={20}>
            <mesh renderOrder={20}>
              <ringGeometry args={[0.062, 0.074, 40]} />
              <meshBasicMaterial color={t.fault.color} transparent opacity={0.95} depthTest={false} side={DoubleSide} toneMapped={false} />
            </mesh>
            <mesh renderOrder={20}>
              <ringGeometry args={[0.07, 0.078, 40]} />
              <meshBasicMaterial color={t.fault.color} transparent opacity={0.5} depthTest={false} side={DoubleSide} blending={AdditiveBlending} toneMapped={false} />
            </mesh>
          </group>
        ))}
      </group>
    </group>
  )
}
