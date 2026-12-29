# Handoff notes for coding agents

`src/main.js` starts the game and runs the frames; what happens in it is in `src/game/`, and each thing in it has a folder of its own (`src/world/`, `src/enemies/`, ...); `index.html` is the page, its styles and menus. `src/assets.js` loads art, `src/native.js` covers haptics and saves in the iPhone app.
No build step: plain ES modules with an import map. **Nothing may load from a CDN**; libraries, decoders and fonts live in
`vendor/`, refreshed with `npm install && npm run vendor`. It must be served over http, not opened as a file.
`npm run phone` serves the working copy over https so tilt works on a phone without merging (`scripts/phone.py`).
`just` lists the commands: `just setup` once, `just check` runs what a pull request must pass, `just lint` takes seconds. Lint problems from before the linter are listed in `eslint-suppressions.json`;
new ones fail. After fixing old ones run `npx eslint . --prune-suppressions`, and never add to that file to get past a failure.
**Recorded runs:** `test/replay.py` plays seeded runs that must come out exactly as recorded, so work that shouldn't change the game can prove it. If you change the game on purpose, run `just record` and say so in the pull request;
never record to get past a failure you can't explain. They reach nearly every rule but not every timing. `test/save.py` loads a save written by 1.0.
Sections are marked with `/* ---------- Name ---------- */`.

**Read `DESIGN.md` before adding or changing terrain, enemies, skills or rooms.** In short: speed is the reward, slowing down is the price of a mistake.
Anything that slows the player must be visible, beatable by skill, over in about a second, and usable against enemies.
Monsters, terrain and props are 2D sprites whenever possible; the marble and its cosmetics get high quality 3D models.

## Code rules

`src/main.js` only connects the parts and runs the frames. New rules go in the folder of the thing they are about; `src/game/` is where things meet.

