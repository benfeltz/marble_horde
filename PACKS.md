# Cosmetic packs

Everything the marble can wear is data. A pack is a folder, `assets/packs/<pack>/`, holding `pack.json` and its meshes, and `"packs"` in
`assets/manifest.json` lists the ones the game uses, in shop order. A new item or pack needs no code. Looks only: nothing in a pack can change how
the marble plays. Packs ship with the game; nothing is downloaded from anywhere else.

`npm run packs` checks them all, and so does `npm run build`, so a broken pack can't ship.

## Swap a mesh for a better one

1. Get one. Best is to build it with a script, below. `scripts/generate-mesh.py` can also make one from a description for about $1.40, but read the seller's terms first; nothing in the game uses it now. Then shrink it; this line gets it small enough for a phone. It leaves about 5,000 of 200,000 triangles; if big smooth curves turn into flat facets, try `--simplify-ratio 0.045 --simplify-error 0.004`:
   `npx gltf-transform optimize big.glb assets/packs/classic/crown.glb --simplify-ratio 0.025 --simplify-error 0.03 --compress meshopt --texture-compress webp --texture-size 512`
2. In `pack.json`, say how big it is and where it sits: `"mesh": { "src": "crown.glb", "height": 0.55, "at": [0, 0, 0] }`. If something sticks out on one side, like a feather, move it back to the middle with `at`. The character sheet steps back for tall hats by itself
   Rings (anything with many overlapping leaves, stitches or gems) crumple when shrunk this way. Lay a clean ring over them and paint the colours onto it instead.
3. Take that mesh out of `scripts/make-classic-pack.mjs`, which built the first ones and would write over yours.
4. Note where it came from, and its licence, in `ASSETS.md`.

## Build a mesh with a script

Our own models are Blender scripts in `models/blender/`: free, ours, and easy to change. The hats, bands, collar and banner pole are all made this way. `kit.py` has the shared parts: turned shapes, tubes, cords, stitches, fur, pompoms, feathers, badges and soft shadows.

1. Write `models/blender/<name>.py`. Colours are painted on the points, so there is no picture to load. Anything random needs a seed. Set `m.paint` to `'class'` for parts in the class colour, `'glow'`, or `'ember'` for something that burns. Only the outside of a part is drawn, so if you can see through one, it is inside out. Keep it bold: in the game a hat is about as big as a thumbnail, and seen from above.
2. `npm run models <name>` writes `assets/packs/classic/<name>.glb` (needs `brew install --cask blender`). Commit both.
3. It is already in the game's units, so in `pack.json` use `"pivot": "keep"`.

The `Models` check on GitHub builds them again and fails if a script and its `.glb` don't match.

## Add a pack

1. Make `assets/packs/winter/pack.json`:

```json
{
  "format": 1,
  "name": "Winter",
  "items": [
    { "id": "winter.beanie", "slot": "hat", "name": "Beanie", "cost": 300, "mesh": { "src": "beanie.glb", "height": 0.5 } },
    { "id": "winter.cape", "slot": "back", "name": "Frost cape", "cost": 600, "kind": "cape", "colour": "class", "trim": "#e8f6ff" }
  ]
}
```

2. Put the meshes beside it and add `"winter"` to `"packs"` in `assets/manifest.json`.
3. `npm run packs`, then look at it with `?debug` (the +1,000 gold button in Tune pays for it).

## Every item

| Field | |
| --- | --- |
| `id` | starts with the pack's name and a dot. It is in people's saves: **never rename or reuse one.** Only `classic` has short ids |
| `slot` | `hat`, `back`, `wrap` or `inside` |
| `name` | up to 14 letters |
| `cost`, `earn` or `free` | exactly one. `cost` is gold; `earn` names something in `FEATS` (`src/wardrobe/packs.js`), such as `arena10`, or `run_mage` for a class hat; `free` means everyone has it from the start |
| `secret` | `true` on something you earn: the shop doesn't show it until it is yours. For what would give the ending away |
| `kind` | what it is made of, below. Left out, it is `mesh` |

**Colours** are `"#rrggbb"`, or `"class"` for the colour of the player's class.

## Kinds

**`mesh`** (hat, back, wrap): one fixed model, in `mesh`. For anything that doesn't bend.

**`cape`** (back): `colour` and `trim`, or `checks` with two colours. A `picture` covers the whole cape and is used instead of them; a `mesh`, such as a collar, sits still while the cloth moves.

**`banner`** (back): `trim`, `pole`, and `colour` if it shouldn't be the class colour. The class emblem is added by the game.
A `picture` goes over the colour, so leave it see-through where the colour should show. A `mesh` replaces the pole.

**`wrap`** (wrap): a `band` round the middle and one to three `tails` that stream behind.
- `band`: a `mesh`, `pieces`, or both. The marble has a radius of 0.6, so a band sits at about 0.62.
- Each tail: `length` (up to 4), `side` (-1, 0 or 1), and `cloth`, `pieces`, or both.
- `cloth`: `width`, `colours`, and `stripe`, the length of each colour (44 is the whole tail). A `picture` is repeated along it `repeat` times and tinted by the colours, so paint it white.
- `pieces`: small meshes repeated along it, all drawn at once. `mesh` and `count`; `colours`, used in turn (paint the mesh white); `size`, or `[first, last]`;
  `lay`: `any` (every which way), `out` (pointing outwards) or `spin` (turning as they go). On a tail `from` and `to` (0 to 1); on a band `radius`, `y`, `rise` and `start`.

**`glass`** (inside): the marble turns to clear glass in the class colour, with a `mesh` inside, a `pulse`, or both. Keep it within 0.5 of the middle.
- `burns`: a colour. The `mesh` stays upright, beats like a heart and lights the glass from inside.
- `pulse`: a white `mesh` that opens and fades in several places, one after another. `at` lists `[x, y, z, colour]`; `speed`.

## Cloth pictures

- A `.webp` beside `pack.json`, up to 150 KB, lit evenly and seen straight on. Capes: 512 x 512, top edge at the shoulders. Banners: 512 x 256, pole on the left. Tails: 512 x 128 or a square, matching at the left and right ends.
- Keep the colours as well: they show if the picture is missing. Bold shapes only; the marble is small on a phone.

## Meshes

- `.glb`, plain or Meshopt. Front is +Z, up is +Y, one unit is a little under one marble across (1.2).
- As text (`"cap.glb"`) it is used as it is, with the middle of the band of a hat at 0,0,0. As an object it can also have:
  `height` (scale it to this, and stand it on 0), `scale`, `yaw` (degrees), `at` (`[x, y, z]`) and `tilt` (`[x, y, z]` degrees).
- A hat's 0,0,0 is 0.4 above the marble's centre. Anything else is measured from the centre.
- A material named `class` takes the class colour. Paint it white.
- `pieces` and `pulse` meshes need one texture at most.
- One item can draw 12,000 triangles, counting every piece. A file can be 600 KB. Aim for 2,000 and 100 KB.
- A mesh that is missing or broken becomes a plain cap, or is left off. Meshes load when someone wears them or opens the shop, so a big pack doesn't slow the start.
