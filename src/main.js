import * as THREE from 'three';
import { AssetManager } from './assets.js';
import { Bits } from './bits.js';
import { Closet, SLOTS } from './packs.js';
import { Wardrobe, worn, gearOf } from './wardrobe.js';
import { connectSound, musicFor, playMusic, readySound, setSound, sfx, startSound, thump } from './sound/play.js';
import * as playing from './sound/play.js';
import { connectTuning, forgetTuning, tuning } from './tuning.js';
import * as tuningPanel from './tuning.js';
import { bringBack, chooseClass, earnGold, earnPoints, writableSave, rememberLesson, save, store, tally, wipe } from './save.js';
import { enemyFeel } from './enemies/feel.js';
import { abilityFeel } from './classes/feel.js';
import { trackFeel } from './downhill/feel.js';
import { haptic } from './native.js';
import { connectAbility, drawAbility, dressAbility, hintAbility } from './screen/ability-button.js';
import { drawBossBar, drawSpeedBar, drawTimers } from './screen/bars.js';
import { drawRunGold, dressBoard, hideGame, hideRunGold, showBoard, showClock, showGame, showRunGold, showXp } from './screen/board.js';
import { drawMap } from './screen/map.js';
import { hideMessage, say, stepMessage } from './screen/message.js';
import { ShockRing } from './screen/shock-ring.js';
import { View } from './screen/view.js';
import { showBreak, showHit } from './enemies/art/pieces.js';
import { rnd, seeded } from './util.js';
import { KEEP, arenaWorld, labWorld, denWorld } from './world/arena.js';
import { dungeonWorld } from './world/dungeon.js';
import { along, slopeWorld } from './world/slope.js';
import { clock, medalOf } from './downhill/medals.js';
import * as race from './downhill/race.js';
import { resetPads, stepPads } from './downhill/pads.js';
import { standScarecrows } from './downhill/track.js';
import * as daily from './downhill/daily.js';
import * as den from './den/visit.js';
import { bossSpot, landingSpot, planWave } from './den/waves.js';
import { cardFor, goldOf, inWords, prizeAt } from './den/prizes.js';
import { PickupArt } from './pickups/art.js';
import { ChestArt } from './pickups/chest-art.js';
import * as chests from './pickups/chests.js';
import * as coins from './pickups/coins.js';
import { clearPickups, keepPickups, resetPickups, restorePickups } from './pickups/floor.js';
import * as gems from './pickups/gems.js';
import * as powerups from './pickups/powerups.js';
import * as relics from './pickups/relics.js';
import { RELIC, addRelic, pickThree, relic, spendSecondWind, unowned } from './pickups/relics.js';
import * as level from './world/level.js';
import { isFloor, roomAt, inPit, nearPit, ground } from './world/level.js';
import * as sling from './world/sling.js';
import { mudAt, iceAt } from './world/surfaces.js';
import * as finger from './input/finger.js';
import { findTilt } from './input/sensor.js';
import * as keys from './input/keys.js';
import { drawSpiritLevel } from './input/spirit-level.js';
import * as steering from './input/steering.js';
import * as tilt from './input/tilt.js';
import { isWanted } from './lesson/layout.js';
import { Ball, glowOf } from './marble/ball.js';
import { Beam } from './marble/beam.js';
import * as boosting from './marble/boost.js';
import { Feel } from './marble/feel.js';
import { Halo } from './marble/halo.js';
import { HotStone } from './marble/hot-stone.js';
import { Outfit } from './marble/outfit.js';
import { howSunk, resetRoll, stepRoll } from './marble/roll.js';
import { Lesson } from './lesson/lesson.js';
import { Scenery } from './scenery/scenery.js';
import * as attacks from './enemies/attacks/attacks.js';
import * as bombs from './enemies/attacks/bombs.js';
import { AttackArt } from './enemies/attacks/art.js';
import { SHOOTERS, SPECIALS, pickSpecials } from './enemies/kinds/index.js';
import { TraceArt } from './enemies/kinds/traces.js';
import { HordeArt } from './enemies/art/horde.js';
import * as graves from './enemies/kinds/graves.js';
import * as slime from './enemies/kinds/slime.js';
import { resetPaths, stepPaths } from './enemies/paths.js';
import { TRAITS, bossName, rollBoss } from './enemies/boss/traits.js';
import { BossArt } from './enemies/boss/art.js';
import { BIG, GRUNTS } from './enemies/tints.js';
import * as roster from './enemies/roster.js';
import { addEnemy } from './enemies/newcomers.js';
import * as damage from './enemies/damage.js';
import { stepCrowd } from './enemies/crowd.js';
import { BR, UP } from './skills/table.js';
import * as skills from './skills/levels.js';
import { skill } from './skills/levels.js';
import * as fires from './skills/fires.js';
import * as minis from './skills/minis.js';
import * as effects from './skills/effects.js';
import { SkillArt } from './skills/art.js';
import { CLS } from './classes/table.js';
import * as cards from './menus/cards.js';
import { HOUSE, medal, relicIcon, skillIcon } from './menus/icons.js';
import * as opening from './menus/opening.js';
import * as pause from './menus/pause.js';
import { drawPortraits } from './menus/portraits.js';
import { connectSettings, showSettings } from './menus/settings.js';
import { closeTree, connectTree, openTree } from './menus/skill-tree.js';
import * as ability from './classes/ability.js';
import * as shots from './classes/shots.js';
import * as classes from './classes/cast.js';
import { ClassArt } from './classes/art.js';
import { makeBoss, makeHalf } from './enemies/boss/boss.js';
{
const $=id=>document.getElementById(id);
const calm=matchMedia('(prefers-reduced-motion:reduce)').matches;

/* Tuning tools: the Tune panel, Recenter and the spirit level. On with ?debug in the address, or in an app built with `npm run ios:debug`. */
const DEBUG=new URLSearchParams(location.search).has('debug')||'debug' in document.documentElement.dataset;for(const k of['recenter','tuneBtn','level','dbg'])$(k).hidden=!DEBUG;document.body.classList.toggle('debug',DEBUG);
connectTuning(DEBUG);

/* ---------- World: built in src/world/, and the one you are on is src/world/level.js ---------- */
const R0=.6;let R=R0; // R grows with the Heavy upgrade
/* height to draw things at: pit rims count as solid, the void uses the marble's own level */
function groundY(x,z){const p=inPit(x,z);return p?p.y:isFloor(x,z)?ground(x,z).h:M.y-R}

/* ---------- Scene ---------- */
const canvas=/** @type {HTMLCanvasElement} */($('c')),view=new View(canvas),{scene,camera:cam,renderer:ren}=view;
/* ---------- Boost (src/marble/boost.js) ---------- */
function fillBoost(){if(boosting.fill((race.isRacing()?tuning.straw:1)/tuning.fill))feel.boostReady()} // downhill a scarecrow counts for only part of an enemy, or you'd never stop boosting
function boost(sx,sy){
 if(sling.letFly())return false;                                                                            // caught in a web: a flick launches you, like a tap, and costs nothing
 if(!S.on||cards.isChoosing()||pause.isResting()||M.fall)return false;
 return boosting.fire(M,sx,sy,rolling);
}
const halo=new Halo(scene);
const drawHalo=()=>halo.draw(M,{radius:R,time:S.time,isShown:boosting.isReady()&&S.on&&!M.fall,calm});
/* ---------- First lesson (src/lesson/) ---------- */
function teach(){
 const room=isWanted(S,save,LESSON)&&lesson.begin(steering.isTilting());if(!room)return;
 for(const [x,z] of room.dummies)Object.assign(newEnemy(x,z,false,-1,'grunt',true),{dummy:true,raised:true,sk:false,sp:0,hp:.5,mhp:.5,s:1.1});
 [S.sx,S.sz]=room.start;place();
}
function drawLesson(){
 if(!lesson.isOn)return;lesson.draw({time:S.time,marble:M,isTilting:steering.isTilting(),hasFired:!ability.isFull(),calm});
 if(lesson.hasLeft())rememberLesson(); // once you've left the room it never comes back
}
/* What the marble was in the middle of ends when the level changes, and when the pictures arrive. */
function settle(){lesson.end();resetRoll()}
function drawTerrain(){ // how it moves the marble: pulled by a web, sunk in mud
 if(sling.isHeld()){const {nx,nz}=sling.wall(),u=.25*sling.stretch();ball.shift(-nx*u,0,-nz*u)}
 if(howSunk())ball.shift(0,-.22*howSunk(),0);
}
function setWorld(w,wantsGate=false){if(bits)bits.all.length=0;level.enterWorld(w);scenery.build(wantsGate);settle()} // `wantsGate`: look for a place for the way into the arena
/* ---------- Art: everything below works without it, and upgrades itself if the files load (see src/assets.js) ---------- */
const assets=new AssetManager(ren),closet=new Closet(assets),scenery=new Scenery({scene,assets,groundY}),blob=(x,z,r)=>scenery.shadows.add(x,z,r);
const LESSON=new URLSearchParams(location.search).has('lesson'),lesson=new Lesson({scene,assets,groundY,beckon:hintAbility}); // `?lesson` shows it every run, for trying it out
let bits=null;
function useArt(){
 hordeArt.dress();chestArt.dress();pickupArt.dress();const bt=assets.texture('sprite.bits');if(bt&&!bits)bits=new Bits(bt,scene,(x,z)=>isFloor(x,z)&&!inPit(x,z)?groundY(x,z):null);
 scenery.dress();settle();
}
const artReady=(async()=>{await null;if(new URLSearchParams(location.search).get('art')!=='off'){await assets.init();await assets.preload(assets.group('core'),p=>{const b=$('load');if(b)b.style.transform=`scaleX(${p})`});await closet.open();await closet.load([...Object.keys(CLS),...wearing()])}closet.opened=true;useArt();portraits();assets.ready=true;$('loading').hidden=true})();
const artOrTimeout=()=>assets.ready?null:Promise.race([artReady,new Promise(r=>setTimeout(r,6000))]);                      // never hold the game hostage to a slow download
setWorld(arenaWorld());
/* the marble, in src/marble/ */
const ball=new Ball(scene,R0),outfit=new Outfit(scene,ball,closet),hotStone=new HotStone({scene,groundY});
const wearing=()=>Object.keys(SLOTS).map(n=>worn(save,n)).filter(Boolean),lookNow=()=>({hat:worn(save,'hat'),gear:gearOf(Object.fromEntries(Object.keys(SLOTS).map(n=>[n,worn(save,n)]))),cls:save.cls,colour:CLS[save.cls].col});
const skillArt=new SkillArt({scene,picture:ball.skin});
const beam=new Beam({scene,groundY});
const MAX=roster.MOST,hordeArt=new HordeArt({scene,assets,shadow:blob,drawSpit:(sheet,time,facing)=>attackArt.drawSpit(sheet,time,facing)});

/* ---------- Input, in src/input/ ---------- */
const {stick}=steering;                                                                                            // where you push: sx right, sy up, -1 to 1
steering.connectSteering(canvas,{settings:tuning,isPlaying:()=>S.on,tapped:()=>useAbility(),flicked:(x,y)=>{boost(x,y)}});

/* ---------- Sound ---------- */
connectSound(assets);
function pickMusic(){ // called every frame; only a change does anything
 playMusic(musicFor({isOver:S.dead,isPlaying:S.on,isFight:!!S.boss||race.isRacing()||den.isInside(),view:scenery.backdrop.id}),S.on&&(cards.isChoosing()||pause.isResting()||!$('tune').hidden));
}

/* ---------- Game state ---------- */
/** @type {import('../types/run').Run} */
const S={gold:0,dead:false,won:0,slow:0,dbl:0,boss:null,bosses:0,max:5,quakeT:0,mode:'dungeon',xp:0,lvl:1,floor:0,sx:0,sz:0,on:false,hp:5,ko:0,wave:0,combo:0,best:0,comboT:0,safe:0,time:0,stop:0,shake:0,queue:0,spawnT:0,gap:0};
/** @type {import('../types/run').Marble} */
const M={x:0,y:4,z:0,vx:0,vy:0,vz:0,air:false,fall:0};
const speed=()=>Math.hypot(M.vx,M.vy,M.vz);
const immune=()=>S.safe>0||ability.isShielded()||powerups.isRushing()||!$('tune').hidden;

const racing=()=>race.isRacing()?race.smashedOf(S.ko):null;
function hud(){
 const run=racing();
 showBoard({hasFloors:S.mode==='dungeon',floor:S.floor,level:S.lvl,wave:S.wave,race:run?{time:race.timeNow()}:undefined,arenaWave:den.isInside()?den.waveNow():undefined},{hp:S.hp,max:S.max,smashed:run?`${run.smashed} of ${run.count}`:S.ko});
}
function place(){outfit.moved();const inside=level.hasRooms(),x=inside?S.sx:0,z=inside?S.sz:0;Object.assign(M,{x,y:(inside?ground(x,z).h:0)+6,z,vx:0,vy:0,vz:0,fall:0,air:true});minis.moveTo(x,z);hotStone.clear();S.safe=2}
function wave(){S.wave++;S.queue=Math.min(MAX-60,Math.round(tuning.horde+(S.wave-1)*12));S.spawnT=0;say('Wave '+S.wave,1.3);hud()}
/* ---------- The arena behind the door ---------- */
/* Waves until you leave or drop. After each wave the way out opens, and it stays open until you smash something or get hurt.
   src/den/ keeps the visit; here is what it does to the rest of the game. The floor you came from is put back exactly as it was. */
const keepAll=()=>({enemies:roster.keep(),pickups:keepPickups(),graves:graves.keepGraves(),slime:slime.keepSlime()}),sweep=()=>{fires.resetFires();shots.resetShots();clearPickups();powerups.stopEffects();clearFloor();S.slow=S.dbl=S.combo=0;resetPaths()};
function enterDen(){
 assets.preload(['sprite.deep','sprite.bosses','sprite.traits']);
 den.enter({hp:S.hp,world:level.bookmark(),...keepAll()});roster.clear();sweep();setWorld(denWorld(S.floor));
 S.sx=0;S.sz=12;S.hp=S.max;place();view.jumpTo(M.x,M.y-6,M.z);powerups.waitForNext(8);hud();say('The arena! Survive the waves',2);sfx('roar',.6,1.2)||thump(70,.7,.6);haptic('HEAVY');
}
function denWave(n){
 const plan=planWave({wave:n,floor:S.floor,depth:deep()});say('Wave '+n,1.3);hud();
 if(plan.boss){const e=spawnBoss(level.exitRoom()),{x,z}=bossSpot(M);e.x=x;e.z=z;e.y=ground(x,z).h;e.awake=true}   // every tenth wave
 return plan;
}
function denSpawn(kind){
 const at=landingSpot(M);if(!at)return;const k=kind(),e=newEnemy(at.x,at.z,k==='grunt'&&roster.all().length%9===8,0,k);e.awake=true;level.enemyJoined(0);
}
const denHole=open=>{if(!den.setWayOut(open))return;open?scenery.hatch.open():scenery.hatch.shut();say(open?'The exit\'s open. Stay if you dare!':'The exit slammed shut!',open?2.6:1);(open?sfx('hatch',.9,1,.25):sfx('hatchshut',.9))||thump(330,.35,.5)};
const commit=()=>{if(den.isInside()&&!M.fall){den.commit();if(den.isWayOutOpen())denHole(false)}};                      // you smashed something or got hurt: no leaving until the next wave is done
function denClear(){
 const {wave:n,boss,won}=den.winWave(),pay=goldOf(boss);gain(pay);const prize=boss?wardrobe.award('arena10').join(' and '):'';if(prize)den.winTrophy(prize);fires.resetFires();graves.resetGraves();attacks.resetAttacks();
 say(prize?`You won the ${prize.toLowerCase()}!`:`Wave ${n} cleared: ${inWords(won)}, +${pay} gold`,prize?2.8:1.8);sfx('level',.5)||thump(520,.3,.4);
}
const denDoes={openWayOut:()=>denHole(true),startWave:denWave,land:denSpawn,clearWave:denClear};
function leaveDen(alive){
 const {title,button,say:words}=cardFor(den.endVisit(!!alive));S.combo=0;S.boss=null;(alive?sfx('level',.6):sfx('over',.5))||thump(alive?700:90,.4,.4);haptic('HEAVY');
 showPick(title,[cards.starCard('denGo',alive?'#ffc531':'#8d8aa6',{name:button,say:words,go:denDone})]);
}
function denDone(){
 const {back:b,keep}=den.leave();cards.closeCards();sweep();roster.restore(b.enemies);restorePickups(b.pickups);graves.restoreGraves(b.graves);slime.restoreSlime(b.slime);
 level.enterWorld(b.world);level.useDoor();const g=level.door();setWorld(b.world);S.sx=g.x+(g.left?3:0);S.sz=g.z+(g.left?0:3);place();M.y-=4.5;M[g.left?'vx':'vz']=9;view.jumpTo(M.x,M.y,M.z);S.shake=.6;sfx('boom',.5,.8)||thump(60,.5,.35);
 S.hp=Math.min(S.max,b.hp+keep.filter(k=>k==='heart').length);let up=0,due=0;
 for(const k of keep){if(k==='xp')S.xp+=10+2*S.floor;if(k==='relic'&&unowned().length>due)due++;else if(k==='relic'||k==='level')S.xp+=xpNeed()+7*up++}    // levels open their cards as soon as you are back
 hud();const next=()=>{if(due-->0)openRelics('Arena prize! Take one relic.',next)};next();
}
/* the run after a boss: scarecrows stand like bowling pins, and even a slow hit knocks one over */
function bonus(seed=0){ // a seed gives everyone the same track and the same scarecrows
 setWorld(seed?seeded(seed,()=>slopeWorld(S.floor)):slopeWorld(S.floor));roster.clear();fires.resetFires();shots.resetShots();clearPickups();powerups.stopEffects();clearFloor();resetPaths();S.slow=S.dbl=S.combo=0;scenery.hatch.open();
 const track=level.stretches();S.sx=track[0].x;S.sz=track[0].z;place();view.jumpTo(M.x,M.y-6,M.z);
 const stand=()=>standScarecrows((x,z,big,id)=>newEnemy(x,z,big,id,'grunt',true));if(seed)seeded(seed+1,stand);else stand();
 race.startRace({length:track.reduce((a,g)=>a+g.L,0),count:roster.all().length,smashed:S.ko});resetPads();
 boosting.refill();coins.layCoins(groundY);say('Downhill! Combos cut your time',2.4);hud();
}
/* ---------- The daily downhill: a mode of its own ---------- */
const dayArt=()=>assets.preload(['sprite.scarecrows','music.boss']);                                                         // the stone and the view load themselves
function playDaily(){const {floor,seed}=daily.openDay();S.floor=floor;lesson.end();bonus(seed);dayArt()}
function dayDone(run){const d=daily.writeDown(writableSave,{cls:save.cls,...run});gain(d.pay);tally({ko:S.ko,combo:S.best||0,isRace:true});store();return d}
function toMenu(){S.on=S.dead=false;cards.closeCards();race.resetRace();hideGame();hideMessage();opening.open();purse();sayMode()}
function finish(){
 const run=race.endRace(),{time:t,place:m}=run,at=race.medalTimes(),{name,col,prize,gold:pay}=medalOf(m),day=S.mode==='daily'&&dayDone(run);if(!day)gain(pay);sfx('level',.6)||thump(700,.3,.4);haptic('HEAVY');
 const {smashed,count}=race.smashedOf(S.ko),{pits,combos}=race.adjustments(),why=[`${smashed} of ${count} smashed`];if(combos)why.push(`Combos: -${combos}s`);if(pits)why.push(`Pits: +${pits}s`);
 const better=m<0?2:m-1,next=m?`${medalOf(better).name} was ${clock(at[better])}.`:'Best medal there is!';
 if(day)return showPick(`${name} run! ${clock(t)}`,[cards.starCard('dayGo',col,{name:'Go again',say:`${day.best} ${why.join('. ')}. ${next}${day.pay?` +${day.pay} gold.`:''}`,go:begin}),
  {id:'dayX',icon:medal('#5a4bb0',HOUSE),name:'Menu',say:`A new track in ${day.hoursLeft} hour${day.hoursLeft===1?'':'s'}. ${day.gold}`,go:toMenu}]);
 showPick(`${name} run! ${clock(t)}`,[cards.starCard('runGo',col,{name:m<0?'On to the next floor':`Claim ${prize}`,say:`+${pay} gold. ${why.join('. ')}. ${next}`,go:prizeFor})]);
}
function prizeFor(){
 const m=race.placeWon();cards.closeCards();
 if(m===0&&unowned().length)return openRelics('Gold! Take one relic.',descend);
 if((m===0||m===1)&&avail().length){S.lvl++;return openPick()}
 if(m>=0)S.hp=Math.min(S.max,S.hp+1);descend();
}
function begin(){startSound();hideRunGold();S.dead=false;boosting.refill();pause.resetPause();race.resetRace();den.resetVisit();clearTimeout(deadT);hideMessage();roster.clear();resetPickups();shots.resetShots();clearFloor();effects.resetSkills();ability.resetAbility();Object.assign(S,{gold:0,slow:0,dbl:0,boss:null,bosses:0,max:5,quakeT:0,floor:0,xp:0,lvl:1,on:true,hp:5,ko:0,wave:0,combo:0,best:0,comboT:0,time:0,stop:0,shake:0,queue:0,gap:0});ring.stop();cards.closeCards();dressBoard(S.mode==='dungeon'||S.mode==='daily');if(S.mode==='dungeon')descend();else if(S.mode==='daily')playDaily();else{setWorld(S.mode==='lab'?labWorld():arenaWorld());place();wave();if(level.isLab())assets.preload(['floor.mossy','back.ruins']).then(()=>{if(level.isLab())scenery.dressFloor()})}applyUps();tilt.recenter();opening.close();closeTree();showGame();try{navigator.wakeLock&&navigator.wakeLock.request('screen').catch(()=>{})}catch(e){}}
function over(){if(den.isInside())return leaveDen(false);if(spendSecondWind()){S.hp=Math.min(3,S.max);S.safe=3;hud();say('Second wind!',1.6);burst(M.x,M.y,M.z,9,3,'#ffc531');return}
 endRun(S.boss?'Flattened!':'Swarmed!');
}
function endRun(why,wait=1100){ // also how you quit: the points you earned are kept
 if(S.dead||!S.on)return;S.on=false;S.dead=true;finger.drop();haptic('HEAVY');sfx('over',.8);
 if(S.mode==='daily'){say(why,9);clearTimeout(deadT);deadT=setTimeout(()=>{if(S.dead)toMenu()},wait);return}                       // a race you stop counts for nothing, but its coins are yours
 const won=S.mode==='lab'?0:(S.mode==='dungeon'?(S.floor-1)*2:S.wave-1)+Math.floor(S.ko/40)+3*S.bosses;earnPoints(won);points();S.won=won;if(S.mode==='arena')gain(5*Math.max(0,S.wave-1));S.hat=S.mode==='dungeon'&&S.floor>1&&wardrobe.award('run_'+save.cls).join()||'';if(S.mode!=='lab')tally({ko:S.ko,combo:S.best||0,bosses:S.bosses,floor:S.mode==='dungeon'?S.floor:0});store();                      // a real run earns your class's hat, to wear with any class
 say(why,9,why!=='Run over');clearTimeout(deadT);deadT=setTimeout(()=>{if(!S.dead)return;S.dead=false;hideGame();hideMessage();openTree({reached:S.mode==='dungeon'?'Floor '+S.floor:'Wave '+S.wave,points:S.won,gold:S.gold,hat:S.hat})},wait);   // a slow-motion beat on the board, then straight to the tree
}
let deadT=0;
function spawn(){
 for(let t=0;t<30;t++){const x=rnd(-22,22),z=rnd(-22,22);if(Math.hypot(x-M.x,z-M.z)<11||inPit(x,z))continue;
  newEnemy(x,z,roster.all().length%9===8,-1);return}
}
/* Enemy stats. Health and armor grow with depth; your damage grows with speed, Heavy and level. */
const deep=()=>level.hasRooms()?S.floor+den.floorsDeeper():1,power=()=>(level.hasRooms()?1+.04*(S.lvl-1):1)*(relic.glass?1.6:1);
const newEnemy=(x,z,big,rm,kind='grunt',plain=false)=>addEnemy({x,z,big,rm,kind,plain},{depth:deep(),stage:game.stage()});
const hit=(e,dmg,vx,vy,vz,gen)=>damage.hit(e,dmg,{vx,vy,vz},gen,game),smash=(e,vx,vy,vz,gen)=>damage.smash(e,{vx,vy,vz},gen,game);

/* ---------- Dungeon play ---------- */
function descend(){
 boosting.refill();S.floor++;race.resetRace();den.resetVisit();for(const k of[0,1])assets.preload(assets.group('floor.'+(S.floor+k)));                                                             // next floor's art loads while you play this one
 const w=dungeonWorld(S.floor);setWorld(w,S.floor>1&&S.floor%3>0&&Math.random()<.5);roster.clear();fires.resetFires();clearPickups();clearFloor();S.slow=S.dbl=0;powerups.waitForNext(12);resetPaths();
 const rooms=level.rooms(),exit=level.exitRoom(),st=rooms[0];S.sx=st.cx;S.sz=st.cz;place();teach();view.jumpTo(M.x,M.y-6,M.z);
 for(const m of rooms)if(m!==st){const n=m===exit&&S.floor%3===0?0:(m===exit?16:11)+Math.min(14,S.floor*2);if(!n){spawnBoss(m);continue}
  const f=S.floor,put=(kind,k)=>{for(let i=0,t=0;i<k&&t<60;t++){const a=rnd(0,1)<.5?-1:1,b=rnd(0,1)<.5?-1:1,x=m.cx+a*(m.hx-rnd(4,6)),z=m.cz+b*(m.hz-rnd(4,6));if(nearPit(x,z,1.2)||roster.all().some(e=>Math.hypot(e.x-x,e.z-z)<2.5))continue;newEnemy(x,z,false,m.id,kind);level.enemyJoined(m.id);i++}};
  for(const k of pickSpecials(f))put(k,k==='spider'||k==='knight'&&f>6?2:1);
  if(f>=SHOOTERS.spit.stats.from)put('spit',1+(Math.random()*Math.min(3,(f-1)/2)|0));if(f>=SHOOTERS.turret.stats.from)put('turret',Math.random()*Math.min(3.5,1+f/3)|0);
  for(let i=0,t=0;i<n&&t<900&&roster.all().length<MAX-60;t++){const x=m.cx+rnd(2-m.hx,m.hx-2),z=m.cz+rnd(2-m.hz,m.hz-2);if(nearPit(x,z,.8))continue;newEnemy(x,z,i%Math.max(5,10-S.floor)===4,m.id);level.enemyJoined(m.id);i++}}
 const side=rooms.filter(m=>m!==st&&m!==exit).sort((a,b)=>b.depth-a.depth)[0];if(side)chests.addChest(side,false,M);          // a small chest in the deepest side room
 say('Floor '+S.floor,1.4);hud();
}
function nextStage(){if(!level.hasRooms())wave();else if(level.isSlope())descend()}                                                                               // dungeon picks come from levels, mid-floor
/* ---------- Gold ---------- */
/* Buys looks, never strength. It is yours the moment you touch it, whatever happens to the run after. */
function gain(n){if(S.mode==='lab'||!n)return;earnGold(n);S.gold+=n;showRunGold(S.gold);purse()}

const points=()=>opening.showPoints(save.pts,skills.canSpend(save));
const purse=()=>opening.showGold(save.gold,DEBUG);
const pickupArt=new PickupArt({scene,camera:cam,assets,shadow:blob,markers:/** @type {HTMLElement[]} */([...document.querySelectorAll('.far')])}),chestArt=new ChestArt({scene,camera:cam,assets,shadow:blob});
/* XP gems and levels. The pling climbs a five-note scale as the bar fills. */
const PLING=[1,1.122,1.26,1.498,1.682,2,2.245,2.52,2.997,3.364].map(n=>n*.7);
const xpNeed=()=>15+7*(S.lvl-1);
const coinCaught=chime=>{if(S.mode!=='daily'||daily.countCoin(writableSave))gain(1);sfx('coin',.3,.85+chime*.05)||thump(900+chime*60,.08,.09)};
function gemCaught(){
 S.xp+=relic.greed?2:1;ability.hurry(.12*skill.recharge);if(effects.countGem(M)){powerups.rushFor(1.6);say('Collapse!')}
 sfx('orb',.2,PLING[Math.min(9,S.xp/xpNeed()*10|0)])||thump(500+Math.min(S.xp/xpNeed(),1)*500,.1,.09);
}
function stepXp(dt){
 coins.stepCoins(dt,game,coinCaught);gems.stepGems(dt,game,gemCaught);
 showXp(S.xp/xpNeed());
 if(S.xp>=xpNeed()&&!M.fall){S.xp-=xpNeed();S.lvl++;if(S.lvl%2===0||S.floor<4)S.hp=Math.min(S.max,S.hp+1); // heal every level early on, then every other
  hud();sfx('level',.6)||thump(700,.3,.4);if(avail().length)openPick();else say('Level '+S.lvl)}
}

const openExit=()=>{level.openExit();scenery.hatch.open();say('The way down is open',1.8);sfx('hatch',.9,1,.25)||thump(330,.35,.5)};                       // a beat after the smash that did it, so you hear it
function roomCleared(m){
 const last=m.id===level.exitRoom().id;S.hp=Math.min(S.max,S.hp+(last?1:0));hud();chests.unlock(m.id);
 if(last){if(S.floor%3)openExit();else{chests.addChest(m,true,M);say('Take the chest',1.8);sfx('pickup',.5,.8)||thump(330,.35,.5)}}                    // on boss floors the relic opens the hole
 else{const door=level.door()?.id===m.id&&!level.isDoorUsed();say(door?'A door opens':'Room cleared',1.4);if(door)sfx('gate',.9,1,.25)||thump(220,.5,.4);powerups.rewardRoom(m,S.hp<S.max)}
}
/* ---------- Chests and relics ---------- */
let relicThen=openExit;
function openRelics(title='Boss chest! Take one relic.',then=openExit){relicThen=then;
 const left=pickThree();
 if(!left.length)return then();
 showPick(title,left.map(k=>({id:'re-'+k,icon:relicIcon(k),name:RELIC[k].name,say:RELIC[k].say,go:()=>takeRelic(k)})));
}
function takeRelic(k){addRelic(k);cards.closeCards();S.safe=Math.max(S.safe,2);applyUps();S.hp=Math.min(S.hp,S.max);hud();sfx('level',.5)||thump(520,.3,.4);relicThen()}
const shotproof=()=>relic.comet&&speed()>=tuning.top*.82;
function chestOpened(c){
 S.shake=.4;haptic('MEDIUM');sfx('chest',.6)||thump(560,.35,.3);if(c.gold)return openRelics();
 const at={x:c.x,y:c.y+1.2,z:c.z};say('Treasure!');coins.spill(at,8,6);gems.burstOfGems(at,{count:10+S.floor*2,out:[2,6],up:[6,11]});S.hp=Math.min(S.max,S.hp+1);hud();
}
/* ---------- Bosses: every third floor, one trait from each list. Each trait has its own part on the body and its own warning ---------- */
function spawnBoss(m,b=rollBoss()){
 const e=makeBoss(newEnemy(m.cx-4,m.cz-4,true,m.id,'boss',true),b,m,den.isInside()?Math.max(2,S.floor/3):S.floor/3);level.enemyJoined(m.id);return e;
}
function slam(x,z,rad){S.shake=.7;haptic('HEAVY');sfx('slam',.7)||thump(55,.7,.35);ring.start({x,y:groundY(x,z)+.3,z},rad,'#f0364f');if(Math.hypot(M.x-x,M.z-z)<rad+R*.3&&M.y-R<groundY(x,z)+1.2&&!immune()&&!M.fall)hurt()}
function meetBoss(e){S.boss=e;S.hp=Math.min(S.max,S.hp+2);hud();say(bossName(e.b),2.6);sfx('roar',.9)||thump(70,.7,.8)}
function bossDown(e){
 const at={x:e.x,y:e.y+1.5,z:e.z};coins.spill(at,e.s<3?6:20,7);
 if(!den.isInside())gems.burstOfGems(at,{count:e.s<3?8:18,out:[2,7],up:[6,12]});
 S.shake=1;S.stop=.12;sfx('boom',1,.7)||thump(50,.8,.7);
 if(e.b.twist==='split'&&!e.half){say('It split!');for(const a of[-1,1]){const c=spawnBoss(e.m,{...e.b});makeHalf(c,e,a);S.boss=c}return}
 const left=roster.all().filter(o=>o!==e&&o.kind==='boss'&&!o.mode);if(left.length){S.boss=left[0];return}
 S.boss=null;S.bosses++;attacks.resetAttacks();for(const o of[...roster.all()])if(o!==e&&!o.mode&&o.rm===e.rm)smash(o,rnd(-5,5),9,rnd(-5,5),9);                         // its helpers go with it
 say('Boss smashed!',2);
}
const bossArt=new BossArt({scene,assets,shadow:blob});
function drawBoss(){
 bossArt.draw(/** @type {any[]} */(S.on||S.dead?roster.all().filter(e=>e.kind==='boss'):[]),{time:S.time,frozen:powerups.isFrozen(),facing:cam.quaternion});if(S.on||S.dead)drawBossBar(S.boss);
}
function stepDungeon(dt){
 const id=roomAt(M.x,M.z);
 if(id>=0&&level.wakeRoom(id)&&!race.isRacing())for(const e of roster.all())if(e.rm===id)e.awake=true;
 if(!M.air&&!M.fall&&!nearPit(M.x,M.z,3)&&isFloor(M.x,M.z)){S.sx=M.x;S.sz=M.z}
 stepPaths(dt,M.x,M.z);
}
function stepDoor(){ // roll into it on purpose: a bounce off the wall isn't enough
 if(!level.isDoorOpen()||M.fall)return;const d=level.door(),q=d.left?M.x-d.x:M.z-d.z,l=d.left?M.z-d.z:M.x-d.x,push=d.left?stick.sy-stick.sx:stick.sx+stick.sy;
 if(q<R+.35&&Math.abs(l)<1.6&&push>.35&&M.y<d.y+3)enterDen();
}
/* What a smash means for you; what it does to the enemies is in src/enemies/damage.js */
function reward(e,gen){
 if(relic.thirst&&(S.ko+1)%30===0){S.hp=Math.min(S.max,S.hp+1)}
 if(gen<9){ // your own hits, and the bodies they knock over, but not fire or blasts
  fillBoost();
  if(skill.embers&&Math.random()<.3*skill.embers)fires.light(e.x,e.z,1.8);
  const v=Math.hypot(M.vx,M.vz);if(skill.plow&&v>1&&v<tuning.top*1.35){const k=1+.45*skill.plow/v;M.vx*=k;M.vz*=k}}
 if(level.hasRooms()&&!race.isRacing()&&!den.isInside()&&!e.raised&&!inPit(e.x,e.z)){gems.dropGems(e);if(e.kind!=='boss'&&(e.big||e.el))coins.spill({x:e.x,y:e.y+.6,z:e.z},2)}                                                                      // raised bones give nothing, so they can't be farmed
}
function score(e){
 S.ko++;S.combo++;S.comboT=1.3;S.best=Math.max(S.best,S.combo);
 sfx(e.big?'big':e.sk?'bones':'hit',e.big?.8:.5,(e.big?.95:.92)+Math.min(S.combo,24)*.02+rnd(-.04,.04))||thump(150+Math.min(S.combo,24)*16,.28);if(race.countCombo(S.combo)){say(S.combo+' combo! -1 second')}else if(S.combo>=5&&S.combo%5===0)say(S.combo+' combo');
 S.shake=Math.min(.7,S.shake+(e.big?.35:.1));if(e.big)S.stop=.05;hud();haptic(e.big?'MEDIUM':'LIGHT');
}
function hurt(){
 if(immune()||!S.on||race.isRacing())return;
 S.hp--;S.safe=1.6;commit();S.shake=.8;haptic('HEAVY');sfx('hurt',.9)||thump(90,.5,.35);hud();
 for(const e of roster.all())if(!e.mode){const dx=e.x-M.x,dz=e.z-M.z,d=Math.hypot(dx,dz)||1;if(d<7){e.kx=dx/d*20;e.kz=dz/d*20}}  // shove the crowd back so you can get rolling
 if(S.hp<=0)over();
}

/* ---------- Skills ---------- */
const avail=()=>skills.offers(save);
function applyUps(){
 R=R0*(1+.14*skill.heavy);ball.resize(R);
 minis.matchSkill(M);
 S.max=5+skill.tough-(relic.glass?2:0);ability.matchSkill();
 pause.listFound();hud();
}
function openPick(){
 if(!avail().length)return nextStage();
 showPick(S.mode==='dungeon'?`Level ${S.lvl}! Pick one.`:`Wave ${S.wave} cleared. Pick one.`,skills.pickThree(save).map(k=>({id:'up-'+k,icon:skillIcon(k),name:UP[k].name+(skill[k]?' '+(skill[k]+1):''),say:UP[k].say[Math.min(skill[k],UP[k].say.length-1)],go:()=>choose(k)})));
}
const showPick=(title,list)=>{finger.drop();cards.showCards(title,list)};
function choose(k){skills.raise(k);if(k==='tough')S.hp++;if(k==='twin')ability.addCharge();cards.closeCards();S.safe=Math.max(S.safe,2);applyUps();sfx('pickup',.5)||thump(420,.25,.25);nextStage()}
/* throw (or just shove) everyone in a circle */
function burst(x,y,z,rad,kill,col,dmg=3){ring.start({x,y,z},rad,col);S.shake=Math.max(S.shake,.6);
 damage.blast({x,z},{radius:rad,kill,damage:dmg},game)}
/* ---------- Classes: one tap ability each, on a cooldown ---------- */
const classArt=new ClassArt(scene);
function useAbility(){
 if(sling.letFly())return false;
 if(!S.on||cards.isChoosing()||M.fall||!ability.charges())return false;
 if(relic.clock)S.slow=2;return classes.useAbility(save.cls,!!relic.echo,game);
}
function setClass(k){if(!CLS[k])k='archer';chooseClass(k);ball.paint(CLS[k].col);dressAbility(k);opening.showClass(k);sayMode()}
connectAbility({use:useAbility,isPlaying:()=>S.on});
function portraits(){try{drawPortraits({closet,skin:ball.skin,radius:R0,paint:colour=>ball.paint(colour),show:opening.showPortrait})}catch(e){}ball.paint(CLS[save.cls]?CLS[save.cls].col:CLS.archer.col)} // the icons stay if this fails

/* ---------- Menus: in src/menus/ ---------- */
connectTree(writableSave,{store,bought(){points();sfx('level',.5)||thump(620,.3,.3)},play:()=>begin(),closed(){if(!S.on)opening.open()}});
const wardrobe=new Wardrobe({closet,save:writableSave,store,classes:CLS,skin:ball.skin,changed(){},bought(){purse();sfx('level',.6)||thump(620,.3,.3);haptic('MEDIUM')}});$('sheetGo').onclick=()=>wardrobe.open();$('shopGo').onclick=()=>wardrobe.open(true);
async function wipeAll(){forgetTuning();await wipe();location.reload()}
if(DEBUG)opening.connectDebug({giveGold(){earnGold(1000);store();purse()},wipe:wipeAll});

/* ---------- Enemy attacks: always marked on the ground first ---------- */
/* Whatever enemies threw, laid or left on the floor */
const clearFloor=()=>{attacks.resetAttacks();bombs.resetBombs();slime.resetSlime();graves.resetGraves()};
/* What attacks may ask about you and do to you. The radius is read each time: the Heavy skill makes the marble bigger. */
const target={marble:M,get radius(){return R},groundY,isLow:(x,z,h)=>M.y-R<groundY(x,z)+h,canHurt:()=>!immune()&&!M.fall,isShotproof:shotproof,isShielded:()=>ability.isShielded(),hurt:()=>{hurt();return S.on},
 onSplash:()=>{sfx('spit',.35,.6)||thump(110,.2,.15)},onReflect:()=>{sfx('wall',.6,1.6)||thump(900,.2,.08)},
 hitEnemy:s=>{const e=roster.all().find(o=>!o.mode&&!o.gone&&Math.hypot(o.x-s.x,o.z-s.z)<.4+.46*o.s);if(e)hit(e,3,s.vx*.5,5,s.vz*.5,1);return !!e},
 onExplode:b=>{if(b.own){ring.start({x:b.x,y:b.y+.3,z:b.z},b.r,'#ff9d00')}else burst(b.x,b.y,b.z,b.r,b.r,'#ff9d00',3);sfx('boom',.7,1.1)||thump(60,.5,.35)}};
function stepFoe(dt){if(powerups.isFrozen())return;if(S.slow>0)dt*=.5;if(attacks.stepAttacks(dt,target))bombs.stepBombs(dt,target)}
const attackArt=new AttackArt({scene,groundY});

/* ---------- What enemies may ask about the game and do in it. Their thinking is in src/enemies/kinds/ and boss/ ---------- */
/** @type {import('../types/looks').Looks} */
const looks={shake:(by,most)=>{S.shake=Math.min(most,S.shake+by)},shakeTo:much=>{S.shake=much},shakeAtLeast:much=>{S.shake=Math.max(S.shake,much)},say};
const EFFECTS={...enemyFeel(looks),...abilityFeel(looks),...trackFeel(looks)};
const game={marble:M,time:()=>S.time,isSlowed:()=>S.slow>0,isFrozen:powerups.isFrozen,depth:deep,enemies:()=>roster.all(),groundY,effect:k=>{EFFECTS[k]()},trample:(e,o)=>{hit(o,2.5,e.ax*13,6,e.az*13,2)},
 pound:(e,r)=>{sfx('hit',.5,.7)||thump(90,.35,.2);S.shake=Math.min(.6,S.shake+.12);if(Math.hypot(M.x-e.x,M.z-e.z)<r+R*.4&&M.y-R<e.y+1&&!immune()&&!M.fall)hurt()},
 meetBoss,slam,pull:(vx,vz)=>{if(!M.fall&&!ability.isShielded()){M.vx+=vx;M.vz+=vz}},addHelper:(x,z,rm)=>{newEnemy(x,z,false,rm,'grunt',true).awake=true;level.enemyJoined(rm)},
 you:{get radius(){return R},get smashSpeed(){return tuning.smash},get topSpeed(){return tuning.top},get heavy(){return skill.heavy},get power(){return skill.power}},isOn:()=>S.on,isShielded:()=>ability.isShielded(),isRushing:powerups.isRushing,isSafe:()=>S.safe>0,isImmune:immune,isRacing:()=>race.isRacing(),
 speed,isFast:()=>speed()>=tuning.top*.72,power,enemySpeed:()=>tuning.espeed,stage:()=>level.hasRooms()?S.floor:S.wave,isWayOutOpen:()=>den.isWayOutOpen(),hurt,push:()=>({x:stick.sx-stick.sy,z:-stick.sx-stick.sy}),burst:({x,y,z},{radius,kill,damage:d,colour})=>burst(x,y,z,radius,kill,colour,d),useDoubles:()=>{const k=(S.dbl>0?2:1)*(relic.feather&&M.air?2:1);S.dbl=0;return k},
 clang:(e,p,isHard)=>showHit(bits,e,{x:M.x,z:M.z,radius:R,isHard}),breakUp:(e,p,gen)=>{if(!e.fell){commit();showBreak(bits,e,M,p,gen)}},reward,score,roomEmpty:id=>{if(!race.isRacing()&&!den.isInside())roomCleared(level.rooms()[id])},
 bossDown,dropHeart:(x,z)=>{powerups.putDown('heart',{x,y:groundY(x,z),z},20)}};
/* The snake's slime saps your speed. */
function stepSlime(dt){
 if(!powerups.isFrozen()&&slime.stepSlime(dt,M.x,M.z)&&!M.air&&!M.fall&&!(powerups.isRushing())&&!(ability.isShielded())){const k=Math.exp(-2.6*dt);M.vx*=k;M.vz*=k}
}
/* What a caller raises stands up. */
function stepGraves(dt){
 graves.ageGraves(dt);if(powerups.isFrozen())return;
 for(const r of graves.stepRises(dt)){if(roster.all().length>=MAX-4||!isFloor(r.x,r.z))continue;
  const c=newEnemy(r.x,r.z,false,r.rm,'grunt',true);c.sk=true;c.raised=r.by;c.awake=true;c.hp=c.mhp*=.6;level.enemyJoined(r.rm)}
}
const traceArt=new TraceArt({scene,groundY});

/* ---------- Power-ups: they pull you across the arena. Where they lie and how long they last is in src/pickups/powerups.js ---------- */
const ring=new ShockRing(scene);
const powerColour=new THREE.Color();
const bringPowerup=kind=>{if(powerups.appear(M,{isLow:S.hp<4,kind}))thump(520,.12,.2)};
function take(k){
 const {say:name,glow}=powerups.POWERUPS[k];
 if(bits){bits.power=1;const c=powerColour.set(glow).clone();bits.sparks(12,M.x,M.y,M.z,0,0,0,c);bits.flash(M.x,M.y+.4,M.z,2,c)}
 say(name);sfx('pickup',.6)||thump(620,.3,.3);
 powerups.start(k);if(k==='heart'){S.hp=Math.min(S.max,S.hp+1);hud()}
 if(k==='blast')burst(M.x,M.y,M.z,9,9,'#ff7a1a',4+.5*deep());attacks.clearNear(M.x,M.z,9);
}
const powerupDoes={bringOne:()=>bringPowerup(),take};
/* ---------- Marble (src/marble/roll.js): what its rolling means for the game ---------- */
const feel=new Feel({bits:()=>bits,sfx,thump,haptic,shake:looks.shake,say});
function fellThrough(pit){
 if(pit.exit){if(race.isRacing())return finish();if(den.isInside())return leaveDen(true);S.hp=Math.min(S.max,S.hp+1);hud();return S.floor%3?descend():bonus()}
 if(race.isRacing()){race.hitPit();[S.sx,S.sz]=pit.out;say('Pit! +2 seconds');return place()}
 place();if(!$('tune').hidden)return;S.hp--;commit();S.shake=.6;say('Mind the pit');hud();if(S.hp<=0)over();
}
const rolling={get radius(){return R},push:stick,settings:tuning,time:()=>S.time,groundY,feel,doing:{fellThrough,lost:place,
 landedHard(){if(skill.quake&&S.quakeT<=0){S.quakeT=.5;burst(M.x,M.y,M.z,7,5,'#2447e0')}},flickedAway(){if(S.comboT>0)S.comboT=1.3},readyDouble(){S.dbl=2.5}}};

/* ---------- Horde ---------- */
/* ---------- Frame ---------- */
let acc=0;
// The arena's waves: spawn what is still to come, and a second after the last one falls, offer a skill. True: stop here, the player is picking.
function stepWave(dt){
 if(S.queue>0){
  S.spawnT-=dt;
  while(S.spawnT<=0&&S.queue>0){spawn();S.queue--;S.spawnT+=.04}
  return false;
 }
 if(roster.all().some(e=>!e.mode))return false;
 S.gap+=dt;
 if(S.gap<=1)return false;
 S.gap=0;S.hp=Math.min(S.max,S.hp+1);hud();openPick();
 return cards.isChoosing();
}
function update(dt){
 if(cards.isChoosing()||pause.isResting())return;
 steering.stepSteering(dt);stepMessage(dt);
 S.shake=Math.max(0,S.shake-dt*2.2);
 if(S.stop>0){S.stop-=dt;return}
 bits?.step(dt);
 if(level.isLab()&&S.hp<3){S.hp=S.max;hud()}                                                                            // the test room never ends a run
 if(S.on){S.time+=dt;S.safe=Math.max(0,S.safe-dt);if(S.comboT>0&&(S.comboT-=dt)<=0)S.combo=0;
  if(!level.hasRooms()&&stepWave(dt))return;
  acc+=dt;while(acc>=1/120&&S.on&&!cards.isChoosing()){acc-=1/120;stepRoll(M,1/120,rolling)}if(cards.isChoosing())return;if(level.hasRooms()){stepDungeon(dt);if(race.isRacing()&&race.stepRace(dt,M))stepPads(dt,game);if(den.isInside())den.stepVisit(dt,M,denDoes);else stepDoor();if(!level.hasRooms())return;stepXp(dt);if(cards.isChoosing())return;chests.stepChests(dt,game,chestOpened);if(cards.isChoosing())return}}
 if(S.on){S.quakeT-=dt;effects.stepSkills(dt,game);S.slow=Math.max(0,S.slow-dt);S.dbl=Math.max(0,S.dbl-dt);classes.stepClass(dt,save.cls,game);stepFoe(dt);stepSlime(dt);stepGraves(dt);powerups.stepPowerups(dt,game,powerupDoes)}
 stepCrowd(dt,game);
 ball.roll(M,R,dt);
 hotStone.lay(M,{radius:R,time:S.time,isFast:S.on&&!M.fall&&speed()>=tuning.smash});
}
let fps=60;

function render(){
 if(!$('tune').hidden)$('sensor').textContent=`${Math.round(fps)} frames a second. ${tilt.report()}`;
 if(race.isRacing())showClock(race.timeNow());
 if(DEBUG&&S.on)drawSpiritLevel(tuning);beam.draw(M,{push:steering.wanted(),radius:R,size:R/R0,isFast:speed()>=tuning.smash,isShown:S.on&&!M.fall});
 ball.moveTo(M.x,M.y,M.z);outfit.draw(M,lookNow(),{time:S.time,size:R/R0,glow:ball.glow});scenery.shadows.begin();view.moveLamp(M);scenery.draw({time:S.time,marble:{x:M.x,y:M.y,z:M.z,radius:R},push:stick,camera:cam,isExitLit:den.isWayOutOpen(),calm});drawTerrain();drawLesson();const blink=S.safe>0&&S.hp<S.max&&Math.floor(S.safe*10)%2===1;
 const sp=speed(),hot=sp>=tuning.smash;ball.glow=glowOf({time:S.time,isRushing:powerups.isRushing(),isBlinking:blink,isFast:hot});
 hotStone.draw(S.time,scenery.stonePicture);
 skillArt.draw(S.time);pickupArt.draw(S.time,S.on);ring.draw(1/60);drawTimers();drawRunGold(1/60);bits?.draw(cam.quaternion);classArt.draw(M,R);drawAbility(save.cls);attackArt.draw({enemies:roster.all(),time:S.time,painted:!!hordeArt.sheets.extras});traceArt.draw(roster.all(),S.time);chestArt.draw(S.time,S.on||S.dead);drawBoss();if(S.on)drawMap(M,scenery.hatch.isShut);
 hordeArt.draw(roster.all(),{time:S.time,frozen:powerups.isFrozen(),marble:M,facing:cam.quaternion});scenery.shadows.end();
 view.follow(M,{ground:M.fall?M.pit.y:groundY(M.x,M.z),speed:sp,isRacing:race.isRacing(),shake:calm?0:S.shake*.5});
 drawHalo();drawSpeedBar({speed:sp,top:tuning.top,smash:tuning.smash,boost:boosting.howFull(),hasBoost:boosting.isReady()});
 scenery.backdrop.slide(cam,view.middle,view.distance);pickMusic();view.draw();
}
/* a crowd to look at behind the title */
for(let i=0;i<46;i++){const a=i*2.4,r=2.6+Math.sqrt(i)*1.15,x=Math.cos(a)*r,z=Math.sin(a)*r;roster.add(/** @type {any} a figure for the title page, with only what drawing needs */({kind:'grunt',x,z,rm:-1,awake:true,y:ground(x,z).h,vx:0,vy:0,vz:0,kx:0,kz:0,s:i%9===8?1.7:1,big:i%9===8,mode:0,t:1,gen:0,sp:0,ph:i,face:Math.atan2(-x,-z),spin:0,c:i%9===8?BIG:GRUNTS[i%3]}))}
M.y=2.6+R;let prev=0;
function loop(t){const dt=Math.min(.033,(t-prev)/1000||0);if(t>prev)fps+=(1000/(t-prev)-fps)*.03;prev=t;if(!window.__manual){if(S.dead){S.time+=dt*.25;stepCrowd(dt*.25,game)}else if(S.on)update(dt);else S.time+=dt;render()}requestAnimationFrame(loop)}
requestAnimationFrame(loop);
window.proto={dayBook:n=>daily.bookOf(writableSave,n),dayNow:daily.dayNow,seeded,get race(){return race.forTests.race},get den(){return den.forTests.visit},chip:(x,z,nx,nz,v)=>feel.chip({x,y:M.y,z},{nx,nz},v),tank:boosting.forTests.tank,get crowS(){return hordeArt.sheets.crows},roomCleared,denHole,get extraS(){return hordeArt.sheets.extras},capM:hordeArt.plain.helmets,foeM:attackArt.shots,lid:scenery.hatch.meshes.lid,hatG:outfit.groups.head,upG:outfit.groups.middle,get les(){return lesson.pictures},boost,halo:halo.mesh,closet,gear:outfit.gear,wardrobe,worn,endRun,coins:coins.forTests,gain,spill:(x,y,z,n,v)=>coins.spill({x,y,z},n,v),heat:hotStone.mesh,labWorld,dungeonWorld,mudAt,iceAt,useAbility,get held(){return sling.isNear()?{on:sling.isHeld()}:null},get WORLD(){return level.forTests.WORLD},rest:pause.rest,paused:pause.forTests,choice:cards.forTests,gate:scenery.gate,shaft:scenery.hatch.meshes.light,enterDen,leaveDen,denDone,doorOpen:level.isDoorOpen,commit,prizeAt,slopeWorld,bonus,finish,medalTimes:race.medalTimes,along,get snd(){return playing.forTests.sound},get hordeS(){return hordeArt.sheets.horde??null},get rangeS(){return hordeArt.sheets.shooters},get kerb(){return scenery.meshes.walls},get PILLARS(){return level.forTests.PILLARS},get posts(){return scenery.columns.posts},torchM:scenery.torches.cards,get specialS(){return hordeArt.sheets.specials},SPECIALS,pickSpecials,slime:slime.forTests,...graves.forTests,get bossS(){return bossArt.sheet},get partS(){return bossArt.parts},scene,cam,get chestS(){return chestArt.sheet},get pickS(){return pickupArt.sheet},get bits(){return bits},glowM:pickupArt.glow,hats:outfit.rack,get floorId(){return scenery.stoneId},ren,assets,artReady,useArt,crowd:hordeArt.plain.grunt,landMat:scenery.meshes.floor.material,get props(){return scenery.braziers.mesh},RL:relics.forTests,RELIC,BT:TRAITS,chests:chests.forTests,rollBoss,spawnBoss,bossName,takeRelic,addChest:(m,gold)=>chests.addChest(m,gold,M),hurt,get cards(){return cards.forTests.cards},autoPick(){const c=cards.forTests.cards;c[Math.random()*c.length|0].go()},foe:attacks.forTests,booms:bombs.forTests,hit,newEnemy,SAVE:writableSave,CLS,BR,avail,owned:k=>skills.isOwned(save,k),canBuy:k=>skills.canBuy(save,k),setClass,shots:shots.forTests,ability:ability.forTests,closeLoop:()=>fires.closeLoop(game),flame:fires.light,over,orbs:gems.forTests,collapse:effects.forTests,xpNeed,get D(){return level.forTests.D},get PITS(){return level.forTests.PITS},get N(){return level.forTests.N},get F(){return level.forTests.F},get H(){return level.forTests.H},isFloor,ground,roomAt,nearPit,setWorld,arenaWorld,denWorld,KEEP,descend,setMode,drops:powerups.forTests.lying,powerTimers:powerups.forTests.timers,take,addDrop:bringPowerup,LV:skills.forTests,UP,minis:minis.forTests,fires:fires.forTests,choose,applyUps,begin,nextWave:wave,beam:beam.mesh,DEBUG,S,M,T:tuningPanel.forTests.values,inp:Object.defineProperty(steering.forTests.input,'keys',{get:()=>keys.forTests.held,set(held){keys.forTests.held=held}}),update,render,onTilt:steering.tilted,recenter:tilt.recenter,get E(){return roster.forTests.list}};

/* ---------- Starting, and asking for the tilt sensor ---------- */
/* One Play button. We ask for the sensor and use it if it's there; if not, the game starts anyway and dragging or keys steer. */
let busy=false;
$('play').onclick=async()=>{
 if(busy)return;busy=true;startSound();
 /** @type {boolean | string} */
 let got=false;
 try{got=await findTilt({said:steering.tilted,note:opening.note})}catch(e){}
 if(typeof got==='string'){busy=false;return opening.note(got)}
 const w=artOrTimeout();if(w)await w;steering.setTilting(!!got);opening.clearNote();busy=false;begin();
 if(!got)setTimeout(()=>{if(S.on&&!steering.isTilting())say(navigator.maxTouchPoints?'Drag to steer':'Arrow keys to steer',2)},1500);
};
const sayMode=()=>opening.showMode(S.mode,S.mode==='daily'?daily.bookOf(writableSave).best[save.cls]:0);
function setMode(m){S.mode=m;if(m==='daily'&&assets.ready)dayArt();sayMode()}
opening.connectOpening({setMode,setClass,hasLab:DEBUG});setMode(S.mode);
/* ---------- Pause and settings ---------- */
pause.connectPause({isPlaying:()=>S.on,canPause:()=>S.on&&!cards.isChoosing(),canStartOver:()=>S.mode==='daily',isTilting:steering.isTilting,letGo:steering.letGo,resumed(){S.safe=Math.max(S.safe,1)},startOver:()=>begin(),recenter:tilt.recenter,
 quit(){race.resetRace();den.resetVisit();S.boss=null;endRun('Run over',350)}});
connectSettings(writableSave,{store,setSound});
document.addEventListener('visibilitychange',()=>{if(document.hidden){store();if(!window.__manual)pause.rest(true)}});                                    // a call or a swipe home shouldn't cost you the run
$('recenter').onclick=()=>{tilt.recenter();say('Centered',.6)};
const tune=v=>{$('tune').hidden=!v;if(!v)S.safe=Math.max(S.safe,1)};
$('tuneBtn').onclick=()=>tune($('tune').hidden);$('tuneX').onclick=()=>tune(false);

for(const n of['click','keydown'])addEventListener(n,()=>startSound(),true);                                      // any press may be the first, or the first since a phone call cut the sound
addEventListener('click',e=>{if(e.target.closest('button:not(#buy):not(#cards button)'))sfx('tap',.4)});
artReady.then(()=>{readySound();return assets.load('music.menu')}).then(()=>assets.load('music.crystal'));                 // after the art, so music never holds up the game
setClass(save.cls);hud();points();purse();
bringBack().then(isBack=>{if(!isBack)return;setClass(save.cls);points();purse();showSettings(save,setSound)});
}
