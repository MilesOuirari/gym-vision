/**
 * How a foot sits given only the shin above it. The camera and the exercise data give ankles,
 * not toes, so the foot's direction is worked out: it lies flat on the floor when the ankle
 * allows it, rises onto the ball of the foot when the ankle is higher than a flat foot would
 * put it (lunges, planks, calf raises), and hangs relaxed when it is in the air.
 *
 * Shared by the rig (to put the figure on the floor) and the figure (to draw the foot), so
 * the two always agree.
 */
import { FOOT } from './body/proportions'
import { DEG, type V3, addScaled, clamp, cross, dot, lerp, mix, normalize, smoothstep } from './vec'

/** Ankle limits in radians: negative pulls the toes up, positive points them down. */
export const ANKLE_MIN = -38 * DEG
export const ANKLE_MAX = 62 * DEG
const RELAXED = 22 * DEG
/** Where the sole touches, forward (+) and back (−) of the ankle joint. */
const BALL = FOOT.ball
const HEEL = FOOT.heelBack * 0.6
const ANKLE_H = FOOT.ankleHeight

export interface FootPose {
  /** Heel-to-toe direction. */
  forward: V3
  /** Out of the top of the foot. */
  up: V3
  /** Direction of the toes, which flatten on the floor when the heel is raised. */
  toes: V3
  /** Plantarflexion used, radians. */
  angle: number
}

/** Front of the shin: at right angles to the shin and the knee's hinge. */
const shinFront = (shinUp: V3, hinge: V3): V3 => normalize(cross(hinge, shinUp))

/** The ankle angle that lays the sole flat on a level floor, within the ankle's limits. */
export function flatAnkle(shinUp: V3, hinge: V3): number {
  const f = shinFront(shinUp, hinge)
  return clamp(Math.atan2(f[1], shinUp[1]), ANKLE_MIN, ANKLE_MAX)
}

function axes(shinUp: V3, f: V3, angle: number, level: number): { forward: V3; up: V3 } {
  const c = Math.cos(angle)
  const s = Math.sin(angle)
  const forward = normalize([c * f[0] - s * shinUp[0], c * f[1] - s * shinUp[1], c * f[2] - s * shinUp[2]])
  let up: V3 = normalize([c * shinUp[0] + s * f[0], c * shinUp[1] + s * f[1], c * shinUp[2] + s * f[2]])
  if (level > 0) {
    // Roll the foot about its own length so the sole faces the floor, as far as an ankle rolls.
    const d = forward[1]
    const flat = normalize([-forward[0] * d, 1 - d * d, -forward[2] * d], up)
    const angleBetween = Math.acos(clamp(dot(up, flat), -1, 1))
    const k = level * Math.min(1, (28 * DEG) / Math.max(angleBetween, 1e-6))
    up = normalize(lerp(up, flat, k))
  }
  return { forward, up }
}

/** Height of the lowest point of the sole relative to the ankle joint (negative). */
export function soleDrop(shinUp: V3, hinge: V3, angle: number): number {
  const f = shinFront(shinUp, hinge)
  const { forward, up } = axes(shinUp, f, angle, 1)
  const ball = BALL * forward[1] - ANKLE_H * up[1]
  const heel = -HEEL * forward[1] - ANKLE_H * up[1]
  return Math.min(ball, heel)
}

/** The foot for an ankle at a known place above the floor (y = 0). */
export function footOnFloor(ankle: V3, shinUp: V3, hinge: V3): FootPose {
  const f = shinFront(shinUp, hinge)
  const ballY = (a: number): number => {
    const { forward, up } = axes(shinUp, f, a, 1)
    return ankle[1] + BALL * forward[1] - ANKLE_H * up[1]
  }
  let angle = flatAnkle(shinUp, hinge)
  let air = 0
  if (ballY(angle) > 0.004) {
    // The flat foot would float: point the toes down until the ball of the foot touches.
    const reach = ballY(ANKLE_MAX)
    if (reach > 0) {
      air = smoothstep(0.01, 0.12, reach)
      angle = mix(ANKLE_MAX, RELAXED, air)
    } else {
      let lo = angle
      let hi = ANKLE_MAX
      for (let i = 0; i < 14; i++) {
        const m = (lo + hi) / 2
        if (ballY(m) > 0) lo = m
        else hi = m
      }
      angle = hi
    }
  }
  const { forward, up } = axes(shinUp, f, angle, 1 - air)
  // Toes lie flat when the foot is tipped onto them.
  let toes = forward
  if (air < 1 && forward[1] < -0.02) {
    const flat = normalize([forward[0], 0, forward[2]], forward)
    const bend = Math.acos(clamp(dot(forward, flat), -1, 1))
    const k = (1 - air) * Math.min(1, (70 * DEG) / Math.max(bend, 1e-6))
    toes = normalize(lerp(forward, flat, k))
  }
  return { forward, up, toes, angle }
}

/** Sole contact points of a foot whose ankle angle is known (used to ground the rig). */
export function solePoints(ankle: V3, shinUp: V3, hinge: V3, angle: number): { heel: V3; ball: V3 } {
  const f = shinFront(shinUp, hinge)
  const { forward, up } = axes(shinUp, f, angle, 1)
  return {
    heel: addScaled(addScaled(ankle, forward, -HEEL), up, -ANKLE_H),
    ball: addScaled(addScaled(ankle, forward, BALL), up, -ANKLE_H),
  }
}
