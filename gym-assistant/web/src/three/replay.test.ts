import { describe, expect, it } from 'vitest'
import { JOINTS, type JointName, type Pose3D } from '../contracts/body'
import { EXERCISE_ANIMATIONS } from '../data/exercises'
import { type CameraFrame, fakeCameraFrames, framesToTrack, idealTime, sampleTrack } from './replay'
import { BODY, repProfile, samplePose } from './rig'

const squat = EXERCISE_ANIMATIONS.squat
const film = (id: keyof typeof EXERCISE_ANIMATIONS, options: Parameters<typeof fakeCameraFrames>[1] = {}): CameraFrame[] =>
  fakeCameraFrames((t) => samplePose(EXERCISE_ANIMATIONS[id], t), options)
const dist = (p: Pose3D, a: JointName, b: JointName): number => Math.hypot(p[a][0] - p[b][0], p[a][1] - p[b][1], p[a][2] - p[b][2])
const meanError = (a: Pose3D, b: Pose3D): number =>
  JOINTS.reduce((s, j) => s + Math.hypot(a[j][0] - b[j][0], a[j][1] - b[j][1], a[j][2] - b[j][2]), 0) / JOINTS.length
const allFinite = (pose: Pose3D): boolean => JOINTS.every((j) => pose[j].length === 3 && pose[j].every(Number.isFinite))