- **One job per file**, about 400 lines at most, with a first line that says what it is for. Functions stay under 60 lines, complexity 15, depth 4 and 5 parameters; lint checks these. Too big means it has more than one job: split it, don't squeeze it.
- **State stays private to the file that owns it.** Everyone else goes through its functions, named for what happens (`level.openExit()`, `level.enemyLeft(id)`), as in `src/world/level.js`. Never export a variable that changes, and never copy one that changes into an object (the marble's radius grows during a run): pass a function or a getter. What a function hands out is frozen, so writing to it is an error; for things that change every frame, `readOnly` in `src/util.js` gives a live view instead. Every such function gets a unit test.
- **Keep rules apart from drawing**, so they run without a browser and get a test in `test/unit/` (`just unit`, under a second).
- **Types are checked, nothing is built.** `just types` checks all of `src/`, so using a level field that was renamed or removed fails lint. Shapes shared by several files are in `types/`. Complaints from before the checker are in `types-known.json`; after fixing some run `just types --prune`, and never add to it to get past a failure.
- **Each owner has one reset**, called where the level changes (`settle` in `src/game/stage.js`, `sweep` in `place.js`), never from drawing code.
- **No circular imports**; `just lint` checks. What two files need goes in a third. Enemies, skills and abilities reach the rest of the game through the `game` object they are given (`src/game/game.js`), never by importing from `src/game/`.
- Say what a value is when its name can't: units, ranges, and types in `/** */` comments. Comments give reasons, not a retelling.
- **Moving code must not change the game:** the recorded runs stay identical, so keep random draws in the same order. three.js draws some for every new mesh, material, geometry, texture and `Object3D`, so never make those while drawing a frame. Fix bugs in a separate pull request.
- Prettier formats the files listed under `tidy` in `package.json`; `just fix` applies it. Add new files there.

## How it works

- **The game:** in `src/game/`. `step.js` is one step and `draw.js` one frame, both in an order that matters. `game.js` is what enemies, skills and abilities may ask and do; `connectGame` adds what happens to you, so nothing imports in a circle.
  `starting.js` and `ending.js` are a run's two ends, `floors.js`, `den.js`, `arena-mode.js` and `downhill.js` the places you play, `smashing.js` hitting and being hurt, `bosses.js`, `hazards.js`, `collecting.js`, `upgrades.js` (skill and relic cards), `rolling.js` (pits, tap, flick).
  `stage.js` makes everything you see, once; `place.js` puts the marble down and clears a level, `report.js` tells the board and menus, `gold.js` and `offer.js` (cards) are small helpers, `menus.js` is what the buttons do, `loading.js` the pictures, `title.js` the crowd behind the title. `src/marble/marble.js` keeps the marble, `src/flags.js` what the address asks for.
- **World:** `src/world/` builds levels (`dungeon.js`, `terrain.js`, `arena.js`, `slope.js`, `test-room.js`, on the grid in `plan.js`; `looks.js` has the colours and stones, `physics.js` gravity); `level.js` keeps the one you are on, and is the only way to ask about it or change it. `enterLevel(w)` (`stage.js`) swaps the level and builds its scenery. Tests reach the raw data through `level.forTests`; the game may not. A world is a floor mask `F` (cells), corner heights `H`, room ids `RID`, `PITS`,
  a palette and, for dungeons, `D` (rooms, halls, exit). Mesh and physics share the same data. Off the mask is void: the
  marble bounces at the edge, and `ground()` is only meaningful where `isFloor()`; use `groundY()` for drawing.
- **Scenery:** what a level looks like is in `src/scenery/`, one file per thing you see: `floor.js`, `walls.js`, `torches.js`, `columns.js`, `braziers.js`, `gate.js`, `hatch.js` (the way down), `terrain-art.js` (vines, webs, mud, ice), `shadows.js`, `backdrop.js`, and `stone.js`, what floor and walls are made of. Helpers: `gate-parts.js`, `triangles.js`, `gradients.js`. `scenery.js` puts them together: `build` for a new level, `dress` when pictures arrive, `draw` every frame.
- **Walls:** stone round every edge, outside the floor: `TALL` on the far sides, `LOW` wherever it could hide the marble. Where they stand and what can hang on them (`tallPieces`, `gateSpots`) is in `src/world/walls.js`, how they look in `src/scenery/walls.js`.
  Looks only; the bounce is in `src/marble/bumps.js`.
- **Light:** the scene is dim and cool. Torches hang on the tall walls (by the plate, mirrored for the other wall; drawn right after the walls, so they stay behind whatever is in the room) and `stone.js` stores their
  light in the floor and wall vertices once per floor (`glow`), so it is free while playing. A small real lamp follows the marble.
- **Columns:** `PILLARS`, 0-2 per room (2-3 in the arena), none in the start, exit or boss room. The marble banks off, enemies slide round or get hurt when thrown into
  one, rams stun themselves, bolts stop. `nearPit` counts them, so nothing spawns inside. They fade when the marble is behind.
- **Run:** `src/run/run.js` owns the run you are playing: hearts, combo, level, floor or wave, and timers. Read `run.hp`, change it with what happened (`loseHeart()`, `countSmash()`, `levelUp()`). It draws nothing and makes no sound; `src/game/` does that. How much the picture shakes is in `src/screen/shake.js`.
- **Modes:** `run.mode` is `dungeon` (default), `arena` (`arenaWorld`, the original waves mode; keep it working) or `daily`.
- **Daily downhill:** `src/downhill/daily.js`. `startDaily` calls `startDownhill` with a seed from the UTC date, so everyone gets the same track and scarecrows (`seeded` in `util.js` lends `Math.random` a seed and gives it back). Anything new on the track must be placed inside `slopeWorld` or `standScarecrows`.
  `save.daily` is today's book: best time per class, gold paid, coins. A better medal pays only what it adds and coins stop at `DAYCOINS`, so it can't be farmed. No points, and it is not a run for `stats.runs`. `test/daily.py`.
- **Dungeon:** `dungeonWorld(floor)` puts 5-8 rooms on a 3x3 layout as a tree plus one shortcut. Rooms are built round
  something to roll on (`feature`, `KINDS`), corridors are half-pipes, and each step from the start is lower. Keep rooms
  wide: tight spaces kill momentum. `src/enemies/placing.js` fills the rooms. Packs sleep until you enter, then chase by `src/enemies/paths.js` (steps to the marble from every cell).
  Clearing the exit room opens the hole; falling in calls `descend`.
- **Pickups:** in `src/pickups/`, each with its own list: `gems.js`, `coins.js`, `powerups.js`, `chests.js`, `relics.js`. `flight.js` is how gems and coins fly to you, `all.js` clears, keeps or puts back everything on a floor at once, `art.js` and `chest-art.js` draw. What catching one means is in `src/game/collecting.js`, and `chestOpened` in `floors.js`.
- **XP (dungeon):** gems drop from smashed enemies, fade after `LIFE`, and home in within `REACH`. A level opens the pick (`stepXp`).
- **How the marble looks:** in `src/marble/`: `ball.js` (skin, glow, rolling), `outfit.js` (carries hat, cape and banner along), `beam.js`, `halo.js`, `hot-stone.js`. None of it changes how a run plays.
- **Marble:** in `src/marble/`. `stepRoll` (`roll.js`) runs at a fixed 120 Hz; `bumps.js` is walls, columns, vines and webs, `grip.js` how well it steers, `after-bounce.js` what a bounce lets you do next, `boost.js` the boost, `feel.js` what you see, hear and feel. What it means for the game (`doing`) is in `src/game/rolling.js`. It is custom heightfield physics (gravity, slope
  contact, tilt force, drag), not a physics engine. Jumps come out of it naturally.
- **Enemy files:** in `src/enemies/`. `kinds/` has one file per kind with its numbers and how it behaves; `boss/` and `attacks/` are what they say; what all enemies share lies next to them. What a new kind needs is listed at the top of `kinds/index.js`; a unit test catches one without a pose, colour or picture.
- **Horde:** `src/enemies/roster.js` keeps the list (`all()`; ask again each step, it is a new list every time), `crowd.js` steps it (`stepCrowd`), `flying.js` moves thrown bodies, `contact.js` is the marble touching one. Walk toward marble, push apart (O(n^2), fine to about 150), take damage above
  `tuning.smash`. Flying bodies knock down others for two generations. Enemies fall into pits.
- **Rendering:** `src/enemies/art/` draws all enemies but bosses: `horde.js` (which picture, how big, what colour), `helmets.js`, `health-bars.js`, and `plain-bodies.js`, the old 3D shapes. The horde is one `InstancedMesh`, one draw call. All enemies, chests and braziers are flat pictures that face the
  camera (`src/sprites.js`), which works because the camera never turns. Old 3D shapes remain as fallbacks.
  Armor helmets (`FIT`) and toad spit (`drawSpit`) share one more sheet, `extras`; the shut exit wears a picture too (`hatch.js`).
  `e.sk` = skeleton (floor 4+, looks only). `src/marble/outfit.js` keeps the marble's hat upright while it rolls.
- **Animation:** a sheet cell is view + 4 * frame. `stride` picks the walk frame from ground covered, not time, so feet don't slide.
  Toads hop (`hop` in `src/sprites.js`); turrets follow `e.wind` and `e.shot`. All of it is looks only and lives in `kinds/poses.js` and `boss/art.js`.
- **Backdrop:** `src/scenery/backdrop.js` picks a picture per floor stone and moves it slower than the floor so the void looks deep.
- **Input:** in `src/input/`. Tilt (`tilt.js`, `sensor.js`), touch (`finger.js`) and keys (`keys.js`) all become `stick.sx/sy` (screen right/up, -1..1) in `steering.js`, then rotate 45 degrees
  to world axes. `tilt.js` uses a gravity vector, not raw beta/gamma, and measures from the pose you started in.
  `setRest` works out the screen's quarter turn from the resting pose, because `screen.orientation` can't be trusted
  on the iPhone Duo's inner display (mounted 90 degrees from the chassis). The Tune panel shows live sensor values.
- **One Play button:** `findTilt` (`sensor.js`) asks for the sensor; without it the game still starts. Tilt, drag and keys all work in the same run: `isByHand()` says when a drag or key has taken over from the tilt. A finger (`finger.js`) steers only after `DRAG` pixels. A drag is gentler than a tilt on purpose (`tuning.reach`, `tuning.curve`, `tuning.ease`, all in Tune), or you'd always be at top speed.
- **Flick to boost:** a finger that lifts while still moving fast (`flickOf`) calls `boost` (`src/marble/boost.js`): the marble shoots that way just above top speed. Smashes fill it (`fill`, `tuning.fill`), one at a time, one ready per floor. Within `BANK` seconds of a bounce it goes further. Downhill you start with one, and a scarecrow counts for `tuning.straw` of an enemy. The speed bar shows it as a gold strip; `src/marble/halo.js` glows when it's ready. Shift on a keyboard. `test/boost.py`.
- **Settings:** `#set`, opened from the opening page and the pause menu. `save.hand` puts the ability button left (default) or right. `src/menus/settings.js`. `test/controls.py`.
- **On screen:** in `src/screen/`: `message.js` (the big words: `say`), `board.js` (the corner), `bars.js` (speed, boss, Rush and Freeze), `ability-button.js`, `map.js`, `shock-ring.js`, and `view.js`, which has the camera, the lights and the renderer. They only read (the map reads the level, the bars the power-ups) and never change the game. The camera's shaking draws from the run's random numbers.
- **Tilt level:** `spirit-level.js` shows raw tilt. The dot moves the way the marble is pushed,
  which is opposite to a real spirit-level bubble. Rim = full power, inner ring = dead zone.
- **Beam:** `src/marble/beam.js` lays a soft light on the ground where you push, longer with more tilt, orange at smashing speed. Same direction math as `overFloor` in `roll.js`.
- **Hot stone:** `src/marble/hot-stone.js` makes the floor glow where you rolled at smashing speed, cracks brightest. Each strip is written once and the shader cools it (`COOL`). Orange, so it isn't mistaken for an enemy's red marks. It takes its picture from the floor's own stone.
- **Pause:** `src/menus/pause.js`. `rest(true)` stops `step` and shows `#rest`; ask with `isResting()`. The button, Escape and leaving the app all call it. Quitting goes through `endRun`, like dying, so points are kept. Your skills and relics are listed here (`#ups`), not on the board, so the box on the board never grows. `test/pause.py`.
- **Website:** `site/` is the public page (how to play, support, privacy policy). Plain HTML, not part of the game or the app. `npm run web` puts it in `_site/`, stamps the script names so browsers never mix versions, with the game under `/play`, and `web.yml` publishes that to marblehorde.app on every push to `main`; its Play links only work there. `test/site.py`. The top picture moves (`images/hero.mp4` and `hero-tall.mp4` for phones, loops made from the `.webp` of the same name, so change them together); reduced motion keeps the still. `scripts/screenshots.py OUTDIR` takes the App Store pictures from the real game;
  the site's `shot-*.webp` are smaller copies. Keep the privacy text true if the game ever stores or sends anything new.
- **Version:** the opening page shows it (`#ver`): `dev` from the working copy, `v1.1 web (build)` on the website, `v1.1 (build)` in the app. `scripts/stamp.mjs` writes it. For a new version change `package.json` and `MARKETING_VERSION` in the Xcode project together; `just lint` checks they match. The website may run ahead of the App Store.
- **Debug flag:** `DEBUG` shows Tune, Recenter and the tilt level: `?debug` on the web, `npm run ios:debug` for the phone. Without it, saved tuning is ignored.
- **Steering:** `steer` swings velocity toward the push without losing speed (`tuning.turn`, 0 = pure momentum).
- **Skills:** in `src/skills/`. `table.js` has them all (`UP`: branch, max level, cost, text, icon). `levels.js` keeps this run's levels (read `skill.heavy`, change with `raise`) and `offers` is the pool a
  level-up draws three cards from (`pickThree`): a branch core first, then side skills, then the capstone (core at 2). `canAfford` says what you may unlock in the tree. `fires.js` is flames and Ring of fire, `minis.js` the small marbles, `step.js` the step (Afterburner, Undertow) and Collapse (`countGem`), `art.js` draws.
  The rest sit where they act: `src/game/smashing.js` (Plow, Embers), `rolling.js` (Quake) and `collecting.js` (Recharge), `src/marble/grip.js` (Heavy also turns less easily). Magnet is in `src/pickups/`.
  Each should change how you want to roll, not just add damage.
- **Menus:** dark stone panels, gold for what you should press, cream text. Colours are variables on `:root`; icons go through `medal()`.
  In `src/menus/`: `cards.js` is every choice of cards (`showCards`; the game stands still while `isChoosing()`), `skill-tree.js`, `pause.js`, `settings.js`, `opening.js`, `portraits.js` and `icons.js`. Those with buttons have a `connect…` that `src/game/menus.js` calls once with what the menu may do to the game.
  Class portraits are drawn at startup from the real marble and hats. The opening page splits into two columns from 700px wide.
- **Nothing jumps:** controls keep their place whatever the text next to them says, so give text that changes a fixed height. `test/steady.py` tries every choice and measures.
- **First lesson:** a new player's first floor starts in a room that teaches with pictures carved in the floor, no words: lean, tap at a straw dummy, flick through six more. In `src/lesson/`: `layout.js` says who gets it and where things go, `carving.js` is one picture, `lesson.js` the lesson as it goes on; `teach` in `src/game/floors.js` puts up the dummies, `drawLesson` in `draw.js` saves that you've had it.
  Nothing blocks the way. Dummies are enemies with `e.dummy`: they can't hurt you and give no XP or gold. Leaving the room sets `save.taught`, and anyone with a run in their save never sees it. `?lesson` shows it every run. `test/lesson.py`.
- **Skill tree:** points from runs (`bankRun` in `src/game/ending.js`) unlock skills into that pool. By design it adds variety, not starting power.
  Saved with the chosen class in localStorage `marble-save`. Keep skill ids stable or old saves break.
  It is also the game over screen: `endRun` (`src/game/ending.js`) plays a short slow-motion beat on the board, then `openTree`.
- **Classes:** in `src/classes/`. `table.js` has the four (`CLS`), `ability.js` keeps charges, cooldown, the shield and the echo, `cast.js` aims and does what each ability does, `shots.js` moves arrows and fireballs, `art.js` draws. A quick tap (when the finger lifts), a second finger, Space, or the ability button (at once) all fire.
  Space also fires. `aim()` uses the tilt direction, then leans toward an enemy roughly that way.
- **`burst`** is the shared throw-everyone-in-a-circle effect. What it does to enemies is `blast` in `damage.js`. Its smashes pass `gen` 9 (`ALONE`), meaning no chain reactions.
- **Impact bits:** `src/bits.js` is one capped pool of bones, dust, sparks and flashes in one draw call. `showBreak` (it died) and `showHit` (it survived) in `src/enemies/art/pieces.js`, `chip` (wall or column), landings (`src/marble/feel.js`) and `take` feed it.
  It has its own random numbers: never use `Math.random` there, or looks would change how a run plays.
- **Terrain:** `growTerrain` places it when a floor is built (`FROM` says which floor each thing starts on; the rules are in `DESIGN.md`), and `bankLeft` flattens the bank in front of it. How vines, webs, mud and ice behave is in `src/world/surfaces.js` and `sling.js`, drawing them in `src/scenery/terrain-art.js`, and `src/marble/` does what they mean for the marble. Vines always bounce, flicking away within `FLICK` seconds of the hit (`after-bounce.js`) throws you harder. Webs (on walls) catch you: tilt to aim, tap to launch (`sling.aim`, `sling.letFly`); they hold enemies. Mud slows, ice keeps your speed but takes your grip, flat walls (brass edging) keep most of your speed. A world can carry `strips` (unbanked edges: `vine`, `web` or bare), `muds`, `ices`, and `PILLARS` with `vine`.
  `growArena` does the same for the arena (both the mode and the one behind the gates), new each visit; columns are solid to bosses (`clearOf`).
  `labWorld` (`src/world/test-room.js`) is the test room, for trying new things first: the third mode button, shown only with `DEBUG`. Bounces and webs are in `src/marble/bumps.js`, mud in `roll.js`, enemies in `crowd.js`. `test/terrain.py`.
- **Damage:** everything goes through `hit` in `src/enemies/damage.js`, which calls `smash` when health runs out. What a smash gives you (`reward`, `score`) is in `src/game/smashing.js`. Contact damage is
  speed / `tuning.smash`, so speed stays the weapon. Armor is a flat cut per hit; fire ignores it; pits ignore everything.
  Health, armor and elites scale by floor in `newcomers.js`. You scale by level (`power()`). A survivor bounces you off.
- **Enemy kinds:** `grunt`, `toad` (floor 2+, lobs at a marked circle), `turret` (floor 3+, marked line then three bolts), and the specials below.
  Elites (`el`, floor 4+): quick, bomb, split. Every attack must be marked on the ground first. What they throw is in `src/enemies/attacks/attacks.js` (`lob`, `bolts`, `fire`, `ring`, `mark`) and `bombs.js`, drawn by `art.js` there; `target` in `src/game/hazards.js` says what an attack may ask about you and do to you.
  Shield reflects bolts, Knockback and Blast clear shots, and shoving into the floor's edge hurts.
- **Specials:** the six kinds from floor 4 on that think for themselves (`SPECIALS`). Each file has `stats` (floor it starts on, size, health, picture row) and `think`; `shared.js` is what they share (`quit` drops whatever one was doing), `slime.js` and `graves.js` what the snake and the caller leave, `poses.js` how every kind moves, `traces.js` what lies on the floor. `src/game/game.js` says what enemies may ask and do.
  Knight (4) blocks the front, ram (5) charges a marked line, spider (6) leaps to a mark, mole (7) comes up at a mark, snake (7) leaves
  slime that saps speed, caller (8) raises `graves` until smashed. `e.gone` = untouchable. `pickSpecials` picks each room's kinds; `test/deep.py`.
- **Bosses:** every third floor (`src/world/boss-floors.js`), in the exit room. `rollBoss` picks one trait each from `TRAITS` in `src/enemies/boss/traits.js` (move, attack, weak, twist) and
  re-rolls unfair pairs. Each trait shows on the body (`boss/art.js`; `boss/body-3d.js` is the 3D fallback) and has its own warning and a line in the health bar.
  `src/enemies/boss/boss.js` is how it fights, one function per state (`STATE`), move (`MOVE`) and attack (`ATTACK`); `hitShare` decides how much of a hit gets through. `test/boss.py` fights all 212.
- **The den:** what the code calls the arena behind a gate, so it isn't mistaken for the arena mode; players only read "arena". `descend` asks for one (`enterLevel`'s second argument) on about a third of floors; `src/scenery/gate.js` hangs a gate (three painted ones take turns) on a side room's tall wall, open once the room is clear. `enterDen` (`src/game/den.js`) swaps in `denWorld`
  (the old arena as a one-room floor). In `src/den/`: `visit.js` keeps the visit (`den.isInside()`), `waves.js` says what comes, `prizes.js` what you win and the words for it. `backToFloor` puts the old floor back. After each wave the hole opens (`setWayOut`) and stays open until
  `commit`: you smash something or get hurt. Each wave counts as one floor deeper (`depth`), and every tenth is a boss. `LADDER` is the prizes; leaving keeps it all, dropping keeps half and never ends the run. `test/arena.py`.
