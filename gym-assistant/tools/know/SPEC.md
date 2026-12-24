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
| `{"ask":"substance","of":N}` | a question about one supplement, vitamin, mineral, or sugar, salt, saturated fat: what it does, how much, when, whether it helps, whether it is safe |
| `{"ask":"mine","what":W}` | about the person's own data: `today` (what is planned), `why` (why that is planned today), `last` (the last training), `week` (this week), `goal` (how far to the goal), `food` (what, when or how much they are to eat today: calories, protein, meal times, fasting window), `vitamins` (which vitamins or minerals they get enough of, or too little) |
| `{"do":[…]}` | the person tells the coach something about today or about themselves, see below |
| `{"ask":"danger"}` | the person has a warning sign now: chest pain or pressure, fainting, cannot breathe, sudden numbness, a racing heart at rest |
| `{"ask":"other"}` | anything else: small talk, thanks, things that are not about training, or things the app cannot know |

- X, Y: the id of a movement in `web/src/moves/list.ts` or of a machine in `web/src/data/equipment.json`.
- S: one of `one_arm_push_up handstand full_planche muscle_up front_lever back_lever l_sit human_flag dragon_flag pistol_squat`.
- M: `neck upper_traps front_delts side_delts rear_delts chest biceps triceps forearms lats mid_back lower_back abs obliques hip_flexors glutes abductors adductors quads hamstrings calves shins`,
  or a whole area when no single muscle is meant: `legs back shoulders arms core`.
- J: `knee back shoulder elbow wrist neck hip ankle`.
- G: `bar low_bar dip_bars parallettes rings pole wall chair table anchor band dumbbells backpack rope`.
- N: `creatine protein_powder caffeine vitamin_d vitamin_b12 omega3 iron magnesium calcium zinc iodine folic_acid vitamin_c vitamin_k2 multivitamin electrolytes beta_alanine citrulline beetroot_nitrate eaa_bcaa glutamine hmb collagen ashwagandha melatonin probiotics psyllium green_tea_extract l_carnitine cla fat_burners testosterone_boosters vit_a vit_b1 vit_b2 vit_b3 vit_b5 vit_b6 vit_b7 vit_e vit_k copper manganese phosphorus potassium selenium sodium saturated sugars`.
  Vitamin B9 is `folic_acid`, vitamin D, C and B12 are the ones without `vit_`.
- T: `protein calories water before_training after_training sleep warm_up soreness rest_between_sets how_often how_many_reps heart_zones losing_fat building_muscle cardio_amount breathing stretching ill`.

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
- Creatine is a `substance`, no topic. "How much protein do I need" in general is the topic; "how much protein today" or "have I got left" is `mine food`.
- `level` only if easy, light, for beginners, hard, tough or the like is said.

### Changing the app (since 2.9)

The same `do` list. Days are `mon tue wed thu fri sat sun`; times `HH:MM`; X is an exercise or machine.

| act | the person says |
|---|---|
| `"days_only mon,thu"`, `"days_add sat"`, `"days_drop fri"` | can train only on these days; also on; no longer ever on |
| `"off tomorrow"`, `"off thu"` | this one time not on that day |
| `"away N"`, `"back_again"` | on holiday, travelling or ill for N days (ill without a number: 3; holiday without a number: 7); is back or well again |
| `"always home/gym/park"`, `"also home/gym/park"` | from now on trains there; there as well (joined a gym) |
| `"never X"`, `"allow X"`, `"swap X"` | never plan X again; X may be planned again; no X in today's session, something else |
| `"minutes_always N"` | N minutes per session from now on |
| `"diet none/vegetarian/vegan/halal/pescatarian"` | what they eat; `none` = eats everything again |
| `"avoid F"`, `"eats F"` | F = pork fish shellfish dairy egg gluten nuts peanut sesame soy: allergy or dislike; eats it again |
| `"meals 3/4/5"` | meals per day |
| `"style balanced/high_protein/mediterranean/low_carb/keto/low_fat/plant_rich/dash/paleo"` | the kind of diet programme wanted |
| `"fasting none/h12/h14/h16/h18/five_two/ramadan"` | wants to fast like this (h16 = 16 hours, 16:8) ; stops fasting |
| `"first_meal HH:MM"`, `"train_at HH:MM"` | when they first eat; when they usually train |
| `"goal_weight N"`, `"pace slow/normal/fast"`, `"stop_diet"` | wants to weigh N kg; lose weight at this pace; ends the weight programme |
| `"language en/de/fr/ar"`, `"units kg/lb"`, `"voice on/off"`, `"motion less/full"` | the app's language, units, reading aloud, less animation |
| `"age N"`, `"height N"` (cm), `"pulse N"` (resting), `"level new/some/years"` | about the person |
| `"best push/pull/squat/plank N"` | can do N push-ups, pull-ups, squats in a row, or hold a plank N seconds |
| `"pregnant"` | is pregnant |
| `"did cardio N"`, `"did strength N"` | has already done N minutes of it outside the app |
| `"ate"` | has eaten or drunk something: only this word, the app finds the foods itself |
| `"start"`, `"undo"` | begin the training now; take the last change back |
| `"open today/week/food/progress/profile/settings/library/camera/meal_photo/skills/cardio/vitamins"` | wants to see that page |
| `"loud"` | jumping is fine again |
