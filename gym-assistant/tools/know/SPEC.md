# What a question to the coach can mean

Outside a workout a person says or types something to the coach, in English, German, French or
Arabic. It becomes one **query**, a small JSON object. The query is answered from the knowledge
graph (`web/src/know`), never from the language model's memory.

## Queries

| query | when |
|---|---|
| `{"ask":"how","of":X}` | how to do X, set it up, breathe, what to avoid, mistakes |
| `{"ask":"muscles","of":X}` | which muscles X trains; what X is good for |
| `{"ask":"find", …}` | wants exercises or machines. Any of: `"muscle":M`, `"spare":[J…]` (joints that hurt or must be spared), `"with":[G…]` (only this equipment; `[]` means none at all), `"level":"easy"` or `"hard"`, `"quiet":true` (no jumping, neighbours), `"kind":"machine"` or `"cardio"` |
| `{"ask":"easier","of":X}` | an easier version of X; cannot do X yet |
| `{"ask":"harder","of":X}` | a harder version of X; X has become too easy |
| `{"ask":"instead","of":X}` | something else in place of X. `"spare":[J…]` if a joint is the reason, `"with":[G…]` if the equipment is |
| `{"ask":"joints","of":X}` | which joints X loads, or whether X is all right with a sore joint: then `"part":J` |
| `{"ask":"needs","of":X}` | which equipment X needs |
| `{"ask":"way","of":S}` | how to get to the skill S, which steps, what comes first |
| `{"ask":"compare","of":X,"and":Y}` | X or Y, which is better, the difference |
| `{"ask":"topic","topic":T}` | a general question on food, recovery or training |
| `{"ask":"mine","what":W}` | about the person's own data: `today` (what is planned), `why` (why that is planned today), `last` (the last training), `week` (this week), `goal` (how far to the goal) |
| `{"do":[…]}` | the person tells the coach something about today or about themselves, see below |
| `{"ask":"danger"}` | the person has a warning sign now: chest pain or pressure, fainting, cannot breathe, sudden numbness, a racing heart at rest |
| `{"ask":"other"}` | anything else: small talk, thanks, things that are not about training, or things the app cannot know |

- X, Y: the id of a movement in `web/src/moves/list.ts` or of a machine in `web/src/data/equipment.json`.
- S: one of `one_arm_push_up handstand full_planche muscle_up front_lever back_lever l_sit human_flag dragon_flag pistol_squat`.
- M: `neck upper_traps front_delts side_delts rear_delts chest biceps triceps forearms lats mid_back lower_back abs obliques hip_flexors glutes abductors adductors quads hamstrings calves shins`,
  or a whole area when no single muscle is meant: `legs back shoulders arms core`.
- J: `knee back shoulder elbow wrist neck hip ankle`.
- G: `bar low_bar dip_bars parallettes rings pole wall chair table anchor band dumbbells backpack rope`.
- T: `protein calories water creatine before_training after_training sleep warm_up soreness rest_between_sets how_often how_many_reps heart_zones losing_fat building_muscle cardio_amount breathing stretching ill`.

## Things to do

`{"do":[…]}` holds one to three of these, in the order said:

| action | when |
|---|---|
| `"sore J"`, `"fine J"` | J hurts now; J does not hurt any more |
| `"minutes N"` | only N minutes today |
| `"place home"`, `"place gym"`, `"place park"` | trains there today |
| `"have G"`, `"havenot G"` | has got G; does not have G any more |
| `"tired"` | worn out, slept badly: an easy day |
| `"rest"` | no training today |
| `"focus F"` | wants this today: `full upper lower core cardio_easy` |
| `"days N"` | wants to train N days a week |
| `"quiet"` | must not jump or make noise, in general |
| `"weight N"` | weighs N kg |
| `"aim A"` | new aim: `muscle strength fat endurance` |
| `"skill S"` | wants to learn S from now on |

Rules

- A joint that hurts together with a question about exercises is the question (`find`, `instead` or
  `joints` with the joint), not `sore`. "My knee hurts" alone is `{"do":["sore knee"]}`.
- Somebody else's pain is not `sore`.
- What the app cannot know (somebody else's training, the price of a gym, last year's weight) is `other`.
- Time or place in a sentence that asks for exercises is left out; equipment is `with`.
- "I want to train my upper body today" without a question is `focus upper`.
- "I can't do X yet" is `easier` even if X is one of the skills. "I want to learn S" and "how do I get
  to S" both count as right for either `way` or `skill S`.
- "Upper back" is `mid_back`. A cardio machine is `"kind":"cardio"`.
- `level` only if easy, light, for beginners, hard, tough or the like is said.