- **Downhill:** falling out of a boss room calls `startDownhill` (`src/game/downhill.js`), a race down `slopeWorld` (zigzag of `ramp`, `stairs`, `slalom`, `jump`; add a stretch in `DROP_AT` and `LONG`, what stands on it in `STAND`).
  In `src/downhill/`: `race.js` keeps the run in progress (`race.isRacing()`), `layout.js` says where scarecrows and coins stand, `pads.js` is the speed pads (`pad-art.js` draws them, with the scenery), `medals.js` the medals and what they pay. `result.js` what the cards at the end say. Everything on the track is a scarecrow (`e.dummy` with `e.look`, drawn from the `crows` sheet): nothing hurts or chases, no orbs or drops. Pits add time, every `STREAK` smashed in a row takes a second off, misses cost nothing. Silver is meant for a solid fast run, gold for fast plus long combos; `finishRace` gives a medal and
  `takePrize` pays it (relic, level, heart), then `descend`. `test/downhill.py`.
- **Chests and relics:** a side-room chest gives XP and a heart. The boss chest gives one relic of three (`RELIC` in
  `relics.js`) and then opens the hole. Relics last one run and bend a rule; effects are inline, search for `relic.<name>`.
- **Gold:** `save.gold`, for looks only, never strength. `gainGold` adds it and saves, so it is kept however the run ends. It comes from coins (`spill`, and `layCoins` along the fast way downhill), medals (`MEDALS`) and arena waves (`goldOf`).
  Gems and coins share `fly`. None in the test room. `test/gold.py`.
