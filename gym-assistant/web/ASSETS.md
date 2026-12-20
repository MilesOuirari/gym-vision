# Third-party assets in the web bundle

Everything the interface shows is bundled; nothing is fetched at run time.

## The 3D body: MakeHuman base mesh (CC0 1.0)

| | |
|---|---|
| What | The human body mesh, its morph targets, skeleton and skin weights |
| From | MakeHuman, https://github.com/makehumancommunity/makehuman, commit `a8bc2d54ff0ac92e78ff71431b1023eda42bf482` |
| Licence | CC0 1.0 Universal (public domain dedication). No attribution is required; this note is kept for provenance. |
| Licence text | `scripts/makehuman/LICENSE.md` (section C covers the assets) and `scripts/makehuman/LICENSE.ASSETS.md` (the CC0 text), copied unchanged from that commit. Each data file also states CC0 in its own header. |

MakeHuman's program code is AGPL; **none of it is used or shipped**. Only data files under
`makehuman/data/` were taken, which the project releases as CC0:

- `3dobjs/base.obj` — the base mesh (body and eyes kept; helper and clothing-fit geometry dropped)
- `rigs/default.mhskel`, `rigs/default_weights.mhw` — skeleton and skin weights
- `targets/…/*.target` — the morph targets listed in `scripts/bake-body.mjs` (`RECIPE`)

These sources live in `scripts/makehuman/` and are **not** part of the app bundle.

### How it becomes the figure

`node scripts/bake-body.mjs` (about 12 s, no network) applies the recipe of targets, scales
the body to 1.75 m, folds the 163 MakeHuman bones down to 67, paints a soft mask per muscle
group and the shorts, bakes ambient occlusion per vertex, and writes:

- `src/three/body/bodyData.ts` — the packed mesh (about 400 KB binary, base64 in the bundle)
- `src/three/body/proportions.ts` — joint positions and foot sizes the rig is built on

Both are generated and committed: the app build does not run the bake. Re-run it after
changing the recipe, the muscle masks or the bone list, then run `npm test`.

## Not used

No Mixamo, SMPL, Ready Player Me or other restricted body models; no remote models,
textures, HDRIs or fonts. The dev gallery uses system fonts only.
