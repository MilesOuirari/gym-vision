#!/usr/bin/env python3
"""Trains the calorie estimate (app/src/main/assets/lens/meal.bin) on the weighed meals of Nutrition5k.

  python train_meal.py --data DIR --features DIR            compares settings on held-back training dishes
  python train_meal.py --data DIR --features DIR --out FILE  trains on all of them, tests once, writes the file

DIR as made by meal_features.py. The network only sees what SigLIP2 made of the photo; it has one
hidden layer and predicts weight, energy, protein, carbohydrate and fat at once. The test dishes
are those of the official split and are never used to choose anything.
"""
import argparse, concurrent.futures as cf, csv, multiprocessing, pathlib, struct
import numpy as np
import torch
from torch import nn

NAMES = ('grams', 'kcal', 'protein', 'carbs', 'fat')
COLUMNS = (2, 1, 5, 4, 3)  # of metadata.csv, in the order of NAMES


def inputs(views):
    """The whole scene, then the mean and the largest of its quarters: MealModel.kt does the same."""
    return np.concatenate([views[:, 0], views[:, 1:].mean(1), views[:, 1:].max(1)], 1).astype(np.float32)


def read(a):
    table = {r[0]: r for r in csv.reader(open(a.data / 'metadata.csv'))}
    ids = np.load(a.features / 'feat_ids.npy', allow_pickle=True).item()
    x = {f.stem[5:]: inputs(np.load(f)) for f in a.features.glob('feat_t*.npy')}
    y = {k: np.array([[float(table[i][c]) for c in COLUMNS] for i in ids[k]], np.float32) for k in ('tr', 'te')}
    # A few labels are impossible (a plate of 8 kg, fat with nine times the energy of the dish).
    m = y['tr']
    good = (m[:, 0] > 1) & (m[:, 0] < 1500) & (m[:, 1] < 2500) & (m[:, 1] < 9.5 * m[:, 0])
    return x, y, ids, good


class Net(nn.Module):
    def __init__(self, size, hidden, drop):
        super().__init__()
        self.into, self.out = nn.Linear(size, hidden), nn.Linear(hidden, len(NAMES))
        self.drop_in, self.drop = nn.Dropout(drop / 2), nn.Dropout(drop)

    def forward(self, x):
        return self.out(self.drop(torch.relu(self.into(self.drop_in(x)))))


