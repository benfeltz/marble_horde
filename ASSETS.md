# Replacing art and sound

1. Drop the file in `assets/models`, `assets/textures` or `assets/sounds`.
2. Point an id at it in `assets/manifest.json` and add the id to the `core` group (or `floor.4` to load it just before floor 4).
3. Reload. If the file is missing or broken, the game draws its built-in shape and logs why. `?art=off` shows only built-in shapes.

| Id | What | Notes |
| --- | --- | --- |
| `sprite.horde` | every regular, big and elite enemy | 4x4 grid of 256px cells. Rows: imp, skeleton, big imp, big skeleton. Columns: front, facing right, back, facing left |
| `sprite.chests` | chests | 4 cells: wood shut, wood open, gold shut, gold open |
| `sprite.brazier` | room corners | one picture, drawn as seen from above |
| `enemy.grunt` | 3D stand-in, only if you add it to `core` and remove `sprite.horde` | tinted by the game |
| `enemy.spit`, `enemy.turret` | ranged enemies | tinted by the game |
| `prop.brazier` | 3D stand-in for `sprite.brazier` | keeps its own colours |
| `floor.tile` | arena floor, and the stand-in for the ones below | seamless, near-white; multiplied by each floor's colours. Covers 4x4 world units |
| `floor.cracked`, `floor.flagstone`, `floor.mossy` | dungeon floors 1-3, 4-6, 7-9, then round again (`STONE`) | same rules; `"tile": 8` makes one copy cover 8x8 units. Slabs 2 units wide line up with the checker |
| `sfx.slam`, `sfx.chest` | boss slams, opening a chest | |

Other ids need a line of code in `useArt()` first.

## Rules that matter

- **Horde enemies:** one mesh or a few, **one texture at most**, no skeleton needed, under about 1,000 triangles. Hundreds are
  drawn at once as a single draw call, so their skeletal animation is ignored; the game hops and squashes them itself.
  Paint them pale: the game multiplies in red, purple, teal and so on.
- **Bosses, chests and props** can have skeletons, clips and several materials (`assets.model(id)`).
- **Facing:** forward is +Z. Fix a model that faces elsewhere with `"yaw": 90`.
- **Size:** `"height"` scales the model to that many units and stands it on the floor. If horns or a raised sword throw that
  off, use `"scale"` instead. `"pivot": "keep"` leaves the author's origin alone.
- **Models:** `.glb`, plain or with Meshopt or Draco. Prefer Meshopt: `npx gltf-transform meshopt in.glb out.glb`.
- **Textures:** `.webp` or `.png` now. `.ktx2` works too and saves GPU memory once there are many large textures.
- **Sound:** `.m4a` only. It plays on every iPhone the app supports; `.ogg` needs iOS 18.4 or later.
- Record where each file came from and its licence here. Most files are made by `scripts/make-starter-*`.
- `textures/title.webp`: the opening page picture, set in the page's CSS rather than the manifest. Same source as the next line.
- `textures/horde.webp`, `chests.webp`, `brazier.webp`: generated with Gemini Nano Banana 3 through OpenRouter, December 2026, on a
  flat green background, then cut out with `scripts/cut-sprites.py`. Ask for a camera looking down 45 degrees and four even views.
- `textures/floor-*.webp`: generated with FLUX 3 Image (`black-forest-labs/flux-3-image`) through OpenRouter, December 2026, then
  brightened and neutralised so floor colours stay true.

## iPhone app

On a Mac with Xcode: `npm install`, `npx cap add ios` (once), then `npm run ios`. In Xcode choose your team and limit the app to
portrait. Change `appId` in `capacitor.config.json` before the first upload; it can't be changed afterwards.
