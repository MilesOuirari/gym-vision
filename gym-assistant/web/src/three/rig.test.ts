import { describe, expect, it } from 'vitest'
import { JOINTS, MUSCLES, type JointName, type Pose3D } from '../contracts/body'
import type { ExerciseAnimation } from '../contracts/figure'
import { EXERCISE_ANIMATIONS } from '../data/exercises'
import {
  type AuthoredAnimation, BODY, bendAngle, gripPoint, interpolatePose, poseToJoints, repProfile, samplePose, sampleRig,
} from './rig'
import { BARBELL } from './props'

const animations = Object.values(EXERCISE_ANIMATIONS) as AuthoredAnimation[]
const REQUIRED = ['squat', 'push_up', 'bicep_curl', 'shoulder_press', 'straight_punch', 'plank', 'lunge', 'deadlift',
  'lateral_raise', 'bent_over_row', 'glute_bridge', 'lat_pulldown']
const STEPS = 48
const times = Array.from({ length: STEPS + 1 }, (_, i) => i / STEPS)
const dist = (p: Pose3D, a: JointName, b: JointName): number => Math.hypot(p[a][0] - p[b][0], p[a][1] - p[b][1], p[a][2] - p[b][2])

/** Bones whose length must never change, with the length the body mesh has. */
const BONES: Array<[JointName, JointName, number]> = [
  ['left_hip', 'left_knee', BODY.thigh], ['right_hip', 'right_knee', BODY.thigh],
  ['left_knee', 'left_ankle', BODY.shin], ['right_knee', 'right_ankle', BODY.shin],
  ['left_shoulder', 'left_elbow', BODY.upperArm], ['right_shoulder', 'right_elbow', BODY.upperArm],
  ['left_elbow', 'left_wrist', BODY.forearm], ['right_elbow', 'right_wrist', BODY.forearm],
  ['left_hip', 'right_hip', BODY.hipHalf * 2], ['left_shoulder', 'right_shoulder', BODY.shoulderHalf * 2],
  ['left_eye', 'right_eye', Math.abs(BODY.eye[0]) * 2], ['left_ear', 'right_ear', Math.abs(BODY.ear[0]) * 2],
]

describe('the standing figure', () => {
  const pose = poseToJoints({})
  it('has all 17 joints and is about 1.75 m tall', () => {
    for (const j of JOINTS) expect(pose[j].every(Number.isFinite), j).toBe(true)
    expect(pose.nose[1]).toBeGreaterThan(1.5)
    expect(pose.nose[1]).toBeLessThan(1.7)
    expect(pose.nose[1] - BODY.nose[1] + BODY.headTop[1]).toBeCloseTo(1.75, 1)
  })
  it('stands on the floor, symmetric, facing +z with its left at +x', () => {
    expect(pose.left_ankle[1]).toBeCloseTo(BODY.ankleHeight, 3)
    expect(pose.left_shoulder[0]).toBeGreaterThan(0)
    expect(pose.left_shoulder[0]).toBeCloseTo(-pose.right_shoulder[0], 5)
    expect(pose.nose[2]).toBeGreaterThan(pose.left_ear[2])
  })
  it('has believable proportions', () => {
    const leg = BODY.thigh + BODY.shin
    expect(leg / 1.75).toBeGreaterThan(0.44)
    expect(leg / 1.75).toBeLessThan(0.54)
    expect(BODY.upperArm + BODY.forearm).toBeGreaterThan(0.5)
    expect(BODY.shoulderHalf).toBeGreaterThan(BODY.hipHalf * 1.4)
  })
})

