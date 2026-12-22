#!/usr/bin/env python3
"""Turns the photos of Nutrition5k into the numbers train_meal.py learns from.

  python meal_features.py --data DIR --model DIR --out DIR

--data needs, from the public bucket gs://nutrition5k_dataset/nutrition5k_dataset (Google, CC BY 4.0):
  metadata.csv         dish_id,total_calories,total_mass_g,fat_g,carb_g,protein_g,... (both cafes)
  depth_train_ids.txt  depth_test_ids.txt    the official split of the overhead photos
  train/ID.jpg         test/ID.png           imagery/realsense_overhead/ID/rgb.png

--model is a copy of google/siglip2-base-patch16-224 (config.json, model.safetensors; Apache 2.0).
The app runs the same network as siglip2_base_224_fp16.tflite; on the test photos both give the
same numbers (cosine 0.9998), and PyTorch is six times faster on a processor with AMX.

The rig films the plate from a fixed height: 480 pixels are about 29.5 cm of table. Every photo is
seen as that square and its four overlapping quarters, exactly as LensGeometry.kt does it. The
training photos also go in three times more. Once turned, mirrored, shifted and resized a little,
because nobody holds a phone like a rig. Twice as the app sees a plate: in the middle (in the rig
it lies 13 % to the right), everything beyond it grey, so that rails and tables tell nothing, and
lighter or darker, tinted, sharper or softer, because no phone sees like the rig's camera. One set
of test photos is treated like the app's pictures too; it is the one that counts. About an hour on four such processor cores.
"""
import argparse, concurrent.futures as cf, pathlib, random, time
import numpy as np
import torch
from PIL import Image, ImageDraw, ImageEnhance, ImageFilter
from safetensors import safe_open
from transformers import AutoConfig, SiglipVisionModel

GREY = (150, 148, 145)


def relight(im, light, contrast, colour, warmth, blur, sharpen):
    im = ImageEnhance.Color(ImageEnhance.Contrast(ImageEnhance.Brightness(im).enhance(light)).enhance(contrast)).enhance(colour)
    r, g, b = im.split()
    im = Image.merge('RGB', (r.point(lambda v: v * warmth), g, b.point(lambda v: v / warmth)))
    if blur:
        im = im.filter(ImageFilter.GaussianBlur(blur))
    return im.filter(ImageFilter.UnsharpMask(1.5, sharpen, 0)) if sharpen else im


def views(im, scale=1., dx=0., dy=0., rot=0., flip=False, look=None, plate=None):
    if rot:
        im = im.rotate(rot, Image.BICUBIC, fillcolor=GREY, center=(320 + 480 * dx, 240 + 480 * dy) if plate else (320, 240))
    s = 480 * scale
    cx, cy = 320 + dx * 480, 240 + dy * 480
    sq = im.transform((448, 448), Image.AFFINE, (s / 448, 0, cx - s / 2, 0, s / 448, cy - s / 2), Image.BICUBIC, fillcolor=GREY)
    if flip:
        sq = sq.transpose(Image.FLIP_LEFT_RIGHT)
    if look:
        sq = relight(sq, **look)
    if plate:  # its width as a share of the square
        mask = Image.new('L', (1792, 1792))
        ImageDraw.Draw(mask).ellipse([896 * (1 - plate), 896 * (1 - plate), 896 * (1 + plate), 896 * (1 + plate)], fill=255)
        sq = Image.composite(sq, Image.new('RGB', sq.size, GREY), mask.resize(sq.size, Image.BOX))
    boxes = [(0, 0, 448, 448)] + [(x, y, x + 269, y + 269) for y in (0, 179) for x in (0, 179)]
    return [np.asarray(sq.resize((224, 224), Image.BICUBIC, box=b), np.float32).transpose(2, 0, 1)[None] / 127.5 - 1 for b in boxes]


def load(folder):
    model = SiglipVisionModel(AutoConfig.from_pretrained(folder).vision_config)
    weights = safe_open(folder / 'model.safetensors', 'pt')
    state = {k: weights.get_tensor(k) for k in weights.keys() if k.startswith('vision_model.')}
    if 'vision_model.post_layernorm.weight' not in model.state_dict():
        state = {k.removeprefix('vision_model.'): v for k, v in state.items()}
    model.load_state_dict(state)
    return model.eval()


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    for a in ('--data', '--model', '--out'):
        p.add_argument(a, required=True, type=pathlib.Path)
    a = p.parse_args()
    model = load(a.model)

    def embed(batch):
        with torch.inference_mode(), torch.autocast('cpu', torch.bfloat16):
            out = model(pixel_values=torch.from_numpy(np.concatenate(batch))).pooler_output.float()
        return torch.nn.functional.normalize(out, dim=-1).numpy().reshape(len(batch), 5, -1)

    def prepare(job):
        path, how = job
        return np.concatenate(views(Image.open(path).convert('RGB'), **how))

    test = [i for i in (a.data / 'depth_test_ids.txt').read_text().split() if (a.data / 'test' / f'{i}.png').exists()]
    train = sorted(f.stem for f in (a.data / 'train').glob('*.jpg'))
    rng = random.Random(0)

    def shaken():
        return dict(scale=rng.uniform(.88, 1.14), dx=rng.uniform(-.05, .05), dy=rng.uniform(-.05, .05),
                    rot=rng.choice([0, 90, 180, 270]) + rng.uniform(-15, 15), flip=rng.random() < .5)

    def anywhere():
        soft, sharp = rng.random() < .5, rng.random() < .3
        look = dict(light=rng.uniform(.75, 1.3), contrast=rng.uniform(.85, 1.2), colour=rng.uniform(.8, 1.25), warmth=rng.uniform(.92, 1.08),
                    blur=rng.uniform(.3, 1.3) if soft else 0, sharpen=0 if soft or not sharp else rng.randint(40, 120))
        return dict(shaken(), look=look, dx=rng.uniform(.08, .19), dy=rng.uniform(-.05, .05), plate=rng.uniform(.85, 1))

    jobs = [('te0', test, 'test/%s.png', dict), ('tr0', train, 'train/%s.jpg', dict), ('tr1', train, 'train/%s.jpg', shaken),
            ('teA', test, 'test/%s.png', anywhere), ('tr2', train, 'train/%s.jpg', anywhere), ('tr3', train, 'train/%s.jpg', anywhere)]
    a.out.mkdir(parents=True, exist_ok=True)
    np.save(a.out / 'feat_ids.npy', {'te': test, 'tr': train}, allow_pickle=True)
    with cf.ThreadPoolExecutor(2) as pool:
        for name, ids, pattern, how in jobs:
            todo = [(a.data / (pattern % i), how()) for i in ids]
            if (a.out / f'feat_{name}.npy').exists():
                continue
            start = time.time()
            done = [embed(list(pool.map(prepare, todo[k:k + 12]))) for k in range(0, len(todo), 12)]
            np.save(a.out / f'feat_{name}.npy', np.concatenate(done))
            print(name, len(ids), 'dishes', round(time.time() - start), 's', flush=True)


if __name__ == '__main__':
    main()