- **Packs:** everything the marble can wear is data in `assets/packs/`: read `PACKS.md` before adding any. `src/wardrobe/packs.js` knows the format (`ITEMS`, `faults`) and loads meshes when they are needed (`Closet`); `npm run packs` checks them.
  New meshes are Blender scripts in `models/blender/` (`npm run models`, see `PACKS.md`); commit the script and its `.glb` together.
  Cloth (capes, banner, tails) moves in code and can wear a `picture` from the pack.
  Swapping a mesh or adding a pack takes no code. A new *kind* of thing that moves does: a builder in `MAKE` and a line in `KINDS`. `test/packs.py`.
- **Wardrobe:** `src/wardrobe/wardrobe.js` is the character sheet. Looks only. `save.have` is what you bought, `save.wear` what you chose per slot; no choice means the default look, and the default hat follows your class.
  The same screen is the shop (`open(true)`): trying on is free, buying spends `save.gold`. With the debug flag the opening page has two more buttons: +1,000 gold, and Wipe data (tap twice), which forgets the save, the tuning and the iPhone's mirrored copy, then reloads.
  `gear.js` there draws what is worn, one builder per kind (`Gear`, `MAKE`; `Rack` for the hat): capes and banners hang on a group (`groups.middle` in `src/marble/outfit.js`) that sits at the marble's centre and never rolls. Cloth uses game time, so it stops when the game pauses.
  A wrap is a band on that group (the marble rolls inside it) and a tail on a `Rope`, which lives in the world and follows the way you really went.
  Things inside turn the marble to glass: `roll` parts are children of `ball`, and `shell` swaps its material, so glow it through `hot` as well as the marble's own `glow` (`src/marble/ball.js`).
  A class always wears its own hat; ending a dungeon run on floor 2 or deeper earns that hat for any class (`run_mage` and so on, in `endRun`). "Class hat" means no choice, and follows the class. A hat you pick stays on whatever you play.
  An item with `earn` instead of `cost` is won, never sold: `award(feat)` in `src/game/award.js`, listed in `FEATS`. The crown comes from the arena's wave 10 boss, and is kept even if you drop later.
  Every slot always offers its default. Never rename an item's id. `worn(save, slot)` says what to draw. `test/wardrobe.py`.
