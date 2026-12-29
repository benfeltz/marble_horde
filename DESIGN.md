# Design and style

What Marble Horde is trying to feel like, and how it looks and sounds. Check new ideas against this before building them, and change it when playing proves it wrong.

## Speed is the reward. Slowing down is the price of a mistake.

Speed is the weapon, the defence and the fun. A slow marble can't smash, gets hurt, and is waiting to play again.
So anything that slows the player takes the whole game away for a moment, not just some movement.

- **Most things should help you go fast.** Aim for about three that speed you up, or keep you rolling, for each one that slows you.
- **A few things should slow you,** because picking a line only matters when there is something to steer round.

## Four tests for anything that slows the player

1. **You can see it coming.** Getting caught is your mistake, not a surprise.
2. **Skill beats it.** A fast roll, a jump or good aim gets you through.
3. **It's over quickly.** About a second at most, and pushing always gets you out.
4. **You can use it against enemies.** Then it's a tool as well as a hazard.

If an idea fails one, change it until it passes. Webs did: they only held you, which no skill could beat, so they became slingshots.

## One look, one meaning

Each kind of terrain always does the same thing, so a player learns it once and can read any room.

| | You | Enemies |
|---|---|---|
| **Vines** (walls, columns) | Bounce you back faster than you came; flick away right after for a harder throw | Bounce off |
| **Webs** (walls) | Catch you and stretch: tilt to aim, tap to launch | Held still, ready to be smashed |
| **Mud** (floor) | Too slow to smash; a fast roll or a jump gets you across | Wade slowly |
| **Ice** (floor) | Keeps all your speed, but you can hardly turn | Slide a long way when shoved |
| **Flat walls** (brass edging) | Give most of your speed back | Hurt when thrown into them |
| **Banked edges** | Carry your speed round a corner | Hurt when thrown into them |

## Skill shots

The best terrain gives more to a player who times it well, and still works for one who doesn't. A plain bounce off vines is fine; flicking away at the right moment is better. A web lets go by itself; a tap at full stretch throws hardest. A boost sends you where you flick; right after a bounce it sends you further.

Boosts are earned by smashing, never by waiting, so speed stays the reward.

## Go easy on mud and ice

They change how the marble handles, so they stay special. At most one patch in a room, in no more than two rooms on a floor, never where you arrive, always with a clean way round, and only on level ground: nobody can climb out of a dip without speed or grip.

## Where terrain goes

New things arrive a few floors apart, so each one is learned before the next. The start room is always plain.

| From floor | What | Rule |
|---|---|---|
| 1 | Vine columns | Never in a room with a pit |
| 2 | Vine walls | Always facing more vines, another wall or a column, so you can bounce between them |
| 2 | Flat walls | Marked with brass edging |
| 4 | Webs | One a floor, two from 7. Only on the tall far walls, with the room in front as the target |
| 5 | Mud | Within the limit above |
| 6 | Webs in boss rooms | Half the time: a cannon for the boss |
| 7 | Ice | Shares the limit with mud |

**The arena** is new each visit. Either two pits with run-ups, or two facing vine walls and one web, never both. Always two or three columns, clear of the middle, the pits and the landing spots. No mud or ice: slowing down in a full arena is no fun. A charging boss that hits a column knocks itself dizzy.

Vines and webs never go in rooms with a pit, so a throw can't drop you in one. Corridors, corners and the downhill keep their banks.

## Show it, don't say it

Resist the urge to narrate the game with text on screen. When something happens, the player should see it and hear it, not read about it.

- **Reach for these first, in this order:** the thing itself changes (a crack, a gap, a glow), then a sound of its own, then a shake or a buzz. Words come last.
- **Never put words on what is already plain to see.** The edge crumbles with the sound of falling rock, not "The edge gives way!". Lava sizzles, instead of "Over the edge!".
- **If it isn't clear without words, fix the picture or the sound.** A text that explains is a sign that one of them isn't doing its job.
- **Let players find things out.** Noticing is part of the fun, so don't point at secrets or explain how something works.
- **One sound, one meaning,** like terrain: a sound that tells you something is used for nothing else, and is never lost in a crowd's noise (`ALWAYS` in `src/sound/mixer.js`).
- **People play with the sound off,** so whatever matters must also be visible.

Words are for what a picture can't say: names (a boss, a rival, a relic you picked up), numbers (floor, wave, time, gold), and choices in menus and on cards. Keep those to a few words.

## Pictures for the crowd, models for the hero

The marble is the one thing always on screen, always turning, and the thing players dress up. Detail goes there first.

| | Drawn as | Why |
|---|---|---|
| **Monsters, bosses, pickups** | 2D sprites, whenever possible | There can be a hundred at once. A sheet of sprites is one draw call, and the camera never turns, so nobody sees they are flat |
| **Terrain and props** (vines, webs, columns, torches, chests) | 2D sprites, whenever possible | Same reasons, and new art only needs a new picture |
| **Floors, slopes and walls** | Simple 3D shapes with painted textures | The marble rolls and bounces on them, so the shape has to be real |
| **The marble and what it wears** | High quality 3D models, whenever possible | They turn, tip and stream behind you, which a flat picture can't do |

- **One style.** Sprites and models should look painted by the same hand: chunky shapes, bright clean colours, dark only for depth.
- **A dim, cool world lit by warm things.** Stone is blue and purple; torches, lava, gold and your own speed are the warm lights in it, so the eye goes to them.
- **Colours mean something.** Red on the ground is an attack about to land. Orange is your speed. Gold is what you should press or pick up. Scenery stays darker than all three: the duel's lava is deep red so it can't be taken for a warning.
- **High quality means how it looks on a phone,** not how many triangles it has. `PACKS.md` has the limits.
- **Use a model for a monster or prop only if a sprite can't do the job,** such as something that has to turn freely. Try it with a full room on a phone first.

## For monsters, skills and rooms too

- **Give a reason to go fast towards something.** Nests to smash and healers to reach fit better than more enemies that slow you.
- **Mark every attack on the ground first.** Being hit should feel avoidable.
- **Keep rooms wide.** Tight spaces kill momentum.
- **A skill should change how you want to roll,** not just add damage.
- **Unlocks add variety or looks,** not starting power.
