import type { Profile } from '../contracts/nutrition'

/** The reference person used across the tests: a 30-year-old, 80 kg, 180 cm man. */
export const BASE: Profile = {
  sex: 'male',
  age: 30,
  heightCm: 180,
  weightKg: 80,
  activity: 'moderate',
  trainingDays: 4,
  goal: 'maintain',
  pace: 'normal',
  diet: 'none',
  avoid: [],
  mealsPerDay: 4,
}

export function person(changes: Partial<Profile>): Profile {
  return { ...BASE, ...changes }
}

/** A grid of profiles covering both sexes, body sizes from very light to very heavy, ages, activity, goals and paces. */
export function profileGrid(): Profile[] {
  const out: Profile[] = []
  const bodies: [number, number][] = [
    [150, 45],
    [160, 55],
    [165, 70],
    [175, 80],
    [180, 100],
    [190, 60],
    [200, 120],
    [170, 130],
  ]
  for (const sex of ['male', 'female'] as const)
    for (const [heightCm, weightKg] of bodies)
      for (const age of [16, 25, 45, 70])
        for (const activity of ['sedentary', 'moderate', 'very_active'] as const)
          for (const goal of ['lose_fat', 'maintain', 'build_muscle'] as const)
            for (const pace of ['slow', 'fast'] as const)
              out.push({ ...BASE, sex, heightCm, weightKg, age, activity, goal, pace, trainingDays: activity === 'sedentary' ? 0 : activity === 'moderate' ? 2 : 5 })
  return out
}