describe('camera replay', () => {
  it('gives a figure of about 1.75 m standing on the floor', () => {
    for (const viewAngle of [0, 55, 90, -90, 180]) {
      const track = framesToTrack(film('squat', { viewAngle }))
      const standing = track.frames[0]
      expect(standing.nose[1], `view ${viewAngle}`).toBeGreaterThan(1.45)
      expect(standing.nose[1], `view ${viewAngle}`).toBeLessThan(1.8)
      const lowest = Math.min(...track.frames.map((f) => Math.min(...JOINTS.map((j) => f[j][1]))))
      expect(lowest).toBeGreaterThanOrEqual(0)
      expect(Math.min(...track.frames.map((f) => Math.min(f.left_ankle[1], f.right_ankle[1])))).toBeLessThan(0.15)
    }
  })

  it('is the same size whatever the picture size and position of the person', () => {
    const frames = film('squat', { viewAngle: 90 })
    const small = frames.map((f) => ({ tMs: f.tMs, points: f.points.map(([x, y, c]) => [0.2 + x * 0.4, 0.3 + y * 0.4, c]) }))
    const a = framesToTrack(frames).frames[0], b = framesToTrack(small).frames[0]
    expect(b.nose[1]).toBeCloseTo(a.nose[1], 1)
  })

  it('keeps limbs at their real length in every frame', () => {
    const track = framesToTrack(film('lunge', { viewAngle: 70, noise: 0.01 }))
    for (const f of track.frames) {
      for (const s of ['left', 'right'] as const) {
        expect(dist(f, `${s}_hip`, `${s}_knee`)).toBeCloseTo(BODY.thigh, 3)
        expect(dist(f, `${s}_knee`, `${s}_ankle`)).toBeCloseTo(BODY.shin, 3)
        expect(dist(f, `${s}_shoulder`, `${s}_elbow`)).toBeCloseTo(BODY.upperArm, 3)
        expect(dist(f, `${s}_elbow`, `${s}_wrist`)).toBeCloseTo(BODY.forearm, 3)
      }
      expect(dist(f, 'left_shoulder', 'right_shoulder')).toBeCloseTo(BODY.shoulderHalf * 2, 2)
    }
  })

  it('recovers where the camera stood and faces the body forward (+z)', () => {
    for (const viewAngle of [-90, -45, 30, 60, 90]) {
      const track = framesToTrack(film('squat', { viewAngle }))
      expect(Math.abs(track.cameraAngle - viewAngle), `view ${viewAngle}`).toBeLessThan(25)
      const f = track.frames[0]
      expect(f.left_shoulder[0]).toBeGreaterThan(f.right_shoulder[0])
      expect(f.nose[2]).toBeGreaterThan((f.left_shoulder[2] + f.right_shoulder[2]) / 2)
    }
  })

  it('rebuilds a side-on squat close to the real movement, depth included', () => {
    const track = framesToTrack(film('squat', { viewAngle: 90, frames: 30 }))
    let worst = 0
    track.frames.forEach((f, i) => { worst = Math.max(worst, meanError(f, samplePose(squat, i / 29))) })
    expect(worst).toBeLessThan(0.14)
    // the knees bend and the hips sink as in the original
    const bottom = sampleTrack(track, repProfile(squat).peakT)!
    expect(bottom.left_hip[1]).toBeLessThan(0.62)
    expect(bottom.left_knee[2]).toBeGreaterThan(bottom.left_hip[2])
  })

  it('estimates depth from a front view: the knees come forward, the hips stay behind them', () => {
    const track = framesToTrack(film('squat', { viewAngle: 0 }))
    const bottom = sampleTrack(track, track.peak)!
    expect(bottom.left_knee[2] - bottom.left_hip[2]).toBeGreaterThan(0.15)
    expect(track.estimatedDepth).toBe(true)
  })

  it('fills joints the camera lost', () => {
    const lost: JointName[] = ['left_wrist', 'left_elbow', 'right_ankle', 'nose', 'left_ear']
    const track = framesToTrack(film('squat', { viewAngle: 80, hide: lost, noise: 0.004 }))
    expect(track.frames.length).toBe(40)
    for (const f of track.frames) expect(allFinite(f)).toBe(true)
    expect(track.coverage).toBeCloseTo(12 / 17, 2)
    const f = track.frames[0]
    expect(f.nose[1]).toBeGreaterThan(f.left_shoulder[1]) // the head is still on top
    expect(dist(f, 'left_elbow', 'left_wrist')).toBeCloseTo(BODY.forearm, 3)
  })

  it('bridges joints that drop out for a few frames, without a jump', () => {
    const clean = framesToTrack(film('squat', { viewAngle: 90, seed: 3 }))
    const holes = framesToTrack(film('squat', { viewAngle: 90, drop: 0.25, seed: 3 }))
    expect(holes.coverage).toBeLessThan(0.85)
    holes.frames.forEach((f, i) => {
      expect(allFinite(f)).toBe(true)
      expect(meanError(f, clean.frames[i])).toBeLessThan(0.12)
    })
  })

  it('takes the jitter out of a noisy recording', () => {
    const frames = film('bicep_curl', { viewAngle: 40, noise: 0.02, frames: 60 })
    const jitter = (smoothingMs: number): number => {
      const t = framesToTrack(frames, { smoothingMs })
      let sum = 0
      for (let i = 2; i < t.frames.length; i++) {
        for (const j of ['left_hip', 'nose'] as const) for (let k = 0; k < 2; k++) sum += Math.abs(t.frames[i][j][k] - 2 * t.frames[i - 1][j][k] + t.frames[i - 2][j][k])
      }
      return sum
    }
    expect(jitter(70)).toBeLessThan(jitter(0) * 0.5)
  })

  it('survives bad input', () => {
    expect(framesToTrack([]).frames).toEqual([])
    expect(sampleTrack(framesToTrack([]), 0.5)).toBeNull()
    const nothing = framesToTrack([{ tMs: 0, points: [] }, { tMs: 40, points: JOINTS.map(() => [NaN, NaN, 0]) }])
    expect(nothing.frames.length).toBe(2)
    expect(nothing.coverage).toBe(0)
    for (const f of nothing.frames) expect(allFinite(f)).toBe(true)
    const one = framesToTrack(film('squat').slice(0, 1))
    expect(allFinite(sampleTrack(one, 0.7)!)).toBe(true)
    const sameTime = framesToTrack(film('squat').map((f) => ({ ...f, tMs: 5 })))
    expect(allFinite(sampleTrack(sameTime, 0.5)!)).toBe(true)
  })

  it('un-mirrors a selfie picture', () => {
    const frames = film('straight_punch', { viewAngle: 60 })
    const mirrored = frames.map((f) => ({ tMs: f.tMs, points: f.points.map(([x, y, c]) => [1 - x, y, c]) }))
    const a = framesToTrack(frames), b = framesToTrack(mirrored, { mirrored: true })
    expect(meanError(a.frames[10], b.frames[10])).toBeLessThan(1e-6)
  })

  it('samples between frames and lines the ideal up with the turning point', () => {
    const track = framesToTrack(film('squat', { viewAngle: 90, durationMs: 4000 }))
    expect(track.durationMs).toBe(4000)
    const a = sampleTrack(track, 0)!, b = sampleTrack(track, 1)!
    expect(meanError(a, track.frames[0])).toBe(0)
    expect(meanError(b, track.frames[track.frames.length - 1])).toBe(0)
    const half = sampleTrack(track, 0.5 / 39)!
    expect(half.left_hip[1]).toBeCloseTo((track.frames[0].left_hip[1] + track.frames[1].left_hip[1]) / 2, 4)
    expect(Math.abs(track.peak - repProfile(squat).peakT)).toBeLessThan(0.12)
    expect(idealTime(track, squat, 0)).toBe(0)
    expect(idealTime(track, squat, 1)).toBeCloseTo(1, 6)
    expect(idealTime(track, squat, track.peak)).toBeCloseTo(repProfile(squat).peakT, 6)
  })
})
