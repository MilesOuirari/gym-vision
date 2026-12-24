# Knowledge graph and Gemma 4 E2B: test

Not in the app yet. The question: does a bigger language model on the phone, held in place by a graph
of what the app knows, answer better than the key words version 2.6 uses?

How it works: the person's sentence → warning signs by key words → Gemma writes one short line in a
small query language (`SPEC.md`), and a grammar made for that sentence lets only names from the graph
through → `check.ts` compares joints, equipment and level with the words really said → `answer.ts`
looks the answer up in the graph → Gemma puts the facts into one to three sentences. Warnings, and what
is easier or harder, are said by the app word for word.

The code is in `web/src/know`. The graph is built from the app's own lists: about 295 exercises and
machines, over 1500 links (trains, loads, needs, easier/harder, skills), 19 short notes with sources.

## Results

Gemma 4 E2B, Q4_0 (2.84 GB), llama.cpp, 4 threads of a 2.1 GHz server processor. **Not measured on a
phone.** A question counts as understood only if the whole query is right.

| Questions | 2.6 key words | Gemma + graph |
|---|---|---|
| Practice, 40 (used for tuning) | 13 | 38 |
| First unseen set, 240 (one run) | 45 (19 %) | 178 (74 %) |
| Second unseen set, 240 (one run, after improvements) | 45 (19 %) | **195 (81 %)** |

Second set by language, of 60 each: English 51, German 50, French 49, Arabic 45. After looking at the
misses the rules were improved again; the same recorded output then scores 199, but that set is no
longer unseen, so 81 % is the number to quote. The questions were written by a language model, not
collected from people.

- Time: 0.6 s (median) to understand, 0.3 s more to the first word of the answer, 2 s for all of it.
- Warning signs: Gemma recognised all 16 in the two sets. The key words missed 3 of the 8 in the second
  set; those gaps are closed now.
- 60 answers in four languages were read, with and without the graph's facts, by the author of this
  test (not by native speakers). With facts: no number that is not in the facts. Weak spots: clumsy
  German and Arabic, and names or instructions swapped when two exercises are in the facts.
- Without the graph the same model suggested, for a sore shoulder, incline or overhead presses, and for a
  sore knee, lunges.

Run it: start `llama-server` with the model, then in `web`
`KNOW_URL=http://127.0.0.1:8099 KNOW_SET=test2 KNOW_OUT=out.jsonl KNOW_STYLE=turns npx vitest run tests/know-score.test.ts`
