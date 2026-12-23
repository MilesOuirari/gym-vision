"""The coach's language: what goes into the model, what may come out, and how lines are read."""
import json
import re

PARTS = "knee back shoulder elbow wrist neck hip ankle other".split()
ASKS = "muscles setup form left why weight".split()
N = r"\d{1,3}(?:\.\d{1,2})?"
ACTION = re.compile(
    rf"easier|harder|good|weight [+-]?{N}|reps \d{{1,3}}|sets \d{{1,2}}|slower|faster|pause|resume|rest (?:\d{{1,3}}|more|skip)"
    rf"|skip|swap (?:taken|other)|pain (?:{'|'.join(PARTS)})|unwell|time \d{{1,3}}|tired|stop|ask (?:{'|'.join(ASKS)})|repeat|yes|no|none"
)


def valid(out: str) -> bool:
    parts = out.split("; ")
    return 1 <= len(parts) <= 3 and all(ACTION.fullmatch(p) for p in parts)


def prompt(phase: str, asked: str, text: str) -> str:
    """The same line is built in web/src/train/coach.ts."""
    return f"{phase} {asked}: {text.strip()}\n"


def read(path):
    with open(path, encoding="utf-8") as f:
        return [json.loads(line) for line in f if line.strip()]
