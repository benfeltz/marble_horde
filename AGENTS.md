# Handoff notes for coding agents

Everything is in `index.html` (no build step; three.js r160 UMD from jsDelivr).
Sections are marked with `/* ---------- Name ---------- */`.

## How it works

- **World:** `setWorld(w)` swaps the level. A world is a floor mask `F` (cells), corner heights `H`, room ids `RID`, `PITS`,
  a palette and, for dungeons, `D` (rooms, halls, exit). Mesh and physics share the same data. Off the mask is void: the
  marble bounces at the edge, and `ground()` is only meaningful where `isFloor()`; use `groundY()` for drawing.
- **Modes:** `S.mode` is `dungeon` (default) or `arena` (`arenaWorld`, the original waves mode; keep it working).
- **Dungeon:** `dungeonWorld(floor)` puts 5-8 rooms on a 3x3 layout as a tree plus one shortcut. Rooms are built round
  something to roll on (`feature`, `KINDS`), corridors are half-pipes, and each step from the start is lower. Keep rooms
  wide: tight spaces kill momentum. Packs sleep until you enter, then chase using `flow` (steps-to-marble field).
  Clearing the exit room opens the hole; falling in calls `descend`.
- **XP (dungeon):** `orbs` drop from smashed enemies, fade after `ORBLIFE`, and home in within `PULL`. A level opens the pick.
- **Marble:** `stepBall` runs at a fixed 120 Hz. It is custom heightfield physics (gravity, slope
  contact, tilt force, drag), not a physics engine. Jumps come out of it naturally.
- **Horde:** `stepCrowd`. Walk toward marble, push apart (O(n^2), fine to about 150), get smashed above
  `T.smash`. Flying bodies knock down others for two generations. Enemies fall into pits.
- **Rendering:** the horde is one `InstancedMesh`, one draw call.
- **Input:** tilt, touch and keys all become `inp.sx/sy` (screen right/up, -1..1), then rotate 45 degrees
  to world axes. `onTilt` uses a gravity vector, not raw beta/gamma, and measures from a saved zero pose.
  `setZero` works out the screen's quarter turn from the resting pose, because `screen.orientation` can't be trusted
  on the iPhone Duo's inner display (mounted 90 degrees from the chassis). The Tune panel shows live sensor values.
- **Tilt level:** `drawLevel` shows raw tilt (`inp.rx/ry`, degrees). The dot moves the way the marble is pushed,
  which is opposite to a real spirit-level bubble. Rim = full power, inner ring = dead zone.
- **Push arrow:** `drawArrow` drapes an arrow on the terrain, using the same direction math as `stepBall`.
- **Steering:** `steer` swings velocity toward the push without losing speed (`T.turn`, 0 = pure momentum).
- **Upgrades:** permanent for the run, picked on level up in the dungeon and between waves in the arena (`openPick`, `choose`). Levels 0-3 live in `LV`, text and
  icons in `UP`. Heavy changes numbers inline where they apply, Split is `minis`, Fire is `fires` (both in `stepUps`).
  Each upgrade should change how you want to roll, not just add damage.
- **Drops:** timed pickups on the ground (`DROP`, `stepDrops`, `take`). Rush and Freeze are timers in `S`; Blast and
  Heart are instant. Icons are drawn to canvas; `.far` elements pin off-screen drops to the screen edge.
- **Tuning:** the `TUNE` table drives the sliders and is saved in localStorage.
- **Testing hook:** `window.proto`; set `window.__manual = true` before load to step frames yourself.

## Constraints

- iOS needs `DeviceOrientationEvent.requestPermission()` called straight from a tap.
- `claude.use('permissions')` and `<claude-share>` only matter when hosted as a Claude artifact.
  They are inert elsewhere and can be removed.

## Known gaps

- Ben tests on an iPhone Duo. Tilt is confirmed working there, and he likes the default tuning.
- Upgrades and drops are balanced only against a simple bot (see `npm test` output), not real players.
- No haptics on iPhone from the web.

## Plan (theme: a marble RPG roguelike)

1. Generated floors: done. 2. XP and levels: done, but only three skills, so they max out around floor 4.
3. Next: permanent skill tree (Heavy, Split and Fire as branches), saved on the phone and spent between runs.
   Death ends the run and the next one is a new dungeon. What the tree keeps between runs is still open.
4. Bosses every few floors, beaten with ramps and speed. No loot or inventory for now.

## Ideas discussed, not built

- More physics-changing upgrades: bouncier, magnetic.
- Runs of 5 to 8 minutes.
- iPhone Duo: folding the phone bends the arena into a valley. Likely needs native code.
- If it is fun: wrap with Capacitor for haptics, or rebuild in Unity, Godot or Swift.