def fit(xs, y, seed, hidden=256, drop=.3, lr=1.5e-3, decay=.05, epochs=30):
    """xs: the same dishes photographed several ways. Returns the weights for unscaled inputs and outputs."""
    torch.manual_seed(seed)
    mean, dev = xs[0].mean(0), xs[0].std(0) + 1e-6
    scale = y.mean(0)
    x = torch.stack([torch.from_numpy((v - mean) / dev) for v in xs])
    t = torch.from_numpy(y / scale)
    net = Net(x.shape[2], hidden, drop)
    with torch.no_grad():
        net.out.bias.fill_(1.)
    best = torch.optim.AdamW(net.parameters(), lr, weight_decay=decay)
    n, size = len(t), 128
    steps = epochs * (n // size)
    plan = torch.optim.lr_scheduler.OneCycleLR(best, lr, total_steps=steps, pct_start=.1)
    weight = torch.tensor([1., 1.5, .7, .7, .7])
    for _ in range(epochs):
        order, how = torch.randperm(n), torch.randint(len(xs), (n,))
        for k in range(n // size):
            i = order[k * size:(k + 1) * size]
            loss = (nn.functional.smooth_l1_loss(net(x[how[i], i]), t[i], beta=.1, reduction='none') * weight).mean()
            best.zero_grad(); loss.backward(); best.step(); plan.step()
    into = (net.into.weight.detach().numpy() / dev).astype(np.float32)
    bias = (net.into.bias.detach().numpy() - into @ mean).astype(np.float32)
    out = (net.out.weight.detach().numpy() * scale[:, None]).astype(np.float32)
    return into, bias, out, (net.out.bias.detach().numpy() * scale).astype(np.float32)


def estimate(members, x):
    return np.mean([np.maximum(np.maximum(x @ i.T + b, 0) @ o.T + c, 0) for i, b, o, c in members], 0)


def report(title, p, y):
    e = np.abs(p - y)
    print(f'{title:34s}', '  '.join(f'{n} {e[:, k].mean():5.1f} ({e[:, k].mean() / y[:, k].mean():.0%})' for k, n in enumerate(NAMES)))
    return e[:, 1].mean()


JOBS = []


def hold_back(k):
    """Trains without some dishes and estimates those, on pictures as the app takes them."""
    torch.set_num_threads(1)
    ways, t, h, how = JOBS[k]
    return estimate([fit([w[~h] for w in ways], t[~h], 0, **how)], ways[-1][h])


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument('--data', required=True, type=pathlib.Path)
    p.add_argument('--features', required=True, type=pathlib.Path)
    p.add_argument('--out', type=pathlib.Path)
    a = p.parse_args()
    x, y, ids, good = read(a)
    ways = [x[k][good] for k in ('tr0', 'tr1', 'tr2', 'tr3') if k in x]
    t = y['tr'][good]
    print(f'{len(t)} training dishes, {len(ways)} pictures of each; {(~good).sum()} left out for impossible labels')
    if not a.out:
        # Dishes are numbered by time, and neighbours can be the same plate with one thing more on it.
        # So whole stretches are held back, not single dishes.
        order = np.argsort([int(i.split('_')[1]) for i, g in zip(ids['tr'], good) if g])
        fold = np.empty(len(t), int)
        fold[order] = np.arange(len(t)) * 25 // len(t) % 5
        JOBS[:] = [(ways, t, fold == f, how) for how in SETTINGS for f in range(5)]
        with cf.ProcessPoolExecutor(4, multiprocessing.get_context('fork')) as pool:
            done = list(pool.map(hold_back, range(len(JOBS))))
        for k, how in enumerate(SETTINGS):
            seen = np.zeros_like(t)
            for f in range(5):
                seen[fold == f] = done[5 * k + f]
            report(str(how) or 'default', seen, t)
        return
    members = [fit(ways, t, s, **CHOSEN) for s in range(4)]
    truth = y['te']
    report('always the average meal', np.repeat(np.median(t, 0)[None], len(truth), 0), truth)
    for name in ('te0', 'teA'):
        if name not in x:
            continue
        got = estimate(members, x[name])
        report({'te0': 'test dishes', 'teA': 'test dishes, framed carelessly'}[name], got, truth)
        off = np.abs(got[:, 1] - truth[:, 1]) / np.maximum(got[:, 1], 1)
        print('   kcal off by, as a share of the estimate: half within %.0f %%, four in five within %.0f %%' % (100 * np.median(off), 100 * np.quantile(off, .8)))
        for low, high in ((0, 150), (150, 300), (300, 600), (600, 5000)):
            k = (truth[:, 1] >= low) & (truth[:, 1] < high)
            print(f'   {low}-{high} kcal: {k.sum()} dishes, off by {np.abs(got[k, 1] - truth[k, 1]).mean():.0f}, on average {(got[k, 1] - truth[k, 1]).mean():+.0f}')
    with open(a.out, 'wb') as f:
        f.write(struct.pack('<3i', len(members), members[0][0].shape[1], members[0][0].shape[0]))
        for m in members:
            for w in m:
                f.write(w.astype('<f4').tobytes())
    # For MealModelTest.kt: a few dishes as the app sees them, and what comes out.
    raw = np.load(a.features / 'feat_teA.npy')[:4].astype('<f4')
    with open(pathlib.Path(__file__).parents[2] / 'app/src/test/resources/meal_views.bin', 'wb') as f:
        for v in raw:
            f.write(v.tobytes() + estimate(members, inputs(v[None]))[0].astype('<f4').tobytes())
    print('wrote', a.out, a.out.stat().st_size // 1000, 'kB')


SETTINGS = [{}, dict(hidden=512), dict(drop=.5), dict(drop=.15), dict(epochs=60), dict(lr=4e-3), dict(lr=5e-4), dict(decay=1.)]
CHOSEN = dict(drop=.15, decay=1.)

if __name__ == '__main__':
    main()