describe('angle conventions', () => {
  it('shoulder flex raises the arm forward, abduct raises it sideways', () => {
    const fwd = poseToJoints({ leftShoulder: { flex: 90 } })
    expect(fwd.left_wrist[2] - fwd.left_shoulder[2]).toBeGreaterThan(0.5)
    expect(fwd.left_wrist[1]).toBeCloseTo(fwd.left_shoulder[1], 1)
    for (const side of ['left', 'right'] as const) {
      const out = poseToJoints({ [`${side}Shoulder`]: { abduct: 90 } })
      const sign = side === 'left' ? 1 : -1
      expect((out[`${side}_wrist`][0] - out[`${side}_shoulder`][0]) * sign).toBeGreaterThan(0.5)
    }
  })
  it('elbows bend the hand forward and knees bend the foot back', () => {
    const p = poseToJoints({ leftElbow: 90, plant: undefined } as never)
    expect(p.left_wrist[2]).toBeGreaterThan(p.left_elbow[2] + 0.2)
    const k = poseToJoints({ rightKnee: 90 }, { ground: 'none' })
    expect(k.right_ankle[2]).toBeLessThan(k.right_knee[2] - 0.3)
  })
  it('pelvis pitch leans the body forward and the spine adds to it', () => {
    const p = poseToJoints({ pelvis: { pitch: 40 }, spine: { pitch: 10 } })
    expect(p.left_shoulder[2]).toBeGreaterThan(p.left_hip[2] + 0.25)
    expect(p.nose[2]).toBeGreaterThan(p.left_shoulder[2])
  })
  it('interpolatePose blends angles and reaches both ends', () => {
    const a = { leftKnee: 0, pelvis: { pitch: 0 } }
    const b = { leftKnee: 90, pelvis: { pitch: 40 } }
    expect(interpolatePose(a, b, 0).leftKnee).toBeCloseTo(0, 6)
    expect(interpolatePose(a, b, 1).leftKnee).toBeCloseTo(90, 6)
    expect(interpolatePose(a, b, 0.5).pelvis?.pitch).toBeCloseTo(20, 6)
  })
})

describe('the exercise library', () => {
  it('has the twelve required exercises, keyed by their own id', () => {
    for (const id of REQUIRED) expect(Object.keys(EXERCISE_ANIMATIONS), id).toContain(id)
    for (const [key, a] of Object.entries(EXERCISE_ANIMATIONS)) expect(a.id).toBe(key)
  })
})

