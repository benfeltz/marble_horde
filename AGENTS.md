# Marble Horde: notes for coding agents

A marble RPG roguelike: you tilt a phone to roll a marble through a dungeon, and speed is your weapon. three.js, plain ES modules, **no build step**. The same files run on the website and, through Capacitor, in the iPhone app.

Read what you need before you change it:

| File | Read it before you |
|---|---|
| `HOW-IT-WORKS.md` | change a system: how each part works, why, and which suite tests it. Find its paragraph, don't read it all |
| `DESIGN.md` | add or change terrain, enemies, skills or rooms, or anything the player sees, hears or reads. Don't narrate the game with text |
| `ASSETS.md`, `PACKS.md` | add pictures, sounds or models; add things to wear |
| `LICENSING.md` | add anything made by others or by AI |

## Commands

`just` lists them all.

| | |
|---|---|
| `just setup` | once per checkout |
| `just lint` | seconds: eslint, ruff, prettier, types, links between files, unit tests. Run it before every commit |
| `just unit` | the unit tests alone, under a second |
| `just test boss arena` | the browser suites you name; all of them without a name |
| `just check` | everything a pull request must pass |
| `just fix` | what the linters can fix themselves |
| `just record` | record the runs again, after changing the game **on purpose** |
| `just phone` | serves the working copy over https, so tilt works on a phone |

The game must be served over http; it can't be opened as a file.

## Code layout

`index.html` is the page, its styles and its menus. `src/main.js` only connects the parts and runs the frames. Everything else lives in the folder of the thing it is about, and **the opening comment of each file says what it is for**: `head -2 src/enemies/*.js` is the quickest map.

```
src/
  main.js        starts the game
  game/          where things meet: one step, one frame, starting and ending a run, floors, hits, rewards
  run/           the run you are playing: hearts, combo, level, timers. Rules only
  marble/        how the marble rolls and bounces, its boost, and how it looks
  world/         builds levels, keeps the one you are on (level.js), terrain rules, walls
  scenery/       what a level looks like, one file per thing you see
  enemies/       the horde: list, steps, damage, placing
    kinds/       one file per kind of enemy
    boss/        how bosses fight, their traits, their looks
    attacks/     what enemies throw and mark on the floor
    art/         draws every enemy but bosses
  classes/       the four classes and their abilities
  skills/        the skills you pick, and what they do
  pickups/       gems, coins, power-ups, chests, relics
  den/           the arena behind a gate
  downhill/      the race after a boss, and the daily
  bowls/         the depths' fire bowls
  sewers/        running water and the vaults over the tunnels there
  depths/        platforms over lava, and their rims that break
  duel/          one rival marble on a platform over lava
  lesson/        a new player's first room
  input/         tilt, finger and keys, all turned into one push
  screen/        what lies over the game: board, bars, map, messages, camera
  menus/         opening page, cards, skill tree, pause, settings
  wardrobe/      what the marble wears, and the shop
  win/           the end of a won run: white, then your marble, its name and title
  sound/         music and effects
  save.js        what lasts between runs; the only file that writes it
  tuning.js      the numbers worth playing with
  assets.js      loads art by id
  native.js      haptics and storage in the iPhone app
  test-hook.js   window.proto, for the browser tests only
types/           shapes shared by several files, for the type checker
test/            browser suites (one .py each) and recorded runs (fixtures/); unit/ needs no browser
assets/          pictures, sounds, models and packs, listed in manifest.json
models/blender/  scripts that make the 3D models
vendor/          libraries and fonts, refreshed with `npm run vendor`
scripts/         lint checks, builds and art tools
site/            the public website
blog/            the posts of marblehorde.app/blog, one folder each
ios/             the iPhone app around the game
```

**Where does new code go?**

- In the folder of the thing it is about. A new thing gets a new folder, not a corner of `game/`.
- What it means for the rest of the game (a heart lost, a card shown, a sound) goes in `src/game/`.
- Rules, drawing and sound are separate files: `boost.js` is the rule, `halo.js` draws it, `feel.js` is what you hear.
- Something to try first goes in the test room (`src/world/test-room.js`, shown with `?debug`).

