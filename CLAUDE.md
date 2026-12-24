# Handoff notes for coding agents

Everything is in `index.html` (no build step; three.js r160 UMD from jsDelivr).
Sections are marked with `/* ---------- Name ---------- */`.

## How it works

- **Terrain:** `shape(x,z)` fills a 49x49 height grid. `ground()` samples height and gradient. The
  mesh and the physics share that grid, so changing `shape` changes both. `PITS` are rectangles on flat ground.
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
- **Upgrades:** permanent for the run, picked between waves (`openPick`, `choose`). Levels 0-3 live in `LV`, text and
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

## Ideas discussed, not built

- More physics-changing upgrades: bouncier, magnetic.
- Runs of 5 to 8 minutes.
- iPhone Duo: folding the phone bends the arena into a valley. Likely needs native code.
- If it is fun: wrap with Capacitor for haptics, or rebuild in Unity, Godot or Swift.