describe.each(animations.map((a) => [a.id, a] as const))('%s', (_id, a) => {
  const poses = times.map((t) => samplePose(a, t))

  it('is well formed: 5 to 9 keyframes from t = 0 to t = 1, known muscles within 0..1', () => {
    expect(a.keyframes.length).toBeGreaterThanOrEqual(5)
    expect(a.keyframes.length).toBeLessThanOrEqual(9)
    expect(a.keyframes[0].t).toBe(0)
    expect(a.keyframes[a.keyframes.length - 1].t).toBe(1)
    for (let i = 1; i < a.keyframes.length; i++) expect(a.keyframes[i].t).toBeGreaterThan(a.keyframes[i - 1].t)
    expect(a.durationMs).toBeGreaterThan(800)
    const ids = Object.keys(a.muscles)
    expect(ids.length).toBeGreaterThan(0)
    for (const id of ids) {
      expect(MUSCLES as readonly string[]).toContain(id)
      const v = a.muscles[id as keyof typeof a.muscles] as number
      expect(v).toBeGreaterThan(0)
      expect(v).toBeLessThanOrEqual(1)
    }
    expect(Math.max(...(Object.values(a.muscles) as number[]))).toBe(1)
  })

  it('keeps every bone the same length through the whole rep', () => {
    for (const pose of poses) {
      for (const j of JOINTS) expect(pose[j].every(Number.isFinite), j).toBe(true)
      for (const [from, to, length] of BONES) expect(dist(pose, from, to), `${from} to ${to}`).toBeCloseTo(length, 3)
    }
  })

  it('never puts a joint under the floor', () => {
    for (const pose of poses) for (const j of JOINTS) expect(pose[j][1], j).toBeGreaterThan(0.015)
  })

  it('loops: the last keyframe is the first, and the motion has no jump across the seam', () => {
    const first = samplePose(a, 0)
    const last = samplePose(a, 1)
    for (const j of JOINTS) expect(dist({ ...first, [j]: last[j] } as Pose3D, j, j)).toBe(0)
    for (const j of JOINTS) for (let i = 0; i < 3; i++) expect(last[j][i]).toBeCloseTo(first[j][i], 4)
    const before = samplePose(a, 0.995)
    const after = samplePose(a, 0.005)
    for (const j of JOINTS) expect(Math.hypot(before[j][0] - after[j][0], before[j][1] - after[j][1], before[j][2] - after[j][2]), j).toBeLessThan(0.05)
  })

  it('moves smoothly: no joint jumps between neighbouring moments', () => {
    // a rep lasts durationMs; no joint may move faster than 9 m/s (a fast punch is about 8)
    const limit = (9 * a.durationMs) / 1000 / STEPS
    for (let i = 1; i < poses.length; i++) {
      for (const j of JOINTS) {
        const d = Math.hypot(poses[i][j][0] - poses[i - 1][j][0], poses[i][j][1] - poses[i - 1][j][1], poses[i][j][2] - poses[i - 1][j][2])
        expect(d, `${j} at ${times[i].toFixed(2)}`).toBeLessThan(limit)
      }
    }
  })

  it('keeps elbows and knees within what a body can do', () => {
    for (const pose of poses) {
      for (const side of ['left', 'right'] as const) {
        const elbow = bendAngle(pose[`${side}_shoulder`], pose[`${side}_elbow`], pose[`${side}_wrist`])
        const knee = bendAngle(pose[`${side}_hip`], pose[`${side}_knee`], pose[`${side}_ankle`])
        expect(elbow).toBeGreaterThanOrEqual(-0.5)
        expect(elbow).toBeLessThanOrEqual(150)
        expect(knee).toBeGreaterThanOrEqual(-0.5)
        expect(knee).toBeLessThanOrEqual(150)
      }
    }
    for (const k of a.keyframes) {
      for (const v of [k.pose.leftElbow, k.pose.rightElbow, k.pose.leftKnee, k.pose.rightKnee]) {
        if (v === undefined) continue
        expect(v).toBeGreaterThanOrEqual(0)
        expect(v).toBeLessThanOrEqual(150)
      }
    }
  })

  it('keeps the feet planted where the exercise stands on them', () => {
    const plant = a.plant ?? (a.rest || a.pin?.some((l) => l.endsWith('foot')) ? 'none' : 'both')
    const pinned = (a.pin ?? []).filter((l) => l.endsWith('foot')).map((l) => l.replace('_foot', ''))
    const sides = new Set<string>([...(plant === 'both' ? ['left', 'right'] : plant === 'none' ? [] : [plant]), ...pinned])
    for (const side of sides) {
      const ankle = `${side}_ankle` as JointName
      const xs = poses.map((p) => p[ankle][0]), zs = poses.map((p) => p[ankle][2]), ys = poses.map((p) => p[ankle][1])
      // a planted foot does not slide; its ankle may rise a little as the heel lifts
      expect(Math.max(...xs) - Math.min(...xs), `${side} foot slides sideways`).toBeLessThan(plant === 'both' && !pinned.length ? 0.04 : 0.02)
      expect(Math.max(...zs) - Math.min(...zs), `${side} foot slides`).toBeLessThan(0.04)
      expect(Math.max(...ys) - Math.min(...ys), `${side} foot lifts`).toBeLessThan(0.09)
    }
    if (a.rest === undefined) {
      // standing and seated exercises: at every moment at least one foot is on the floor
      for (const p of poses) expect(Math.min(p.left_ankle[1], p.right_ankle[1])).toBeLessThan(0.16)
    }
  })

  it('has a working phase: effort rises to 1 at the turning point', () => {
    const profile = repProfile(a as ExerciseAnimation)
    expect(profile.peakT).toBeGreaterThan(0.05)
    expect(profile.peakT).toBeLessThan(0.95)
    for (const t of times) {
      expect(profile.effort(t)).toBeGreaterThanOrEqual(-1e-6)
      expect(profile.effort(t)).toBeLessThanOrEqual(1 + 1e-6)
    }
    if (!profile.hold) expect(profile.effort(profile.peakT)).toBeGreaterThan(0.95)
  })
})

