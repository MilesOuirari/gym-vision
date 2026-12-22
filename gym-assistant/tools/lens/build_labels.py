#!/usr/bin/env python3
"""Builds the tables that turn a picture's SigLIP2 embedding into names of machines and foods.

  python build_labels.py --text DIR --image MODEL.tflite

--text   a copy of google/siglip2-base-patch16-224 (Apache 2.0), for its text half
--image  siglip2_base_224_fp16.tflite, the image half the app ships

Writes app/src/main/assets/lens/{machines,foods}.{bin,txt}. A table row is 768 weights and a bias
(little-endian float32); the score of a name is weights . embedding + bias. The txt has the id of
each row. Ids that start with "-" are things that are not in the list, so that a wall is not
called a machine.

Needs numpy, torch, transformers, pillow and ai-edge-litert.
"""
import argparse, json, pathlib, re
import numpy as np

ROOT = pathlib.Path(__file__).resolve().parents[2]
WEB = ROOT / 'web'
OUT = ROOT / 'app/src/main/assets/lens'

# Machines few gyms have. They look like common ones, so they need a clearer picture to win.
RARE = set('''standing_t_bar_row deadlift_machine plate_loaded_lying_chest_press plate_loaded_lever_gym
behind_the_neck_press_machine jammer_press_machine viking_press_machine sled_treadmill adaptive_motion_trainer
lateral_trainer ladder_climber rope_trainer donkey_calf_raise plate_loaded_ab_crunch plate_loaded_grip_machine
plate_loaded_chest_back_combo multi_press_machine biceps_triceps_combo_machine forearm_machine
plate_loaded_lateral_raise_machine standing_lateral_raise_machine standing_multi_flight_machine
plate_loaded_chest_fly_machine kneeling_leg_curl leg_press_vertical tibialis_machine nordic_curl_machine
rack_lever_arms multi_gym push_up_handles shrug_machine lat_pulldown_low_row_combo ab_back_combo
plate_loaded_seated_dip_machine plate_loaded_preacher_curl_machine multi_axis_smith_machine
roman_chair_horizontal ankle_wrist_weights standing_hip_abductor'''.split())
RARE_DISCOUNT = 0.02
# How much the app's own picture of a machine counts next to its names.
PICTURE_WEIGHT = 0.1

NOT_A_MACHINE = ['an empty floor', 'a blank wall', 'a ceiling with lamps', 'a face', 'a hand', 'a mobile phone', 'a computer keyboard',
                 'a water bottle', 'a plate of food', 'a chair', 'a sofa', 'a bed', 'a car', 'a street', 'a dog', 'a tree', 'a door',
                 'a locker room', 'a mirror', 'a television', 'a blurry dark picture', 'a page of text']
NOT_FOOD = ['an empty plate', 'an empty table', 'a face', 'a hand', 'a mobile phone', 'a computer keyboard', 'a floor', 'a blank wall',
            'gym equipment', 'a street', 'a dog', 'a car', 'a page of text', 'a blurry dark picture', 'a piece of furniture']


def clean(s):
    return re.sub(r'\s*\(.*?\)', '', s).strip()


class Text:
    def __init__(self, folder):
        import torch
        from transformers import AutoModel, AutoTokenizer
        self.torch, self.model, self.tok = torch, AutoModel.from_pretrained(folder).eval(), AutoTokenizer.from_pretrained(folder)

    def __call__(self, groups):
        """One unit vector per group of phrases: the mean of the phrases."""
        flat = [t.lower() for g in groups for t in g]
        out = []
        with self.torch.no_grad():
            for i in range(0, len(flat), 64):
                q = self.tok(flat[i:i + 64], padding='max_length', max_length=64, truncation=True, return_tensors='pt')
                r = self.model.get_text_features(input_ids=q['input_ids'])
                r = r if self.torch.is_tensor(r) else r.pooler_output
                out.append(self.torch.nn.functional.normalize(r, dim=-1).numpy())
        v, k, rows = np.concatenate(out), 0, []
        for g in groups:
            m = v[k:k + len(g)].mean(0)
            rows.append(m / np.linalg.norm(m))
            k += len(g)
        return np.stack(rows)


def pictures(model, ids):
    from PIL import Image
    from ai_edge_litert.interpreter import Interpreter
    it = Interpreter(str(model), num_threads=2)
    it.allocate_tensors()
    a, b = it.get_input_details()[0]['index'], it.get_output_details()[0]['index']
    out = []
    for i in ids:
        im = Image.open(WEB / f'public/machines/{i}.webp').convert('RGBA')
        im = Image.alpha_composite(Image.new('RGBA', im.size, (120, 120, 120, 255)), im).convert('RGB')
        s = max(im.size)
        q = Image.new('RGB', (s, s), (120, 120, 120))
        q.paste(im, ((s - im.width) // 2, (s - im.height) // 2))
        it.set_tensor(a, (np.asarray(q.resize((224, 224), Image.BICUBIC), np.float32) / 127.5 - 1).transpose(2, 0, 1)[None])
        it.invoke()
        out.append(it.get_tensor(b)[0].copy())
    return np.stack(out)


def write(name, ids, weights, bias):
    OUT.mkdir(parents=True, exist_ok=True)
    np.concatenate([weights, bias[:, None]], 1).astype('<f4').tofile(OUT / f'{name}.bin')
    (OUT / f'{name}.txt').write_text(''.join(i + '\n' for i in ids))
    print(name, len(ids), 'rows')


def others(text, phrases):
    v = text([[f'This is a photo of {p}.', p] for p in phrases])
    return v, ['-' + p.split(' ', 1)[1].replace(' ', '_') for p in phrases], np.zeros(len(phrases))


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument('--text', required=True)
    p.add_argument('--image', required=True)
    a = p.parse_args()
    text = Text(a.text)

    machines = json.loads((WEB / 'src/data/equipment.json').read_text())
    ids = [e['id'] for e in machines]
    assert RARE <= set(ids), RARE - set(ids)
    named = []
    for e in machines:
        n = clean(e['name']['en'])
        named.append(([f'This is a photo of {n}.', f'a photo of a {n} in a gym', f'a person using a {n}', n],
                      [f'This is a photo of {clean(x)}.' for x in e['aliases'][:4]]))
    v = text([g for g, _ in named])
    has = [i for i, (_, al) in enumerate(named) if al]
    w = v.copy()
    w[has] += text([named[i][1] for i in has])
    w /= np.linalg.norm(w, axis=1, keepdims=True)
    # What all pictures of the app have in common says nothing about the machine, so it is taken off.
    g = pictures(a.image, ids)
    g -= g.mean(0)
    g /= np.linalg.norm(g, axis=1, keepdims=True)
    nv, ni, nb = others(text, NOT_A_MACHINE)
    bias = np.array([-RARE_DISCOUNT if i in RARE else 0. for i in ids])
    write('machines', ids + ni, np.concatenate([w + PICTURE_WEIGHT * g, nv]), np.concatenate([bias, nb]))

    foods = json.loads((WEB / 'src/data/foods.json').read_text())
    v = text([[f'This is a photo of {n}.', f'a photo of {n} on a plate', n, clean(f['name']['en']).split(',')[0]]
              for f in foods for n in [clean(f['name']['en']).replace(',', '')]])
    nv, ni, nb = others(text, NOT_FOOD)
    write('foods', [f['id'] for f in foods] + ni, np.concatenate([v, nv]), np.concatenate([np.zeros(len(foods)), nb]))


if __name__ == '__main__':
    main()
