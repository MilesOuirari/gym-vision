/** What the search for a weight needs to know of a person. */
import type { Person } from '../person/person'
import type { Lifter } from './finding'

export const lifterOf = (p: Person): Lifter => ({
  bodyKg: p.basics.weightKg, sex: p.basics.sex, age: p.basics.age, since: p.since, care: p.care,
  // Until the questions are answered these are only assumptions.
  push: p.asked ? p.best.push : null, pull: p.asked ? p.best.pull : null,
})
