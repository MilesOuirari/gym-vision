# Knowledge graph and Gemma 4 E2B: test

In the app since 2.8 ("Ask your coach"). The question was: does a bigger language model on the phone,
held in place by a graph of what the app knows, understand better than the key words of version 2.6?

How it works: the person's sentence → warning signs by key words → Gemma writes one short line in a
small query language (`SPEC.md`), and a grammar made for that sentence lets only names from the graph
through → `check.ts` compares joints, equipment and level with the words really said → `answer.ts`
looks the answer up in the graph and says it in the app's own sentences.

The model does not word the answers. That was tried: for general advice it took 2 to 4 s longer and was
no better than the app's text, and of 21 instructions for machines in German, French and Arabic several
were clumsy or wrong. Those are now written texts (`web/src/know/machines`).

The code is in `web/src/know`. The graph is built from the app's own lists: about 295 exercises and
machines, over 1500 links (trains, loads, needs, easier/harder, skills), 19 short notes with sources.

## Results

**Version 2.9: telling the coach what to change.** The model now also writes orders (`do days_only mon,thu`,
`do never burpee`, `do avoid nuts` …). Three sets of new sentences, a quarter per language, written by a language
model that saw only `SPEC.md`; each was scored once before anything was changed because of it:

| New sentences, first run | Key words only | With Gemma |
|---|---|---|
| `orders`, 160 | 71 (44 %) | 102 (64 %) |
| `orders2`, 120, after the first round of fixes | 69 (57 %) | 83 (69 %) |
| `orders3`, 120, after the second round | 90 (75 %) | **101 (84 %)** |

84 % (English 24, German 26, French 24, Arabic 27 of 30) and 75 % without the download are the numbers to quote.
After looking at the misses the rules were improved again (112 and 110 of 120 on the same sentences, which are
no longer new). A sentence counts only if every part of it is right. What the model writes is held against the
sentence act by act (`check.ts`, `proven` in `web/src/person/orders.ts`); that step first threw away good readings,
which was the largest single gain when repaired.

Questions did not suffer from the longer prompt: `test3` 140 of 160 (2.8: 141), `test2` 209 of 240 (207), practice 37 of 40 (37).

**Version 2.8**, through the app's own engine (`thinker_eval`), on 160 questions nobody had looked at
before, 40 per language, one run: **139 understood completely (87 %)** — English 36, German 37, French 32,
Arabic 34. Half a second per question (median) on this computer. All four warning signs were caught. The
rules were improved once more afterwards (141 on the same recording, which is then no longer unseen).
The questions include supplements and the person's own data, which the older sets below do not.

**First test**, before it was built in:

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

Run it with the app's engine, in `web`:
`KNOW_SET=test3 KNOW_JOBS=jobs.txt npx vitest run tests/know-score.test.ts`, then
`thinker_eval model.gguf jobs.txt 4 folder > said.txt` (built from `talk/src/main/cpp`), then
`KNOW_SET=test3 KNOW_SAID=said.txt KNOW_OUT=out.jsonl npx vitest run tests/know-score.test.ts`
