# The coach's language model

Turns what a person says during a guided workout into actions. `SPEC.md` is the language of those
actions and the rules for labelling. The model is Granite 4.0 350M (IBM, Apache 2.0) with a LoRA
adapter trained here on a CPU.

| File | |
| --- | --- |
| `data/{en,de,fr,ar}.train.jsonl` | 6,901 sentences written for this app |
| `data/test.jsonl` | 800 sentences written separately, for scoring only |
| `train.py` | trains the adapter; holds back every twelfth sentence |
| `export.py` | writes `talk/src/main/assets/coach/actions.gguf` |
| `evaluate.py` | scores the exported file with the app's own runtime |

```bash
pip install torch transformers peft gguf
python train.py --base granite-4.0-350m --out run
python export.py --llama llama.cpp --base granite-4.0-350m --gguf granite-4.0-350m-Q4_K_M.gguf --adapter run --out ../../talk/src/main/assets/coach/actions.gguf
cmake -S ../../talk/src/main/cpp -B build -DLLAMA_DIR=<absolute path to llama.cpp> && cmake --build build --target coach_eval
python evaluate.py --eval build/coach_eval --base granite-4.0-350m-Q4_K_M.gguf --adapter ../../talk/src/main/assets/coach/actions.gguf --held run/held.jsonl
```

The sentences, including the test, were written with the help of an AI and not collected from
people in a gym, and no native speaker has reviewed the German, French and Arabic.
