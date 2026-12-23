"""Turns a trained adapter into the file the app loads.

  python export.py --llama <llama.cpp folder> --base <model folder> --gguf <base .gguf> --adapter <train.py --out> --out actions.gguf

The model has no Mamba layers, so IBM's GGUF calls it "granite", while llama.cpp's converter names the
adapter after the model's class, "granitehybrid", and the runtime then refuses the pair. The weights are
the same either way, so the adapter takes over the base's name once every tensor is found to fit.
"""
import argparse
import subprocess
import sys
import tempfile
from pathlib import Path

import gguf


def main():
    p = argparse.ArgumentParser()
    for name in ("llama", "base", "gguf", "adapter", "out"):
        p.add_argument("--" + name, required=True)
    a = p.parse_args()
    with tempfile.TemporaryDirectory() as folder:
        raw = str(Path(folder) / "raw.gguf")
        subprocess.run([sys.executable, str(Path(a.llama) / "convert_lora_to_gguf.py"), "--base", a.base, "--outtype", "f16", "--outfile", raw, a.adapter],
                       check=True, capture_output=True)
        adapter, base = gguf.GGUFReader(raw), gguf.GGUFReader(a.gguf)
        shapes = {t.name: [int(n) for n in t.shape] for t in base.tensors}
        for t in adapter.tensors:
            name, part = t.name.rsplit(".lora_", 1)
            fits = shapes[name][0] == int(t.shape[0]) if part == "a" else shapes[name][1] == int(t.shape[1])
            if not fits:
                raise SystemExit(f"{t.name} {t.shape} does not fit {name} {shapes[name]}")
        out = gguf.GGUFWriter(a.out, base.fields["general.architecture"].contents())
        out.add_type("adapter")
        out.add_name("Coach actions for Granite 4.0 350M")
        out.add_license("apache-2.0")
        out.add_string("adapter.type", "lora")
        out.add_float32("adapter.lora.alpha", adapter.fields["adapter.lora.alpha"].contents())
        for t in adapter.tensors:
            out.add_tensor(t.name, t.data, raw_dtype=t.tensor_type)
        out.write_header_to_file()
        out.write_kv_data_to_file()
        out.write_tensors_to_file()
        out.close()
    print(f"{a.out}: {len(adapter.tensors)} tensors, {Path(a.out).stat().st_size / 1e6:.1f} MB")


if __name__ == "__main__":
    main()
