"""Fine-tunes Granite 4.0 350M (Apache 2.0, IBM) to turn what a person says into actions.

    python train.py --base <folder of ibm-granite/granite-4.0-350m> --out <folder> [--steps 900]

LoRA on every linear layer of the language model, on the CPU. The sentences in data/*.train.jsonl
are read with fresh numbers, contexts, joins and speech-to-text noise each time. One sentence in
twelve is held back to choose settings by; data/test.jsonl is never read here.
"""
import argparse
import glob
import json
import math
import random
import time
from pathlib import Path

import torch
from peft import LoraConfig, PeftModel, get_peft_model
from transformers import AutoModelForCausalLM, AutoTokenizer

from common import prompt, read, valid

HERE = Path(__file__).parent
AND = {
    "en": [" and ", " also ", " and also ", " ", ", ", " oh and ", " plus "],
    "de": [" und ", " und außerdem ", " ", ", ", " ach und ", " und dann ", " also "],
    "fr": [" et ", " et aussi ", " ", ", ", " ah et ", " et puis ", " du coup "],
    "ar": [" و", " وكمان ", " وأيضا ", " ", "، ", " وبعدين "],
}
# Of each group one action at most in a joined sentence, so that it does not contradict itself.
GROUP = {"easier": "load", "harder": "load", "good": "load", "weight": "load", "tired": "load", "slower": "pace", "faster": "pace", "pause": "go", "resume": "go",
         "rest": "go", "skip": "what", "swap": "what", "stop": "what", "pain": "what"}
ALONE = {"unwell", "none", "yes", "no", "repeat", "stop"}


def number(kind: str, lang: str, r: random.Random):
    if kind == "weight":
        n = r.choice([r.randrange(5, 60), r.randrange(10, 205, 5), r.choice([2.5, 7.5, 12.5, 17.5, 22.5, 37.5])])
    elif kind == "delta":
        n = r.choice([1, 2, 2.5, 3, 4, 5, 5, 6, 7.5, 8, 10, 10, 15, 20])
    elif kind == "reps":
        n = r.randrange(3, 26)
    elif kind == "sets":
        n = r.randrange(1, 7)
    elif kind == "time":
        n = r.choice([r.randrange(5, 60, 5), r.randrange(3, 61)])
    else:
        n = r.choice([15, 20, 30, 40, 45, 60, 75, 90, 100, 120, 150, 180])
    out = f"{n:g}"
    said = out.replace(".", "," if lang in ("de", "fr") and r.random() < 0.7 else ".")
    if lang == "ar" and r.random() < 0.35:
        said = said.translate(str.maketrans("0123456789.", "٠١٢٣٤٥٦٧٨٩٫"))
    return out, said


def fill(line: dict, r: random.Random) -> dict:
    out, text = line["out"], line["text"]
    if "{n}" in out:
        done = []
        for part in out.split("; "):
            if "{n}" in part:
                word = part.split()[0]
                n, said = number("delta" if word == "weight" and ("+" in part or "-" in part) else word, line["lang"], r)
                part, text = part.replace("{n}", n), text.replace("{n}", said, 1)
            done.append(part)
        out = "; ".join(done)
    return {**line, "out": out, "text": text.replace("{n}", "")}


def noisy(text: str, r: random.Random) -> str:
    if r.random() < 0.6:
        text = text.lower()
    if r.random() < 0.6:
        text = "".join(c for c in text if c not in "!?…،؟;:" and not (c == "." and True) or c.isalnum()) if not any(c.isdigit() for c in text) else text.rstrip(".!?؟")
    if r.random() < 0.06 and len(text) > 8:
        i = r.randrange(1, len(text) - 2)
        if text[i].isalpha() and text[i + 1].isalpha():
            text = r.choice([text[:i] + text[i + 1:], text[:i] + text[i + 1] + text[i] + text[i + 2:], text[:i] + text[i] + text[i:]])
    return text


def sample(lines: list, r: random.Random) -> dict:
    line = fill(r.choice(lines), r)
    phase, asked = line.get("phase"), line.get("asked")
    first = line["out"].split()[0]
    if r.random() < 0.16 and not asked and first not in ALONE and ";" not in line["out"]:
        for _ in range(8):
            other = fill(r.choice(lines), r)
            word = other["out"].split()[0]
            if other["lang"] == line["lang"] and ";" not in other["out"] and not other.get("asked") and word not in ALONE and other["out"] != line["out"] and (
                GROUP.get(word, word) != GROUP.get(first, first) or word == "ask" and first != "ask"
            ):
                line = {**line, "out": f"{line['out']}; {other['out']}", "text": line["text"].rstrip(" .!") + r.choice(AND[line["lang"]]) + other["text"]}
                phase = phase or other.get("phase")
                break
    if not asked:
        # Most sentences mean the same whatever was asked; bare answers carry their question in the data.
        asked = "none" if first in ("yes", "no", "good") or r.random() < 0.72 else r.choice(["effort", "effort", "weight", "reps", "swap"])
    return {"in": prompt(phase or r.choice(["ready", "set", "rest"]), asked, noisy(line["text"], r)), "out": line["out"], "lang": line["lang"]}


