# What the coach's language model does

During a guided workout a person says something to their phone. The model turns it into a short
list of **actions**. It does nothing else: it writes no advice and picks no weights. The app's
engine (`web/src/train/engine.ts`) checks each action and decides what happens and what is said.

    in:   phase and question, then the sentence
    out:  one to three actions, separated by "; "

## Input

- `phase`: `ready` (standing at the machine, before the set), `set` (in the middle of a set),
  `rest` (between sets)
- `asked`: what the coach has just asked. `none`, `effort` ("How was that set?"), `weight`
  ("What weight did you set?"), `reps` ("How many did you manage?"), `swap` ("Shall we do another
  machine instead?")
- the sentence: speech to text, so often without capitals or punctuation, sometimes with slips, in
  English, German, French or Arabic (standard or everyday spoken)

## Actions

| action | when |
|---|---|
| `easier` | too heavy, too hard, last reps failed; wants less, without a number |
| `harder` | too light, too easy; wants more, without a number |
| `good` | the set felt right; the weight is fine |
| `weight N` | sets the weight to N (kg). Also the answer to asked=weight |
| `weight +N`, `weight -N` | N kg more or less |
| `reps N` | N repetitions per set, wanted, or done when asked=reps |
| `sets N` | N sets of this exercise |
| `slower`, `faster` | the pace of the repetitions |
| `pause` | wait a moment |
| `resume` | go on, ready, start |
| `rest N` | rest N seconds ("two minutes" is `rest 120`) |
| `rest more` | a longer rest, without a number |
| `rest skip` | no rest, or the rest is over; go to the next set now |
| `skip` | leave out this exercise, without giving a reason that has its own action |
| `swap taken` | the machine is occupied, broken or not in this gym |
| `swap other` | wants another machine for the same purpose; does not like this one |
| `pain P` | pain or an injury at P: `knee` `back` `shoulder` `elbow` `wrist` `neck` `hip` `ankle` `other`. `back` is any part of the back. Muscles that simply burn from work are `easier`, not pain |
| `unwell` | dizzy, faint, sick, chest pain or pressure, cannot breathe, heart racing oddly |
| `time N` | only N minutes left for everything |
| `tired` | generally exhausted, bad day, wants a shorter or lighter workout |
| `stop` | end the whole workout |
| `ask muscles` | which muscles this trains |
| `ask setup` | how to adjust the seat, where to put feet or hands |
| `ask form` | how to do the movement, or whether they do it right; breathing too |
| `ask left` | how many reps, sets, exercises or minutes are left |
| `ask why` | why this exercise, weight or rest |
| `ask weight` | which weight to take |
| `repeat` | did not hear; say it again |
| `yes`, `no` | an answer to asked=swap, or a bare yes or no |
| `none` | not for the coach, or impossible to understand |

Rules

- Actions come in the order in which they are said. At most three.
- `unwell` stands alone: if someone feels unwell, nothing else matters.
- With pain, `pain P` is enough; add another action only if it is asked for as well ("my knee
  hurts, give me something else" is `pain knee; swap other`).
- A negation counts: "it does not hurt any more, let's go on" is `resume`; "not too heavy, just
  right" is `good`.
- "Done" or "finished" in the middle of a set, or a number after "I managed", is `reps N` if a
  number is given; "I can't do any more" in a set is `easier`.
- Speaking to somebody else ("no mate, I'm using it") is `none`.
- "Five on each side" is ten altogether: N is always the whole change, or the whole weight.
- Cramps, headaches and pain anywhere else (calf, thigh, hand, stomach) are `pain other`.
- Pain or dizziness that has gone is `resume`. Somebody else's pain is `none`.
- Muscle burn that is welcome is `good`; when it is too much, `easier`.
- Someone who corrects themselves means the last number.
