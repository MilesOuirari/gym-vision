import { Beam, Block, Tube } from '../kit'
import { defineDemo } from '../demo'
import { HeldBarbell } from '../shared/gear'
import { BACK_SQUAT, behindBar, HIGH_BAR, JHook, overheadPress, Pair, Post, squat } from '../shared/racks'

// Two posts on a low base. The lifter takes the bar out of the hooks, steps back and presses or squats.
const X = 0.55
const Z = 0.42
const H = 1.83

function Stand({ hooks, arms }: { hooks: number; arms: number }) {
  return (
    <>
      <Pair>{(s) => <>
        <Post x={s * X} z={Z} height={H} holes={[0.5, H - 0.1]} />
        <Beam from={[s * X, 0.04, -0.26]} to={[s * X, 0.04, 0.98]} w={0.075} d={0.07} face={[0, 1, 0]} />
        <Beam from={[s * X, 0.045, -0.275]} to={[s * X, 0.045, -0.235]} w={0.085} d={0.085} face={[0, 1, 0]} finish="rubber" />
        <Beam from={[s * X, 0.045, 0.955]} to={[s * X, 0.045, 0.995]} w={0.085} d={0.085} face={[0, 1, 0]} finish="rubber" />
        <Beam from={[s * X, 0.06, 0.86]} to={[s * X, 0.52, Z + 0.03]} w={0.05} d={0.05} />
        <Block at={[s * X, H + 0.006, Z]} size={[0.078, 0.014, 0.078]} finish="rubber" solid="ignore" />
        <JHook x={s * X} y={hooks} z={Z} />
        <Block at={[s * X, arms, Z]} size={[0.09, 0.16, 0.09]} finish="accent" name="spotter bracket" />
        <Beam from={[s * X, arms, Z]} to={[s * X, arms, -0.1]} w={0.05} d={0.055} face={[0, 1, 0]} finish="accent" name="spotter arm" />
        <Tube from={[s * X, arms, -0.09]} to={[s * X, arms + 0.07, -0.09]} r={0.016} finish="accent" name="spotter arm" />
      </>}</Pair>
      <Beam from={[-X, 0.04, 0.8]} to={[X, 0.04, 0.8]} w={0.07} d={0.065} face={[0, 1, 0]} />
    </>
  )
}

const press = overheadPress()
const down = squat({ carry: HIGH_BAR, lean: [5, 34], arms: behindBar })

export const demos = [defineDemo({
  id: 'overhead_press',
  name: { en: 'Overhead press', de: 'Überkopfdrücken stehend', fr: 'Développé militaire', ar: 'الضغط فوق الرأس' },
  phases: ['press', 'lower'],
  tempo: { out: 1.4, hold: 0.3, back: 1.8, rest: 0.4 },
  view: 28,
  bounds: [[-1.1, 0, -0.4], [1.1, 2.25, 1.05]],
  muscles: { front_delts: 1, side_delts: 0.8, triceps: 0.7, upper_traps: 0.4, abs: 0.35 },
  pose: press.pose,
  expect: [
    { joint: 'elbow', start: [110, 145], end: [5, 25] },
    { joint: 'shoulder', start: [15, 50], end: [155, 180] },
    { joint: 'trunk', start: [-15, 0], end: [-5, 8] },
    { joint: 'knee', start: [0, 22], end: [0, 22] },
  ],
  Machine: () => <><Stand hooks={press.bar(0)[1] - 0.06} arms={1.02} /><HeldBarbell at={press.bar} length={2.2} plate={0.19} /></>,
}), defineDemo({
  ...BACK_SQUAT,
  view: 84,
  bounds: [[-1.1, 0, -0.5], [1.1, 1.85, 1.05]],
  pose: down.pose,
  Machine: () => <><Stand hooks={down.bar(0)[1] - 0.07} arms={down.bar(1)[1] - 0.07} /><HeldBarbell at={down.bar} length={2.2} plate={0.225} /></>,
})]