describe('exercise specifics', () => {
  const get = (id: string): AuthoredAnimation => (EXERCISE_ANIMATIONS as Record<string, AuthoredAnimation>)[id]

  it('push-up: the hands stay where they are on the floor', () => {
    const poses = times.map((t) => samplePose(get('push_up'), t))
    for (const side of ['left', 'right'] as const) {
      const w = `${side}_wrist` as JointName
      for (const i of [0, 2] as const) expect(Math.max(...poses.map((p) => p[w][i])) - Math.min(...poses.map((p) => p[w][i]))).toBeLessThan(0.02)
      for (const p of poses) expect(p[w][1]).toBeLessThan(0.12)
    }
    const top = poses[0], bottom = samplePose(get('push_up'), repProfile(get('push_up')).peakT)
    expect(top.left_shoulder[1] - bottom.left_shoulder[1]).toBeGreaterThan(0.2)
  })

  it('plank: a hold on the forearms in one straight line', () => {
    const a = get('plank')
    expect(repProfile(a).hold).toBe(true)
    const p = samplePose(a, 0.3)
    expect(p.left_elbow[1]).toBeLessThan(0.1)
    const line = bendAngle(p.left_shoulder, p.left_hip, p.left_ankle)
    expect(line).toBeLessThan(15)
  })

  it('squat: the hips drop below knee height and come back up', () => {
    const a = get('squat')
    const bottom = samplePose(a, repProfile(a).peakT)
    expect(bottom.left_hip[1]).toBeLessThan(bottom.left_knee[1] + 0.03)
    expect(samplePose(a, 0).left_hip[1]).toBeGreaterThan(0.9)
  })

  it('barbell lifts: the plates never sink into the floor and the bar stays level', () => {
    for (const id of ['deadlift', 'bent_over_row']) {
      for (const t of times) {
        const s = sampleRig(get(id), t)
        const l = gripPoint(s.joints, 'left'), r = gripPoint(s.joints, 'right')
        expect((l[1] + r[1]) / 2, `${id} at ${t.toFixed(2)}`).toBeGreaterThan(BARBELL.plate - 0.03)
        expect(Math.abs(l[1] - r[1])).toBeLessThan(0.01)
      }
    }
    const start = sampleRig(get('deadlift'), 0)
    expect(gripPoint(start.joints, 'left')[1]).toBeLessThan(BARBELL.plate + 0.06) // starts from the floor
  })

  it('lat pull-down: seated, and the hands stay the same distance apart on the bar', () => {
    const a = get('lat_pulldown')
    const widths = times.map((t) => { const p = samplePose(a, t); return p.left_wrist[0] - p.right_wrist[0] })
    expect(Math.max(...widths) - Math.min(...widths)).toBeLessThan(0.08)
    const p = samplePose(a, 0)
    expect(p.left_hip[1]).toBeLessThan(0.65)
    expect(p.left_wrist[1]).toBeGreaterThan(p.nose[1])
  })

  it('glute bridge: shoulders stay down while the hips rise', () => {
    const a = get('glute_bridge')
    const low = samplePose(a, 0), high = samplePose(a, repProfile(a).peakT)
    expect(high.left_hip[1] - low.left_hip[1]).toBeGreaterThan(0.2)
    expect(Math.abs(high.left_shoulder[1] - low.left_shoulder[1])).toBeLessThan(0.03)
    expect(high.left_shoulder[1]).toBeLessThan(0.16)
  })

  it('lunge: one foot stays put while the other steps back', () => {
    const a = get('lunge')
    const start = samplePose(a, 0), down = samplePose(a, repProfile(a).peakT)
    expect(Math.abs(down.left_ankle[2] - start.left_ankle[2])).toBeLessThan(0.02)
    expect(start.right_ankle[2] - down.right_ankle[2]).toBeGreaterThan(0.5)
  })

  it('straight punch: the fist travels forward by most of an arm length', () => {
    const a = get('straight_punch')
    const reach = times.map((t) => { const p = samplePose(a, t); return Math.hypot(p.right_wrist[0] - p.right_shoulder[0], p.right_wrist[2] - p.right_shoulder[2]) })
    expect(Math.max(...reach) - Math.min(...reach)).toBeGreaterThan(0.3)
  })
})
