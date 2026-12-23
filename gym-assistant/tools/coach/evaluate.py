"""Scores the coach's language model on data/test.jsonl: sentences written independently of the training data.

  python evaluate.py --eval coach_eval --base base.gguf --adapter actions.gguf [--rules rules.txt] [--held held.jsonl]

--rules: one line of actions per test sentence, written by web/src/train/score.test.ts (the key words alone).
--held:  sentences held back in training (train.py writes them); used to choose the sureness below which the
         coach asks. The test sentences are never used for a choice.
"""
import argparse
import collections
import pathlib
import re
import subprocess
import unicodedata

from common import prompt, read

HERE = pathlib.Path(__file__).parent


def ask(a, items):
    grammar = HERE.parent.parent / "talk/src/main/assets/coach/actions.gbnf"
    done = subprocess.run([a.eval, a.base, a.adapter, str(grammar), str(a.threads)], input="".join(x.get("in") or prompt(x["phase"], x["asked"], x["text"]) for x in items),
                          capture_output=True, text=True, check=True)
    rows = [line.split(" ", 2) for line in done.stdout.splitlines()]
    assert len(rows) == len(items), (len(rows), len(items), done.stderr[-500:])
    return [(float(r[0]), float(r[1]), r[2] if len(r) > 2 else "") for r in rows]


def same(x, y):
    parts = lambda s: sorted(p.strip() for p in s.split(";"))
    return parts(x) == parts(y)


def plain(text):
    text = unicodedata.normalize("NFKD", text.lower())
    return re.sub(r"\W+", " ", "".join(c for c in text if not unicodedata.combining(c))).strip()


def table(name, items, said, seen):
    by = collections.defaultdict(list)
    for x, s in zip(items, said):
        good = same(x["out"], s)
        by["all"].append(good)
        by[x["lang"]].append(good)
        if plain(x["text"]) not in seen:
            by["not in training"].append(good)
        for part in {p.split()[0] for p in x["out"].split(";")}:
            by["  " + part].append(good)
    print(f"\n{name}")
    for k, v in sorted(by.items(), key=lambda kv: (kv[0].startswith(" "), kv[0])):
        print(f"  {k:18} {sum(v):4}/{len(v):<4} {100 * sum(v) / len(v):5.1f} %")
    for sign in ("unwell", "pain"):
        want = [sign in x["out"] for x in items]
        got = [sign in s for s in said]
        print(f"  {sign}: found {sum(w and g for w, g in zip(want, got))} of {sum(want)}, wrongly said {sum(g and not w for w, g in zip(want, got))}")


def main():
    p = argparse.ArgumentParser()
    p.add_argument("--eval", required=True)
    p.add_argument("--base", required=True)
    p.add_argument("--adapter", required=True)
    p.add_argument("--rules")
    p.add_argument("--held")
    p.add_argument("--threads", type=int, default=4)
    p.add_argument("--wrong", type=int, default=0, help="show this many mistakes")
    p.add_argument("--save", help="write '<sureness> <actions>' per test sentence")
    a = p.parse_args()

    seen = {plain(x["text"]) for lang in ("en", "de", "fr", "ar") for x in read(HERE / f"data/{lang}.train.jsonl")}
    if a.held:
        items = read(a.held)
        rows = ask(a, items)
        good = [same(x["out"], r[2]) for x, r in zip(items, rows)]
        print(f"held back in training: {sum(good)}/{len(good)}")
        print("  asks below   asked   right without asking   mistakes done unasked")
        for limit in (0, .4, .5, .6, .7, .8, .9):
            sure = [g for g, r in zip(good, rows) if r[0] >= limit]
            print(f"  {limit:10.1f} {len(good) - len(sure):7} {100 * sum(sure) / max(1, len(sure)):18.1f} % {len(sure) - sum(sure):18}")

    items = read(HERE / "data/test.jsonl")
    rows = ask(a, items)
    said = [r[2] for r in rows]
    if a.save:
        pathlib.Path(a.save).write_text("".join(f"{r[0]} {r[2]}\n" for r in rows))
    table("language model", items, said, seen)
    if a.rules:
        table("key words alone", items, pathlib.Path(a.rules).read_text().splitlines(), seen)
    ms = sorted(r[1] for r in rows)
    print(f"\n{ms[len(ms) // 2]:.0f} ms in the middle, {ms[int(len(ms) * .95)]:.0f} ms for 95 of 100, on {a.threads} threads of this computer")
    for x, r in [(x, r) for x, r in zip(items, rows) if not same(x["out"], r[2])][:a.wrong]:
        print(f"  {x['lang']} {x['phase']} {x['asked']}: {x['text']}\n     want {x['out']} | got {r[2]} ({r[0]:.2f})")


if __name__ == "__main__":
    main()