## Conventions

### Structure

- **One job per file**, about 400 lines at most, with a first line that says what it is for. Functions stay under 60 lines, complexity 15, depth 4 and 5 parameters; lint checks these. Too big means it has more than one job: split it, don't squeeze it.
- **State stays private to the file that owns it.** Everyone else goes through its functions, named for what happens (`level.openExit()`, `level.enemyLeft(id)`), as in `src/world/level.js`. Never export a variable that changes, and never copy one that changes into an object (the marble's radius grows during a run): pass a function or a getter. What a function hands out is frozen, so writing to it is an error; for things that change every frame, `readOnly` in `src/util.js` gives a live view instead. Every such function gets a unit test.
- **Keep rules apart from drawing**, so they run without a browser and get a test in `test/unit/` (`just unit`, under a second).
- **Types are checked, nothing is built.** `just types` checks all of `src/`, so using a level field that was renamed or removed fails lint. Shapes shared by several files are in `types/`. Complaints from before the checker are in `types-known.json`; after fixing some run `just types --prune`, and never add to it to get past a failure.
- **Each owner has one reset**, called where the level changes (`settle` in `src/game/stage.js`, `sweep` in `place.js`), never from drawing code.
- **No circular imports**; `just lint` checks. What two files need goes in a third. Enemies, skills and abilities reach the rest of the game through the `game` object they are given (`src/game/game.js`), never by importing from `src/game/`.
- Say what a value is when its name can't: units, ranges, and types in `/** */` comments. Comments give reasons, not a retelling.
- **Moving code must not change the game:** the recorded runs stay identical, so keep random draws in the same order. three.js draws some for every new mesh, material, geometry, texture and `Object3D`, so never make those while drawing a frame. Fix bugs in a separate pull request.
- Prettier formats the files listed under `tidy` in `package.json`; `just fix` applies it. Add new files there.
- Long files are divided by `/* ---------- Name ---------- */`.

### Names and words

- A name says what a thing is or what happens, in plain words: `loseHeart()`, `openExit()`, `isResting()`. Questions start with `is`, `has` or `can`. No abbreviations beyond the usual ones (`x`, `dt`, `hp`).
- Files are named after the thing, not after when it was added or how deep it appears.
- Text players read is short and simple, and says what to do. Text that changes gets a fixed height, so nothing jumps.

### The game

- **Speed is the reward, slowing down is the price of a mistake.** Anything that slows the player must be visible, beatable by skill, over in about a second, and usable against enemies.
- Every attack is marked on the ground before it lands. Red means danger, orange is your own heat.
- Monsters, terrain and props are 2D sprites whenever possible; the marble and its cosmetics get high quality 3D models. Every picture has a built-in fallback.
- **Nothing may load from a CDN**, and nothing about the player is sent anywhere.
- Never rename an id or a field that ends up in a save.

### Tests and pull requests

- **`main` is locked.** One change per pull request, merged when `all tests` has passed. Merging publishes the website's pages and the experimental game at `/next` at once, but not the game people play: `/play` is the newest `web-N` tag, and `just release-web` makes the next one. Only release when Ben asks.
- **Recorded runs:** `test/replay.py` plays seeded runs that must come out exactly as recorded, which proves that a clean-up changed nothing. Changed the game on purpose? Run `just record` and say so in the pull request. Never record to get past a failure you can't explain.
- A bug fix comes with a test that fails without it. A new suite goes in the list in `ci.yml`.
- `eslint-suppressions.json` and `types-known.json` hold complaints from before the checks. They only shrink: `npx eslint . --prune-suppressions`, `just types --prune`.
- `CLAUDE.md` and `AGENTS.md` are the same text; change both. When you change how a system works, change its paragraph in `HOW-IT-WORKS.md`.

## Constraints

- iOS needs `DeviceOrientationEvent.requestPermission()` called straight from a tap.
- Capacitor grants motion access itself. The page draws under the notch, so anything at a screen edge needs `env(safe-area-inset-*)`.
  Sides too (`--l`, `--r`): the iPhone Duo's camera is in the right-hand strip, 84 points wide.
