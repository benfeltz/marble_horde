# Replacing art and sound

1. Drop the file in `assets/models`, `assets/textures` or `assets/sounds`.
2. Point an id at it in `assets/manifest.json` and add the id to the `core` group (or `floor.4` to load it just before floor 4).
3. Reload. If the file is missing or broken, the game draws its built-in shape and logs why. To see only built-in shapes, set `window.__noArt` before the page loads, as `test/assets.py` does.

| Id | What | Notes |
| --- | --- | --- |
| `sprite.horde` | every regular, big and elite enemy | 12x6 grid of 256px cells. Rows: imp, skeleton, big imp, big skeleton, slime, big slime. Columns: front, facing right, back, facing left; then the same four views for one step, then for the other (slimes: squashed, stretched) |
| `sprite.armoured` | every enemy with armour but the miners, from floor 4 on | same layout and first six rows as `sprite.horde`, painted in steel, then the turret in silver and gold. Paint armour on the finished picture of the monster, so the poses stay the same; never lay a helmet over one |
| `sprite.skulls` | the skulls of a swarm | one row, same layout: teeth shut, jaw open (it switches between those two), knocked out |
| `sprite.miners` | the crowd of the mines: goblin miners | same layout, four rows: ordinary, big, then both in armour. A file of its own, so only runs with mines fetch it |
| `sprite.ranged` | spitters and turrets | same layout. Toad: sit, gather, leap. Gargoyle: rest, aim, fire. `zoom` in the manifest is printed by the cutter |
| `sprite.deep` | enemies that think for themselves | same layout, six rows. Knight: walk. Minotaur: stand, charge, gather. Spider: stand, crouch, leap. Mole: stand, burst up, dizzy. Snake: two sways. Caller: stand, glide, cast |
| `sprite.locals` | enemies that live in one part of a run only | same layout, six rows. Gong warden: walk. Hookhand: stand, step, hook thrown (empty hand). Wheelback: stand, step, curled up in a ball. Tether goblin: walk. Leech: three breaths. Plugfish: rest, breathe in, pull. The wheelback's ball and the leech roll about `middle` in their `stats` |
| `sprite.decor` | columns and wall torch | 4 cells of 512px: column for floors 1-3, 4-6, 7-9, then the torch, mounted on the left-hand wall (the game mirrors it). If you replace the torch, update `PLATE` and `FIRE` in `src/scenery/torches.js` |
| `boss.charge`, `.hop`, `.roll`, `.blink`, `.throw`, `.flow` | bosses, one file for each | one row laid out as a row of `sprite.horde`, 340px cells. Bull: stand, run, run. Toad: sit, gather, leap. Boulder: stand, step, tucked in. Ghost: float, sway, boo. Skeleton: stand, step, without its skull. Slime: stand, step, wave |
| `boss.charge.back`, `boss.charge.thick` and so on | the same boss in armour: in front only, or all round | 300px cells laid exactly over the plain ones, with the same `zoom`. Only the one you are about to meet is loaded (`src/enemies/boss/pictures.js`) |
| `sprite.traits` | loose things of bosses | 2 cells of 256px: dizzy star, the skull a skeleton throws |
| `back.crystal`, `back.forge`, `back.ruins`, `back.mine`, `back.sewers` | the void below the dungeon's three stones, the mines and the sewers (`src/scenery/backdrop.js`) | must tile; keep it darker and calmer than the floor. `scripts/seamless.py` fixes the edges |
| `sprite.chests` | chests | 4 cells: wood shut, wood open, gold shut, gold open |
| `sprite.sewercolumns` | the sewers' columns | 2048x512, laid out like `sprite.decor`: one for each of its floors, the last place empty |
| `sprite.sewerwalls` | what is on the sewers' walls (`src/scenery/fittings.js`) | three side by side, 256x307 each, reaching from the bottom to the top: barred drain, hatch, two pipes with a valve. No water in them |
| `sprite.outlet` | where the water comes out of the wall (`src/sewers/outlet.js`) | 2:1, an arch with an empty black opening. The game pours the stream's own water out of it; the opening is `OPENING` of its width |
| `sprite.drain` | the stones round a drain, under the water | from straight above like the fire bowl, 320px, transparent round it. Without it: a dark disc |
| `sprite.grate` | the iron over a drain | `sprite.drain` again, the same size, with only the iron left: water shows between the bars. Without it there is no grate |
| `sprite.bricks` | the vaults over the tunnels (`src/sewers/vaults.js`) | 256px, must tile, four bricks across and eight down, pale: the game tints it |
| `sprite.firebowl`, `sprite.flames` | the depths' fire bowls; the flames also burn round the Heart | the bowl from straight above, 320px, transparent round it; four pictures of the flames in a row, 256px each, bottoms on one line. Without them: a dark square, and only the glow |
| `sprite.spires` | the depths' columns | four jagged rocks side by side, 256px each, their feet 3px from the lower edge. Without it: the upper dungeon's columns |
| `sprite.crags` | the rocks in the lava under the depths (`src/depths/sea.js`) | four in two rows, 512 by 384px each, seen from above at an angle, red at the foot. Without it: only lava |
| `sprite.lesson` | the first room's floor carvings | 3x2 grid of 256px cells, gold on transparent. Top: phone, pair of arrows, hand. Bottom: tap rings, swipe arrow, empty. The game draws the dark groove and the glow. Without it there is no lesson |
| `sprite.extras` | what toads spit | 4x1 grid of 256px cells: round, squashed, stretched, drips on the right |
| `prop.hatch` | the shut exit | 384px square, seen from straight above |
| `sprite.dummy` | the straw training dummy | one 256px cell, standing on the bottom edge |
| `sprite.scarecrows` | what you smash downhill | four 256px cells in a row, standing on the bottom edge: three ordinary ones, then the big one |
| `sprite.pickups` | power-ups, XP gems and coins | 4x3 grid of 256px cells. Top: rush, freeze, blast, heart. Middle: the gem, four steps of a turn. Bottom: the coin, the same. The game tints the ice and the gem (`COLD`, `GEM`) so they show on blue and purple stone |
| `sprite.bits` | what flies off when you hit things (`src/bits.js`) | 4x2 grid of 256px cells. Top: bone, skull, horn, armour shard. Bottom: dust, stone chip, hit flash, spark (pointing up). Dust and horns are tinted by the game |
| `sprite.gates` | arena doors | 3 across, 5 down, cells of 512px: one gate per column, with its opening cut out. Rows: the stone, its gems lit, the used stone, the rubble that fills a used opening, and the outline of the part that is thick (no horns or axes). A cell is 5.6 units; the gate stands 18px above its bottom edge. The opening must match `ARCH` |
| `sprite.swirl` | the magic in an arena door | 512px, round, centred: the game turns it |
| `sprite.beamcolumn` | the mines' wooden columns | Same rules as `sprite.vinecolumn` |
| `sprite.bats` | bats round the mines' bridges | 4 cells of 256px, one beat of the wings, the body in the middle of each |
| `sprite.beams` | timber along the mines' tall walls | 1024x512, one post with its braces in the middle, see-through between the timbers. The beam must meet itself at the left and right edges: copies stand side by side |
| `sprite.vinecolumn` | bouncy columns | One 512px cell, the column in the same place and size as in `sprite.decor` |
| `sprite.vinewall` | bouncy walls | 1024x256, one whole piece with natural ends, not a repeating strip |
| `sprite.webwall` | slingshot webs on walls | Same shape and rules as `sprite.vinewall` |
| `sprite.mud`, `sprite.ice` | patches on the floor | 512x512, seen from straight above |
| `sprite.brazier` | room corners | one picture, drawn as seen from above |
| `enemy.grunt` | 3D stand-in, only if you add it to `core` and remove `sprite.horde` | tinted by the game |
| `enemy.toad`, `enemy.turret` | 3D stand-ins for `sprite.ranged` | tinted by the game |
| `prop.brazier` | 3D stand-in for `sprite.brazier` | keeps its own colours |
| `floor.tile` | arena floor, and the stand-in for the ones below | seamless, near-white; multiplied by each floor's colours. Covers 4x4 world units |
| `floor.cracked`, `floor.flagstone`, `floor.mossy` | dungeon floors 1-3, 4-6, 7-9, then round again (`STONES`) | same rules; `"tile": 8` makes one copy cover 8x8 units. Slabs 2 units wide line up with the checker |
| `sfx.*` | one per event; search `src/` for `sfx('name'` | must be in `core`. A missing one falls back to a beep |
| `floor.slabs`, `floor.ironbound`, `floor.crypt` | the sewers (`SEWERS` in `src/world/looks.js`) | as for the mines, below |
| `floor.planks`, `floor.earth`, `floor.obsidian` | the mines and the depths (`MINES` and `DEPTHS` in `src/world/looks.js`; every other floor of the depths has the duel's `floor.flagstone`) | same rules. `scripts/floor-picture.py` makes a generated picture seamless, bright and nearly colourless. Paint nothing that seems to stick up: the player would steer round it |
| `music.menu`, `.dungeon`, `.mines`, `.sewers`, `.depths`, `.boss`, `.duel` | menu, the four parts of a run, boss fights, the duel (`musicFor` in `src/sound/play.js`; a second take is in `takes.js`) | `loop` is the loop length in seconds, printed by `scripts/make-sounds.py` |
| `music.dungeon`, `.mines`, `.sewers`, `.depths`, `.duel` | the parts of a run and the final duel (`musicFor`) | the same. Each has a second track, `music.dungeon2` and so on. For another, add it to `TAKES` in `src/sound/takes.js` |

Other ids need a line of code in `useArt()` first.

Things the marble wears are not listed here: they come in packs, see `PACKS.md`.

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
- **Sound:** `.m4a` only. Phone speakers give almost nothing below 500 Hz, so a sound that is all rumble can't be heard: give it some mid. It plays on every iPhone the app supports; `.ogg` needs iOS 18.4 or later.
- `sounds/*.m4a`: generated with Seed Audio 1.5 (`bytedance-seed/seed-audio-1-5`) through OpenRouter, December 2026, then trimmed, levelled and
  looped with `scripts/make-sounds.py`. `slam` and `chest` are older starter sounds.
- Record where each file came from here. What each service and library asks of us is in `LICENSING.md`; read it before using a new one. Most files are made by `scripts/make-starter-*`.
- `packs/classic/`: every mesh is our own, with no outside licence. The hats, bands, collar, banner pole and the Heart are built by the scripts of the same name in `models/blender/` (`npm run models`); the small moving pieces and what else goes inside the marble by `scripts/make-classic-pack.mjs`.
  The cloth pictures (`.webp`) were made with Gemini Nano Banana 3 (`google/gemini-nano-banana-3`) through OpenRouter.
  Up to build 518564 the hats, bands, collar and pole were generated with Tencent Hunyuan3D 3.6; none of those are left.
- `textures/title.webp`: the opening page picture, set in the page's CSS rather than the manifest. Same source as the next line.
- `textures/horde.webp`, `ranged.webp`, `deep.webp`, `decor.webp`, `bosses/*.webp`, `traits.webp`, `back-*.webp`, `chests.webp`, `pickups.webp`, `bits.webp`, `beam-column.webp`, `beams.webp`, `bats.webp`, `vine-column.webp`, `vine-wall.webp`, `web-wall.webp`, `mud.webp`, `ice.webp`, `brazier.webp`: generated with Gemini Nano Banana 3 through OpenRouter, December 2026, on a
  flat green background, then cut out with `scripts/cut-sprites.py`. Ask for a camera looking down 45 degrees and four even views.
  For movement, send the still picture back as a reference and ask for the same four views in two rows of poses.
  The armoured bosses (`bosses/*-back.webp`, `*-thick.webp`) were painted over the plain ones, all twelve poses in one picture, and each cell fitted back onto its plain one; the paintings, the whole sheets and the scripts (`sheet.py`, `cut-files.py`) are with the other originals, not in the repo.
- `textures/floor-*.webp`: generated with FLUX 3 Image (`black-forest-labs/flux-3-image`) through OpenRouter, December 2026, then
  brightened and neutralised so floor colours stay true.

## iPhone app

The Xcode project is in `ios/`. On a Mac with Xcode: `npm install`, then `npm run ios`, choose your team under Signing, pick your
phone and press Run. After changing the game, `npm run ios` again copies it in.

- Portrait and iPhone only. The screen stays awake while the app is open, because tilting doesn't count as touching.
- The app id is `com.benfeltz.marblehorde`. To change it, edit both `capacitor.config.json` and the Xcode project before the first
  upload to App Store Connect; it can't be changed afterwards.
- The icon is cropped from the title art (`ios/App/App/Assets.xcassets`). The launch screen is plain indigo.
- `npm run ios:debug` builds with Tune, Recenter and the tilt level showing. Tune has the live frame rate. On the web, add `?debug`.
- Publishing a GitHub release tests, builds and uploads the tagged code to TestFlight (`.github/workflows/release.yml`), and writes the build number in the release notes.
  Tags are `v` + the version in the Xcode project: `v1.1-beta.1` for TestFlight, `v1.1` for the App Store, `v1.0-fix.1` for a fix Apple asks for. The job can also be run by hand on any branch or tag. `web-1`, `web-2` are the website's (`just release-web`) and never start it.
- To patch a version that is out or in review: branch from its tag (`v1.0`), bring `release.yml`, `ci.yml` and `scripts/release-version.sh` over from `main`, make only the fix, tag that branch, and copy the fix to `main`.
  After a version is out on the App Store, raise `MARKETING_VERSION` in the Xcode project.

`site/images/`: `hero`, `boss`, `downhill` and `arena` were generated with Gemini Nano Banana 3 through OpenRouter, December 2026, using `textures/title.webp` as the reference. `shot-*` come from `scripts/screenshots.py`.
