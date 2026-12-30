// Everything you see, made once. The order in which things are made decides what is drawn over what, so add new ones at the end.
import { AssetManager } from '../assets.js';
import { Bits } from '../bits.js';
import { ClassArt } from '../classes/art.js';
import { CLS } from '../classes/table.js';
import { DuelArt } from '../duel/art.js';
import { HEART, heart } from '../duel/heart.js';
import { HordeArt } from '../enemies/art/horde.js';
import { AttackArt } from '../enemies/attacks/art.js';
import { BossArt } from '../enemies/boss/art.js';
import { TetherArt } from '../enemies/art/tethers.js';
import { TraceArt } from '../enemies/kinds/traces.js';
import { Lesson } from '../lesson/lesson.js';
import { Ball } from '../marble/ball.js';
import { Beam } from '../marble/beam.js';
import { Feel } from '../marble/feel.js';
import { Halo } from '../marble/halo.js';
import { HotStone } from '../marble/hot-stone.js';
import { START_RADIUS, groundY } from '../marble/marble.js';
import { Outfit } from '../marble/outfit.js';
import { resetRoll } from '../marble/roll.js';
import { haptic } from '../native.js';
import { Closet, SLOTS } from '../wardrobe/packs.js';
import { PickupArt } from '../pickups/art.js';
import { ChestArt } from '../pickups/chest-art.js';
import { resetCarts } from '../rails/carts.js';
import { buyItem, save, wearItem } from '../save.js';
import { Scenery } from '../scenery/scenery.js';
import { hintAbility } from '../screen/ability-button.js';
import { say } from '../screen/message.js';
import { shake } from '../screen/shake.js';
import { ShockRing } from '../screen/shock-ring.js';
import { View } from '../screen/view.js';
import { SkillArt } from '../skills/art.js';
import { sfx, thump } from '../sound/play.js';
import { worn } from '../wardrobe/owning.js';
import { MarbleStage, gearOf } from '../wardrobe/marble-stage.js';
import { Wardrobe } from '../wardrobe/wardrobe.js';
import { arenaWorld } from '../world/arena.js';
import * as level from '../world/level.js';
import { showPurse } from './report.js';
import { championNow } from './you.js';

export const canvas = /** @type {HTMLCanvasElement} */ (document.getElementById('c'));
export const view = new View(canvas);
const { scene, camera } = view;
export const halo = new Halo(scene);
export const assets = new AssetManager(view.renderer);
export const closet = new Closet(assets);
export const scenery = new Scenery({ scene, assets, groundY });
export const lesson = new Lesson({ scene, assets, groundY, beckon: hintAbility });
const shadow = (x, z, radius) => scenery.shadows.add(x, z, radius);

/** Bones, dust and sparks: null until their picture has loaded. @type {Bits | null} */
let loadedBits = null;
export const bits = () => loadedBits;

/** What the marble was in the middle of ends when the level changes, and when the pictures arrive. */
function settle() {
  lesson.end();
  resetRoll();
  resetCarts();
}

/** On to another level. `wantsGate`: look for a place for the way into the arena. @param {any} world @param {boolean} [wantsGate] */
export function enterLevel(world, wantsGate = false) {
  loadedBits?.clear();
  level.enterWorld(world);
  scenery.build(wantsGate);
  view.dim(level.mood().air);
  settle();
}
enterLevel(arenaWorld()); // behind the title

export const ball = new Ball(scene, START_RADIUS);
export const outfit = new Outfit(scene, ball, closet);
export const hotStone = new HotStone({ scene, groundY });
export const skillArt = new SkillArt({ scene, picture: ball.skin });
export const beam = new Beam({ scene, groundY });
export const hordeArt = new HordeArt({ scene, assets, shadow, drawSpit: (sheet, time, facing) => attackArt.drawSpit(sheet, time, facing) }); // prettier-ignore
const markers = /** @type {HTMLElement[]} */ ([...document.querySelectorAll('.far')]);
export const pickupArt = new PickupArt({ scene, camera, assets, shadow, markers });
export const chestArt = new ChestArt({ scene, camera, assets, shadow });
export const bossArt = new BossArt({ scene, assets, shadow });
export const classArt = new ClassArt(scene);
export const wardrobe = new Wardrobe({
  closet,
  save,
  classes: CLS,
  skin: ball.skin,
  choose: wearItem,
  buy(id, cost) {
    buyItem(id, cost);
    showPurse();
    sfx('level', 0.6) || thump(620, 0.3, 0.3);
    haptic('MEDIUM');
  },
});
/** For the page after you win. */
export const winStage = new MarbleStage({ closet, skin: ball.skin });
export const attackArt = new AttackArt({ scene, groundY });
export const traceArt = new TraceArt({ scene, groundY });
export const tetherArt = new TetherArt({ scene, groundY });
export const ring = new ShockRing(scene);
export const duelArt = new DuelArt({ scene, assets, closet });
export const feel = new Feel({ bits, sfx, thump, haptic, shake, say });

/** What you chose for each slot. */
const chosen = () => Object.fromEntries(Object.keys(SLOTS).map(slot => [slot, worn(save, slot)]));
export const wearing = () => Object.values(chosen()).filter(Boolean);
export function lookNow() {
  /** @type {Record<string, any>} */
  const own = championNow() ?? chosen();
  const looks = heart.isTaken ? { ...own, inside: HEART } : own;
  return { hat: looks.hat, gear: gearOf(looks), cls: save.cls, colour: CLS[save.cls].col };
}

/** The pictures are in: everything puts them on. */
export function dressAll() {
  hordeArt.dress();
  chestArt.dress();
  pickupArt.dress();
  const picture = assets.texture('sprite.bits');
  const landsAt = (x, z) => (level.isFloor(x, z) && !level.inPit(x, z) ? groundY(x, z) : null);
  if (picture) loadedBits ??= new Bits(picture, scene, landsAt);
  scenery.dress();
  settle();
}