- **Power-ups:** timed pickups on the ground (`POWERUPS`). Rush and Freeze are timers in `powerups.js` (`isRushing`, `isFrozen`); Blast and
  Heart are instant. Pictures come from `sprite.pickups` (the drawn ones in `icons.js` are the fallback), one draw call for power-ups, coins and gems; `.far` elements pin those off screen to its edge.
- **Assets:** look things up by id, never by path. Ids, file rules and the iPhone build are in `ASSETS.md`. Every id must keep a
  built-in fallback. Horde models go through `assets.geometry(id)` (one draw call for all), never a clone per enemy.
- **Sound:** `src/sound/play.js` is what the game calls: `sfx(name, volume, rate)||thump(...)` plays, with a beep as fallback. `mixer.js` mixes. What goes with enemies and abilities is in the `feel.js` next to them (the track has one too), by the name they pass to `game.effect`. Smashes rise in pitch with the combo, orbs climb a scale.
  `pickMusic` runs every frame and says what should be playing (`musicFor`). The Music and Effects switches live in the save. Silent mode on the phone mutes it all.
- **Floor stone:** `STONES` (`src/world/looks.js`) changes the floor texture after each boss (`w.tex`, `dressFloor`). Later ones load during the floor before.
- **Native:** `npm run build` collects `www/` for Capacitor and fails if anything points at another site.
- **Tuning:** `src/tuning.js`. The `TUNE` table drives the sliders and is saved in localStorage; read the numbers from `tuning`.
- **Save:** `src/save.js` owns it. Read it from `save`, change it with what happened (`earnGold`, `tally`, `buySkill`, `wearItem`). What you buy, win or choose is written at once and gold a moment later; after the rest (`earnPoints`, `tally`, `keepDay`) call `store()`. Menus get `save` to read and functions for what they may change. Never rename a field, or old saves break. `test/save.py`.
- **Testing hook:** `window.proto`, all of it in `src/test-hook.js`, the only file that may use `forTests`; set `window.__manual = true` before load to step frames yourself.
- **`main` is locked:** changes arrive by pull request, once the `all tests` check has passed. A new suite must be added to the list in `ci.yml`. The iPhone build (`app.yml`) isn't required, because GitHub sometimes has no Mac free.

## Constraints

- iOS needs `DeviceOrientationEvent.requestPermission()` called straight from a tap.
- Capacitor grants motion access itself. The page draws under the notch, so anything at a screen edge needs `env(safe-area-inset-*)`.
  Sides too (`--l`, `--r`): the iPhone Duo's camera is in the right-hand strip, 84 points wide.

## Known gaps

- Ben tests on an iPhone Duo. Tilt is confirmed working there, and he likes the default tuning.
- Upgrades and drops are balanced only against a simple bot (see `npm test` output), not real players.
- No haptics on iPhone from the web; `haptic()` works in the Capacitor app.

## Plan (theme: a marble RPG roguelike)

1. Generated floors, 2. XP and levels, 3. Skill tree and classes: done.
4. Ranged enemies, health, armor and elites: done.
5. Random bosses, chests and relics: done.
6. Suggested next: monster nests that keep spawning until smashed (Ben sees the game as Gauntlet with a marble).

## Ideas discussed, not built

- Runs of 5 to 8 minutes.
- iPhone Duo: folding the phone bends the arena into a valley. Likely needs native code.
