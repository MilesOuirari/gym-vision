# The coach's language model

Turns what a person says during a guided workout into actions. `SPEC.md` is the language of those
actions and the rules for labelling. The model is Granite 4.0 350M (IBM, Apache 2.0) with a LoRA
adapter trained here on a CPU.

| File | |
| --- | --- |
| `data/{en,de,fr,ar}.train.jsonl` | 6,901 sentences written for this app; a twelfth is held back for choices |
| `data/{en,de,fr,ar}.2.train.jsonl` | 4,300 more, for training only |
| `data/test.jsonl` | 800 sentences written separately, for scoring only |
| `data/{en,de,fr,ar}.3.train.jsonl` | 1,820 on feeling unwell, and look-alikes |
| `data/unwell.test.jsonl` | 240 sentences for the warning signs, written separately, for scoring only |
| `train.py` | trains the adapter, can go on after an interruption (`--resume`) |
| `export.py` | writes `talk/src/main/assets/coach/actions.gguf` |
| `evaluate.py` | scores the exported file with the app's own runtime |

```bash
pip install torch transformers peft gguf
python train.py --base granite-4.0-350m --out run
python export.py --llama llama.cpp --base granite-4.0-350m --gguf granite-4.0-350m-Q4_K_M.gguf --adapter run --out ../../talk/src/main/assets/coach/actions.gguf
cmake -S ../../talk/src/main/cpp -B build -DLLAMA_DIR=<absolute path to llama.cpp> && cmake --build build --target coach_eval
python evaluate.py --eval build/coach_eval --base granite-4.0-350m-Q4_K_M.gguf --adapter ../../talk/src/main/assets/coach/actions.gguf --held run/held.jsonl
```

The adapter in the app was trained in three rounds, each going on from the one before (`--resume 1`):
1,200 steps at a learning rate of 5e-4 on the first batch, 1,200 at 4e-4 on the first two, 900 at 3e-4
on all three; under three hours on four CPU cores.

What the person gets, model and warning words together, is scored with the web tests:
`evaluate.py --save said.txt`, then `COACH_MODEL=said.txt npx vitest run tests/coach-score.test.ts` in `web`;
`COACH_UNWELL` does the same for `tests/coach-unwell.test.ts`.

The sentences, including the test, were written with the help of an AI and not collected from
people in a gym, and no native speaker has reviewed the German, French and Arabic.