def main():
    p = argparse.ArgumentParser()
    p.add_argument("--base", required=True)
    p.add_argument("--out", required=True)
    p.add_argument("--steps", type=int, default=900)
    p.add_argument("--batch", type=int, default=32)
    p.add_argument("--lr", type=float, default=5e-4)
    p.add_argument("--rank", type=int, default=16)
    p.add_argument("--threads", type=int, default=4)
    p.add_argument("--resume", type=int, default=0, metavar="STEP", help="go on from the adapter in --out, saved at this step (0: start anew)")
    a = p.parse_args()
    torch.manual_seed(1)
    torch.set_num_threads(a.threads)
    r = random.Random(1)

    # The first batch (en.train.jsonl …) gives the held-back sentences; later ones (en.2.train.jsonl …) only train.
    lines, later = [], []
    for path in sorted(glob.glob(str(HERE / "data" / "*.train.jsonl"))):
        for x in read(path):
            x["lang"] = Path(path).name[:2]
            if valid(x["out"].replace("{n}", "5")):
                (lines if Path(path).name.count(".") == 2 else later).append(x)
            else:
                print("left out:", x)
    r.shuffle(lines)
    held, lines = lines[: len(lines) // 12], lines[len(lines) // 12:] + later
    # Rare actions are seen as often as common ones, up to a point.
    count = {}
    key = lambda x: " ".join(w for w in x["out"].split("; ")[0].split()[:2] if not any(c.isdigit() or c == "{" for c in w)) if ";" not in x["out"] else "several"
    for x in lines:
        count[key(x)] = count.get(key(x), 0) + 1
    pool = [x for x in lines for _ in range(max(1, min(3, round(40 / count[key(x)]))))] + [x for x in lines if x["out"] == "unwell"]
    print(len(lines), "sentences,", len(held), "held back,", len(pool), "in the pool")

    tok = AutoTokenizer.from_pretrained(a.base)
    model = AutoModelForCausalLM.from_pretrained(a.base, dtype=torch.bfloat16)
    if a.resume:
        model = PeftModel.from_pretrained(model, a.out, is_trainable=True)
    else:
        model = get_peft_model(model, LoraConfig(r=a.rank, lora_alpha=2 * a.rank, target_modules=["input_linear", "output_linear", "q_proj", "k_proj", "v_proj", "o_proj"]))
    core = model.base_model.model
    # In 16 bits the way back through the vocabulary takes ten times as long on some CPUs.
    head = core.lm_head.weight.detach().float().T
    weights = [w for w in model.parameters() if w.requires_grad]
    opt = torch.optim.AdamW(weights, a.lr, weight_decay=0.01)

    def loss_of(batch):
        ids = [(tok(b["in"]).input_ids, tok(b["out"]).input_ids + [tok.eos_token_id]) for b in batch]
        width = max(len(x) + len(y) for x, y in ids)
        x = torch.full((len(ids), width), tok.pad_token_id)
        y = torch.full((len(ids), width), -100)
        for i, (q, w) in enumerate(ids):
            x[i, : len(q) + len(w)] = torch.tensor(q + w)
            y[i, len(q): len(q) + len(w)] = torch.tensor(w)
        hidden = core.model(input_ids=x, attention_mask=(x != tok.pad_token_id).long()).last_hidden_state
        wanted = y[:, 1:]
        # The vocabulary is a third of the work, so only the answer is scored.
        picked = hidden[:, :-1][wanted != -100].contiguous()
        logits = picked.float() @ head / core.config.logits_scaling
        return torch.nn.functional.cross_entropy(logits, wanted[wanted != -100])

    check = sorted((sample([x], random.Random(i)) for i, x in enumerate(held)), key=lambda x: len(x["in"]))
    Path(a.out).mkdir(parents=True, exist_ok=True)
    (Path(a.out) / "held.jsonl").write_text("".join(json.dumps(x, ensure_ascii=False) + "\n" for x in check))
    queue = []

    def batch():
        # Sentences of similar length together: far less padding to work through.
        if not queue:
            many = sorted((sample(pool, r) for _ in range(a.batch * 12)), key=lambda x: len(tok(x["in"]).input_ids))
            queue.extend(many[i: i + a.batch] for i in range(0, len(many), a.batch))
            r.shuffle(queue)
        return queue.pop()

    state = Path(a.out) / "optimizer.pt"
    if a.resume:
        r.seed(1000 + a.resume)
        if state.exists():
            opt.load_state_dict(torch.load(state, weights_only=True))
    start = time.time()
    seen = None
    for step in range(a.resume + 1, a.steps + 1):
        for g in opt.param_groups:
            g["lr"] = a.lr * min(1, (step - a.resume) / 40) * 0.5 * (1 + math.cos(math.pi * step / a.steps))
        loss = loss_of(batch())
        loss.backward()
        torch.nn.utils.clip_grad_norm_(weights, 1.0)
        opt.step()
        opt.zero_grad()
        seen = loss.item() if seen is None else 0.95 * seen + 0.05 * loss.item()
        if step in (25, 50) or step % 100 == 0 or step == a.steps:
            with torch.no_grad():
                val = sum(loss_of(check[i: i + 64]).item() for i in range(0, len(check), 64)) / math.ceil(len(check) / 64)
            print(f"{step:5d}  loss {seen:.3f}  held back {val:.3f}  {time.time() - start:.0f} s", flush=True)
        if step % 25 == 0:
            model.save_pretrained(a.out)
            torch.save(opt.state_dict(), state)
            (Path(a.out) / "step").write_text(str(step))
    model.save_pretrained(a.out)


if __name__ == "__main__":
    main()
