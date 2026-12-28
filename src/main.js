import * as THREE from 'three';
import { AssetManager } from './assets.js';
import { SpriteSheet, viewOf, stride } from './sprites.js';
import {Bits,BONE,SKULL,HORN,SHARD,STONE as CHIP,SPARK as STALK} from './bits.js';
import { Closet, SLOTS } from './packs.js';
import { Wardrobe, worn, tidy, gearOf } from './wardrobe.js';
import { Gear, Rack, frame } from './gear.js';
import { Sound } from './sound.js';
import { haptic, mirrorSave, restoreSave, dropSave } from './native.js';
{
const $=id=>document.getElementById(id), clamp=(v,a,b)=>Math.min(b,Math.max(a,v)), rnd=(a,b)=>a+Math.random()*(b-a);
const calm=matchMedia('(prefers-reduced-motion:reduce)').matches;

/* ---------- Tuning: the numbers worth playing with ---------- */
const TUNE=[
 ['full','Tilt for full power',8,40,1,18,'°'],
 ['dead','Dead zone',0,6,.5,1.5,'°'],
 ['smooth','Tilt smoothing',0,200,10,50,' ms'],
 ['reach','Drag for full power',40,200,5,110,' px'],
 ['curve','Drag softness',1,3,.1,1.5,''],
 ['ease','Drag build-up',0,500,10,160,' ms'],
 ['flick','Flick needed to boost',200,2000,50,700,' px/s'],
 ['boost','Boost, against top speed',1,2,.05,1.35,'x'],
 ['fill','Smashes to fill a boost',1,30,1,8,''],
 ['straw','A scarecrow fills the boost by',.1,1,.1,.4,' of an enemy'],
 ['accel','Acceleration',6,40,1,20,''],
 ['turn','Turn grip',0,8,.5,3,''],
 ['top','Top speed',8,26,1,16,''],
 ['smash','Speed needed to smash',2,12,.5,5.5,''],
 ['horde','Enemies in first wave',10,150,5,50,''],
 ['espeed','Enemy speed',1,7,.25,3,'']];
/* Tuning tools: the Tune panel, Recenter and the spirit level. On with ?debug in the address, or in an app built with `npm run ios:debug`. */
const DEBUG=new URLSearchParams(location.search).has('debug')||'debug' in document.documentElement.dataset;for(const k of['recenter','tuneBtn','level','dbg'])$(k).hidden=!DEBUG;document.body.classList.toggle('debug',DEBUG);
const T={};let saved={};if(DEBUG)try{saved=JSON.parse(localStorage.getItem('marble-tune')||'{}')}catch(e){}
for(const t of TUNE)T[t[0]]=typeof saved[t[0]]==='number'?saved[t[0]]:t[5];
function drawSliders(){
 $('sliders').innerHTML=TUNE.map(([k,n,a,b,s,,u])=>`<label for="t-${k}">${n}<output id="o-${k}">${T[k]}${u}</output><input type="range" id="t-${k}" min="${a}" max="${b}" step="${s}" value="${T[k]}"></label>`).join('');
 for(const [k,,,,,,u] of TUNE)$('t-'+k).oninput=e=>{T[k]=+e.target.value;$('o-'+k).textContent=T[k]+u;try{localStorage.setItem('marble-tune',JSON.stringify(T))}catch(x){}}
}
drawSliders();

/* ---------- World: cells are floor or void, corners have heights. The arena is one world, each dungeon floor another ---------- */
const R0=.6,G=26;let R=R0; // R grows with the Heavy upgrade
let PILLARS=[];let N,HALF,F,H,RID,PITS=[],D=null; // cells per side, half of that, floor mask, corner heights, room id per cell, pits, dungeon (null in the arena)
const cos=(d,r)=>d<r?1+Math.cos(Math.PI*d/r):0;
const STONE=['floor.cracked','floor.flagstone','floor.mossy']; // a new stone after each boss, then round again
const BACK={'floor.flagstone':'back.forge','floor.mossy':'back.ruins'};              // what lies below the dungeon; crystal cavern otherwise
const PAL=[['#ffc531','#d9f5f0','#a6e0d8','#1c8f8a','#5b7bff','#7d97ff'],['#ff9e80','#fff1dc','#ffd9a8','#c2553f','#5b7bff','#7d97ff'],['#8fb8ff','#eaf0ff','#bccfff','#3f5fc0','#ffab2e','#ffc661'],['#c9a6ff','#f5ecff','#dcc6ff','#6b46b8','#ffab2e','#ffc661']]; // background, tile, tile, side, ramp, ramp
/* The arena's ground is always the same. What stands on it is new each visit, by the rules in DESIGN.md: pits to throw enemies in, or vines and a web to bounce off, never both; and two or three columns.
   Clear of the middle (the way out opens there), of where you and a boss land (KEEP), of the pits' run-ups and landings, and of the space in front of vines and webs. */
const KEEP=[[0,12],[-12,4],[12,-4],[-4,-14],[4,14]];
function growArena(vines){
 const strips=[],PILLARS=[],rand=Math.random,flip=()=>rand()<.5?1:-1;
 if(vines){const a=rand()<.5?'x':'z',t=flip()*(9+rand()*3),w=(rand()*2-1)*11,put=(axis,at,start,what)=>strips.push({a:axis,at,in:at<0?1:-1,from:start-5,to:start+5,...what});put(a,-24,t,{vine:true});put(a,24,t,{vine:true});put(a==='x'?'z':'x',-24,w,{web:true})}   // two vine walls face to face, past the plateau; the web on the other tall wall
 const want=2+(rand()*2|0);for(let i=0;i<400&&PILLARS.length<want;i++){const x=(rand()*2-1)*18,z=(rand()*2-1)*18;
  if(Math.max(Math.abs(x),Math.abs(z))<10||PILLARS.some(c=>Math.hypot(c.x-x,c.z-z)<9)||KEEP.some(k=>Math.hypot(k[0]-x,k[1]-z)<4.5))continue;
  if(!vines&&[1,-1].some(k=>x*k>9&&x*k<21&&z*k>-3))continue;
  if(strips.some(s=>{const d=((s.a==='x'?x:z)-s.at)*s.in,t=s.a==='x'?z:x;return d<8&&t>s.from-3&&t<s.to+3}))continue;
  PILLARS.push({x,z,r:.95,...(vines&&(!PILLARS.length||rand()<.4)?{vine:true}:{})})}
 return {strips,PILLARS};
}
function arenaWorld(vines=Math.random()<.5){
 const N=48,h=24,H=new Float32Array((N+1)**2),grown=growArena(vines),shape=(x,z)=>{
  let y=clamp((8-Math.max(Math.abs(x),Math.abs(z)))/4,0,1)*2.6;                    // centre plateau
  if(!vines&&x>=13&&x<=17&&z>=1&&z<=7)y+=(z-1)/6*1.7;                               // jump ramps before each pit
  if(!vines&&x<=-13&&x>=-17&&z<=-1&&z>=-7)y+=(-z-1)/6*1.7;
  y+=1.1*cos(Math.hypot(x-13,z+13),7)-1.2*cos(Math.hypot(x+13,z-13),8);             // round hill, bowl
  const e=Math.max(0,3-(h-Math.max(Math.abs(x),Math.abs(z))))/3;return y+e*e*1.8*bankLeft(grown.strips,x,z);   // banked rim
 };
 for(let j=0;j<=N;j++)for(let i=0;i<=N;i++)H[j*(N+1)+i]=shape(i-h,j-h);
 return {N,H,F:new Uint8Array(N*N).fill(1),RID:new Int8Array(N*N).fill(-1),PITS:vines?[]:[{x0:12,x1:18,z0:8,z1:12,y:0},{x0:-18,x1:-12,z0:-12,z1:-8,y:0}],pal:PAL[0],tex:'floor.tile',D:null,...grown,
  ramp:(x,z)=>!vines&&((x>13&&x<17&&z>1&&z<7)||(x>-17&&x<-13&&z>-7&&z<-1))};
}
/* Test room for terrain ideas (debug only). Far left wall: vines in the middle, bare flat stone either side. Far right wall: webs in the middle, flat stone either side. Mud on the floor. The two near sides keep their bank. */
function labWorld(){
 const N=48,h=24,H=new Float32Array((N+1)**2),strips=[{a:'x',at:-24,in:1,from:-5,to:5,vine:true},{a:'x',at:24,in:-1,from:-5,to:5,vine:true},{a:'x',at:-24,in:1,from:-20,to:-10},{a:'z',at:-24,in:1,from:-3,to:7,web:true},{a:'z',at:-24,in:1,from:11,to:21}];
 for(let j=0;j<=N;j++)for(let i=0;i<=N;i++){const e=Math.max(0,3-Math.min(i,j,N-i,N-j))/3;H[j*(N+1)+i]=e*e*1.8*bankLeft(strips,i-h,j-h)}
 return {N,H,F:new Uint8Array(N*N).fill(1),RID:new Int8Array(N*N).fill(-1),PITS:[],pal:PAL[0],tex:'floor.mossy',D:null,ramp:()=>false,lab:true,strips,
  PILLARS:[{x:-9,z:-3,r:.95,vine:true},{x:-3,z:-9,r:.95,vine:true},{x:-10,z:-10,r:.95,vine:true},{x:11,z:3,r:.95},{x:2,z:12,r:.95}],
  muds:[{x:15,z:-13,r:3.8},{x:-14,z:13,r:3.8}],ices:[{x:12,z:12,r:5}]};
}
/* How much of the bank is left near unbanked stretches of edge: none in front of them, easing back to full over the next five metres. */
function bankLeft(strips,x,z){let k=1;for(const s of strips){const d=((s.a==='x'?x:z)-s.at)*s.in,t=s.a==='x'?z:x;if(d<-.5||d>3.5)continue;k=Math.min(k,clamp((Math.max(s.from-t,t-s.to)-.5)/4.5,0,1))}return k*k*(3-2*k)}
/* Where terrain goes in the dungeon. The reasons are in DESIGN.md:
   vines from floor 2, always facing more vines: another wall, or a column (columns alone from 1), so you can bounce between them. Webs from 4, one a floor (two from 7), only on tall walls with the whole room in front; also in half of the boss rooms from 6.
   Mud or ice from 5: one patch a room, two rooms a floor, on level ground. Bare flat walls from 2. Nothing in the start room, and no vines or webs where a throw could end in a pit. */
const FROM={vineColumn:1,vineWall:2,flat:2,web:4,patch:5,bossWeb:6};
function growTerrain(floor,rooms,halls,exit,PITS,PILLARS){
 const strips=[],muds=[],ices=[],LEN=10,rand=Math.random,mix=a=>{for(let i=a.length;--i>0;){const j=rand()*(i+1)|0;[a[i],a[j]]=[a[j],a[i]]}return a},safe=m=>m.kind!=='jump'&&m.kind!=='twin',lair=floor%3===0,used=new Map();
 /* the longest stretch of a side that no corridor opens into, or null when it is too short */
 const slot=(m,a,dir)=>{if(used.get(m)?.has(a+dir))return null;const at=a==='x'?m.cx-dir*m.hx:m.cz-dir*m.hz,lo=a==='x'?m.cz-m.hz:m.cx-m.hx,hi=a==='x'?m.cz+m.hz:m.cx+m.hx;let free=[[lo+4,hi-4]];
  for(const c of halls){const [p0,p1,q0,q1]=a==='x'?[c.x0,c.x1,c.z0,c.z1]:[c.z0,c.z1,c.x0,c.x1];if(at<p0-.1||at>p1+.1||q1<lo||q0>hi)continue;free=free.flatMap(([u,v])=>[[u,Math.min(v,q0-3)],[Math.max(u,q1+3),v]])}
  const [u,v]=free.reduce((b,f)=>f[1]-f[0]>b[1]-b[0]?f:b,[0,0]);if(v-u<7)return null;const n=Math.min(LEN,v-u),mid=clamp(a==='x'?m.cz:m.cx,u+n/2,v-n/2);return {a,at,in:dir,from:mid-n/2,to:mid+n/2,rm:m.id}};
 const put=(m,s,what)=>{strips.push({...s,...what});used.set(m,(used.get(m)||new Set).add(s.a+s.in))};
 const side=mix(rooms.filter(m=>m.id&&m!==exit));
 if(floor>=FROM.web){let n=floor>=7?2:1;for(const m of side){if(!n)break;if(!safe(m))continue;const s=mix([slot(m,'x',1),slot(m,'z',1)].filter(Boolean))[0];if(s){put(m,s,{web:true});n--}}}
 if(lair&&floor>=FROM.bossWeb&&rand()<.5){const s=mix([slot(exit,'x',1),slot(exit,'z',1)].filter(Boolean))[0];if(s)put(exit,s,{web:true})}
 if(floor>=FROM.vineWall){let n=1+(rand()*2|0);for(const m of side){if(!n)break;if(!safe(m)||strips.some(s=>s.rm===m.id))continue;
  const pairs=mix(['x','z'].map(a=>[slot(m,a,1),slot(m,a,-1)]).filter(([p,q])=>p&&q&&Math.min(p.to,q.to)-Math.max(p.from,q.from)>5));if(pairs[0]){for(const s of pairs[0])put(m,s,{vine:true});n--}}
  /* no room for a pair: a vine wall facing a vine column does the same job */
  for(const m of side){if(!n)break;if(!safe(m)||strips.some(s=>s.rm===m.id))continue;for(const s of mix(['x','z'].flatMap(a=>[slot(m,a,1),slot(m,a,-1)]).filter(Boolean))){
   const t=(s.from+s.to)/2,d=s.at+s.in*9,x=s.a==='x'?d:t,z=s.a==='x'?t:d;if(PITS.some(p=>x>p.x0-4&&x<p.x1+4&&z>p.z0-4&&z<p.z1+4)||PILLARS.some(c=>Math.hypot(c.x-x,c.z-z)<5)||halls.some(c=>x>c.x0-3&&x<c.x1+3&&z>c.z0-3&&z<c.z1+3))continue;
   const own=PILLARS.filter(c=>c.rm===m.id);if(own.length>1)PILLARS.splice(PILLARS.indexOf(own[0]),1);PILLARS.push({x,z,r:.95,rm:m.id,vine:true});put(m,s,{vine:true});n--;break}}}
 if(floor>=FROM.flat)for(const m of side)if(rand()<.35){const s=mix(['x','z'].flatMap(a=>[slot(m,a,1),slot(m,a,-1)]).filter(Boolean))[0];if(s)put(m,s,{})}
 const posts=mix(PILLARS.filter(c=>safe(rooms[c.rm])&&!PITS.some(p=>Math.hypot(c.x-(p.x0+p.x1)/2,c.z-(p.z0+p.z1)/2)<9)));posts.forEach((c,i)=>{if(i===0||rand()<.4)c.vine=true});
 if(floor>=FROM.patch){let n=1+(rand()*2|0);for(const m of side){if(!n)break;const r=2.7+rand()*.8,icy=floor>=7&&rand()<.5;
  for(let t=0;t<150;t++){const x=m.cx+(rand()*2-1)*(m.hx-r-3),z=m.cz+(rand()*2-1)*(m.hz-r-3);
   if(PITS.some(p=>x>p.x0-r-2&&x<p.x1+r+2&&z>p.z0-r-2&&z<p.z1+r+2)||PILLARS.some(c=>Math.hypot(c.x-x,c.z-z)<r+2)||halls.some(c=>x>c.x0-r-2.5&&x<c.x1+r+2.5&&z>c.z0-r-2.5&&z<c.z1+r+2.5)||m.kind==='jump'&&Math.hypot(m.cx-x,m.cz-z)<r+8)continue;
   const hs=[];for(let a=0;a<6.28;a+=.314)for(const k of[0,.4,.7,1.05])hs.push(feature(m,x-m.cx+Math.cos(a)*r*k,z-m.cz+Math.sin(a)*r*k));if(Math.max(...hs)-Math.min(...hs)>.2)continue;                 // level ground only: you can't climb out of a dip without speed or grip
  
   (icy?ices:muds).push({x,z,r,rm:m.id});n--;break}}}
 return {strips,muds,ices};
}
/* Dungeon: big rooms on a 3x3 layout, joined by half-pipe corridors, each step from the start a bit lower.
   Every room is built round something to roll on. The last room is a funnel with the hole to the next floor. */
const KINDS=['jump','bowl','bumps','ring','plateau','twin'],CELL=38;
const spin=(k,x,z)=>k===0?[x,z]:k===1?[z,x]:k===2?[-x,-z]:[-z,-x];
function feature(m,x,z){
 const [u,v]=spin(m.rot,x,z),d=Math.hypot(x,z),q=Math.max(Math.abs(x),Math.abs(z));
 switch(m.kind){
  case'jump':return Math.abs(u)<=3&&v>=-7&&v<=-1?(v+7)/6*1.7:0;
  case'bowl':return -1.2*cos(d,8);
  case'bumps':return .8*cos(Math.hypot(Math.abs(x)-4.5,Math.abs(z)-4.5),3.5);
  case'ring':return .75*cos(Math.abs(d-6),2.5);
  case'plateau':return 2.4*clamp((7-q)/4,0,1);
  case'exit':return -2*clamp((8-q)/6,0,1)}
 return 0;
}
function dungeonWorld(floor){
 const N=CELL*3,h=N/2,int=(a,b)=>a+Math.floor(Math.random()*(b-a+1)),rooms=[],links=[],used={},want=Math.min(8,4+floor);
 const add=(gx,gz,from)=>{const m={gx,gz,hx:int(11,14),hz:int(11,14),cx:gx*CELL+CELL/2-h+int(-2,2),cz:gz*CELL+CELL/2-h+int(-2,2),depth:from?from.depth+1:0,rot:int(0,3),kind:'start',seen:!from,awake:false,alive:0,id:rooms.length};m.y=-1.6*m.depth;used[gx+','+gz]=m;rooms.push(m);if(from)links.push([from,m]);return m};
 const near=m=>[[1,0],[-1,0],[0,1],[0,-1]].map(([a,b])=>[m.gx+a,m.gz+b]).filter(([a,b])=>a>=0&&b>=0&&a<3&&b<3);
 add(int(0,2),int(0,2));
 while(rooms.length<want){const m=Math.random()<.65?rooms[rooms.length-1]:rooms[int(0,rooms.length-1)],free=near(m).filter(c=>!used[c]);if(free.length)add(...free[int(0,free.length-1)],m)}
 const exit=rooms.reduce((a,b)=>b.depth>=a.depth?b:a);exit.kind='exit';const lair=floor%3===0;if(lair){exit.hx=exit.hz=15}
 const kinds=[...KINDS].sort(()=>Math.random()-.5);rooms.forEach(m=>{if(m.kind==='start'&&m.id)m.kind=kinds[m.id%kinds.length]});
 const loops=rooms.flatMap(a=>near(a).map(c=>used[c]).filter(b=>b&&b.id>a.id&&b!==exit&&a!==exit&&!links.some(l=>l.includes(a)&&l.includes(b))).map(b=>[a,b]));
 if(loops.length)links.push(loops[int(0,loops.length-1)]);                                                          // one shortcut, so it isn't all dead ends
 const F=new Uint8Array(N*N),RID=new Int8Array(N*N).fill(-1),fill=(x0,x1,z0,z1,id)=>{for(let z=z0;z<z1;z++)for(let x=x0;x<x1;x++){const k=(z+h)*N+x+h;F[k]=1;if(id>=0)RID[k]=id}};
 const halls=links.map(([a,b])=>{const flat=a.gz===b.gz;if(flat?a.gx>b.gx:a.gz>b.gz)[a,b]=[b,a];
  const c=Math.round(flat?(a.cz+b.cz)/2:(a.cx+b.cx)/2),s=flat?a.cx+a.hx:a.cz+a.hz,e=flat?b.cx-b.hx:b.cz-b.hz;
  return flat?{x0:s,x1:e,z0:c-5,z1:c+5,flat,a,b}:{x0:c-5,x1:c+5,z0:s,z1:e,flat,a,b}});
 halls.forEach(c=>fill(c.x0,c.x1,c.z0,c.z1,-1));rooms.forEach(m=>fill(m.cx-m.hx,m.cx+m.hx,m.cz-m.hz,m.cz+m.hz,m.id));
 const PITS=[];
 for(const m of rooms){const pit=(u0,u1,v0,v1,o)=>{const a=spin(m.rot,u0,v0),b=spin(m.rot,u1,v1);PITS.push({x0:m.cx+Math.min(a[0],b[0]),x1:m.cx+Math.max(a[0],b[0]),z0:m.cz+Math.min(a[1],b[1]),z1:m.cz+Math.max(a[1],b[1]),y:m.y,...o})};
  if(m.kind==='jump')pit(-4,4,0,4);if(m.kind==='twin'){pit(-7,-3,-2,2);pit(3,7,-2,2)}if(m.kind==='exit')pit(-2,2,-2,2,{y:m.y-2,exit:true,shut:true})}
 /* a few columns to bank off and hide behind: none where you arrive, none by the hole or the boss, never by a pit or a ramp */
 const PILLARS=[];for(const m of rooms){if(!m.id||m===exit)continue;const n=[0,1,1,2][int(0,3)],mine=[];
  for(let t=0;t<60&&mine.length<n;t++){const a=int(5,m.hx-5)*(int(0,1)*2-1),b=int(5,m.hz-5)*(int(0,1)*2-1),x=m.cx+a,z=m.cz+b,[u]=spin(m.rot,a,b);
   if(m.kind==='jump'&&Math.abs(u)<5.5||PITS.some(p=>x>p.x0-3.5&&x<p.x1+3.5&&z>p.z0-3.5&&z<p.z1+3.5)||mine.some(c=>Math.hypot(c.x-x,c.z-z)<8))continue;mine.push({x,z,r:.95,rm:m.id})}PILLARS.push(...mine)}
 const terrain=growTerrain(floor,rooms,halls,exit,PITS,PILLARS),H=new Float32Array((N+1)**2),isF=(i,j)=>i>=0&&j>=0&&i<N&&j<N&&F[j*N+i];
 for(let j=0;j<=N;j++)for(let i=0;i<=N;i++){
  if(!isF(i,j)&&!isF(i-1,j)&&!isF(i,j-1)&&!isF(i-1,j-1))continue;
  const x=i-h,z=j-h,m=rooms.find(r=>Math.abs(x-r.cx)<=r.hx&&Math.abs(z-r.cz)<=r.hz);let y;
  if(m)y=m.y+feature(m,x-m.cx,z-m.cz);
  else{const c=halls.find(hall=>x>=hall.x0&&x<=hall.x1&&z>=hall.z0&&z<=hall.z1),t=c.flat?(x-c.x0)/(c.x1-c.x0):(z-c.z0)/(c.z1-c.z0);y=c.a.y+(c.b.y-c.a.y)*t}
  let d=3;for(let b=-3;b<3;b++)for(let a=-3;a<3;a++)if(!isF(i+a,j+b))d=Math.min(d,Math.hypot(Math.max(0,a,-a-1),Math.max(0,b,-b-1)));
  const e=(3-d)/3;H[j*(N+1)+i]=y+e*e*1.8*bankLeft(terrain.strips,x,z);                                             // same banked rim as the arena, except where the terrain wants a flat wall
 }
 return {N,H,F,RID,PITS,PILLARS,pal:PAL[floor%PAL.length],tex:STONE[Math.floor((floor-1)/3)%STONE.length],...terrain,D:{rooms,halls,exit},ramp:(x,z)=>rooms.some(m=>{if(m.kind!=='jump')return false;const [u,v]=spin(m.rot,x-m.cx,z-m.cz);return Math.abs(u)<3&&v>-7&&v<-1})};
}
/* The arena behind a door: the old arena as a one-room floor, so levels, floor strength and rooms all work as usual. The way out is on the hill in the middle. */
function denWorld(floor){
 const w=arenaWorld(),m={cx:0,cz:0,hx:24,hz:24,y:0,kind:'den',seen:true,awake:true,alive:0,id:0,depth:0,rot:0};w.RID.fill(0);w.PITS.push({x0:-2,x1:2,z0:-2,z1:2,y:2.6,exit:true,shut:true});
 return Object.assign(w,{pal:PAL[floor%PAL.length],tex:STONE[Math.floor((floor-1)/3)%STONE.length],D:{rooms:[m],halls:[],exit:m,den:true}});
}
/* ---------- Downhill: the bonus level after each boss ---------- */
/* Stretches run +x and +z in turn, so on screen the track zigzags down towards you. `t` is metres along a stretch, `l` metres to the side.
   Nothing here can hurt you. You race the clock, and every enemy you leave standing adds time. */
const TW=5,DROP_AT={ramp:t=>.4*t,stairs:t=>Math.floor(t/4)*1.45+Math.max(0,t%4-3)*1.45,slalom:t=>.3*t,jump:t=>.3*Math.min(t,8)+.3*Math.max(0,t-18)-(t>8&&t<=13?(t-8)/5*1.9:0)},LONG={ramp:22,stairs:25,slalom:26,jump:24};
const along=(g,t,l)=>g.ax?[g.x+TW+t,g.z+l]:[g.x+l,g.z+TW+t];
function slopeWorld(floor){
 const N=176,h=N/2,W=TW,F=new Uint8Array(N*N),RID=new Int8Array(N*N).fill(-1),H=new Float32Array((N+1)**2),PITS=[],PILLARS=[],rooms=[],segs=[],pads=[],many=Math.min(8,5+floor/3),first=Math.random()<.5,kinds=['ramp'];
 while(kinds.length<many){const bag=['ramp','stairs','slalom','jump'].filter(k=>k!==kinds[kinds.length-1]).sort((a,b)=>kinds.filter(k=>k===a).length-kinds.filter(k=>k===b).length+(Math.random()-.5)*1.5);kinds.push(bag[0])}   // never the same twice running, and a fair mix
 let x=-h+10,z=-h+10,y=0;const fill=(x0,x1,z0,z1,id)=>{for(let b=z0;b<z1;b++)for(let a=x0;a<x1;a++){const k=(b+h)*N+a+h;F[k]=1;RID[k]=id}};
 kinds.forEach((kind,i)=>{const L=LONG[kind],ax=(i%2===0)===first,g={kind,L,ax,x,z,y,i};segs.push(g);y-=DROP_AT[kind](L);g.end=y;const ex=x+(ax?L+2*W:0),ez=z+(ax?0:L+2*W);           // from the middle of one corner to the middle of the next
  const x0=x+(ax?W:-W),x1=(ax?ex:x)+W,z0=z+(ax?-W:W),z1=(ax?z:ez)+W;fill(x0,x1,z0,z1,i);
  rooms.push({cx:(x0+x1)/2,cz:(z0+z1)/2,hx:(x1-x0)/2,hz:(z1-z0)/2,y:g.y,kind,seen:!i,awake:false,alive:0,id:i,depth:i,rot:0});
  if(kind==='slalom'){const s=Math.random()<.5?-1:1;for(let q=0;q<4;q++){const [a,b]=along(g,3+q*6.5,(q%2?-2.1:2.1)*s);PILLARS.push({x:a,z:b,r:.95})}g.s=s}
  if(kind==='ramp'||kind==='jump'){const [a,b]=along(g,kind==='jump'?4:2,0);pads.push({x:a,z:b,ax,t:0})}
  if(kind==='jump'){const [a,b]=along(g,14,-3),[c,d]=along(g,18,3);PITS.push({x0:Math.min(a,c),x1:Math.max(a,c),z0:Math.min(b,d),z1:Math.max(b,d),y:g.y-2.4,out:along(g,21.5,0)})}
  x=ex;z=ez});
 fill(-h+10-W,-h+10+W,-h+10-W,-h+10+W,0);PITS.push({x0:x-2,x1:x+2,z0:z-2,z1:z+2,y,exit:true,shut:false});
 const isF=(i,j)=>i>=0&&j>=0&&i<N&&j<N&&F[j*N+i];
 for(let j=0;j<=N;j++)for(let i=0;i<=N;i++){if(!isF(i,j)&&!isF(i-1,j)&&!isF(i,j-1)&&!isF(i-1,j-1))continue;const X=i-h,Z=j-h;let Y=0,corner=1;
  for(const g of segs){const t=(g.ax?X-g.x:Z-g.z)-W,l=g.ax?Z-g.z:X-g.x;if(Math.abs(l)>W||t<0)continue;if(t<=g.L){Y=g.y-DROP_AT[g.kind](t);corner=Math.max(0,1-Math.min(t,g.L-t)/4)}else if(t<=g.L+2*W)Y=g.end}
  let d=4;for(let b=-4;b<4;b++)for(let a=-4;a<4;a++)if(!isF(i+a,j+b))d=Math.min(d,Math.hypot(Math.max(0,a,-a-1),Math.max(0,b,-b-1)));
  const q=(4-d)/4;H[j*(N+1)+i]=Y+q*q*(.7+2.1*corner)}                                                              // corners are banked higher, to carry you round
 return {N,H,F,RID,PITS,PILLARS,pal:PAL[floor%PAL.length],tex:STONE[Math.floor((floor-1)/3)%STONE.length],D:{rooms,halls:[],exit:rooms[rooms.length-1],slope:true,segs,pads},ramp:(X,Z)=>segs.some(g=>{const t=(g.ax?X-g.x:Z-g.z)-W;return g.kind==='jump'&&t>8&&t<13&&Math.abs(g.ax?Z-g.z:X-g.x)<3})};
}
const isFloor=(x,z)=>{const i=Math.floor(x+HALF),j=Math.floor(z+HALF);return i>=0&&j>=0&&i<N&&j<N&&F[j*N+i]===1};
const roomAt=(x,z)=>isFloor(x,z)?RID[Math.floor(z+HALF)*N+Math.floor(x+HALF)]:-1;
const inPit=(x,z)=>PITS.find(p=>!p.shut&&x>p.x0&&x<p.x1&&z>p.z0&&z<p.z1);
const nearPit=(x,z,r)=>PITS.some(p=>x>p.x0-r&&x<p.x1+r&&z>p.z0-r&&z<p.z1+r)||PILLARS.some(c=>Math.hypot(x-c.x,z-c.z)<r+c.r); // or a column: nothing should be put down there
const inCol=(x,z,r)=>PILLARS.find(c=>Math.abs(x-c.x)<r+c.r&&Math.hypot(x-c.x,z-c.z)<r+c.r);
const gs={h:0,gx:0,gz:0};
function ground(x,z){
 const u=clamp(x+HALF,0,N-.001),v=clamp(z+HALF,0,N-.001),i=u|0,j=v|0,a=u-i,b=v-j,k=j*(N+1)+i;
 const p=H[k],q=H[k+1],r=H[k+N+1],s=H[k+N+2];
 gs.h=(p*(1-a)+q*a)*(1-b)+(r*(1-a)+s*a)*b;gs.gx=(q-p)*(1-b)+(s-r)*b;gs.gz=(r-p)*(1-a)+(s-q)*a;return gs;
}
/* height to draw things at: pit rims count as solid, the void uses the marble's own level */
function groundY(x,z){const p=inPit(x,z);return p?p.y:isFloor(x,z)?ground(x,z).h:M.y-R}

/* ---------- Scene ---------- */
const canvas=$('c'),ren=new THREE.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});
ren.setPixelRatio(Math.min(devicePixelRatio||1,2));ren.shadowMap.enabled=true;ren.shadowMap.type=THREE.PCFSoftShadowMap;
const scene=new THREE.Scene();const bgC=scene.background=new THREE.Color('#ffc531');
const cam=new THREE.PerspectiveCamera(35,1,1,200);
/* A dim, cool dungeon. Warmth comes from the torches (stored in the stone, see `bake`) and from a small lamp that follows the marble. */
const own=new THREE.PointLight('#fff1d8',30,9,1.6);scene.add(own);
scene.add(new THREE.HemisphereLight('#a5a0ea','#4a3468',.85));
const sun=new THREE.DirectionalLight('#b9bcff',.8);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);
Object.assign(sun.shadow.camera,{left:-20,right:20,top:20,bottom:-20,near:1,far:80});sun.shadow.normalBias=.06;scene.add(sun,sun.target);
let land=null;const landMat=new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide}),flick={value:new THREE.Vector2(1,1)};
landMat.onBeforeCompile=sh=>{sh.uniforms.flick=flick;                                                                // `glow` holds the light of odd and even lamps, so neighbours don't flicker together
 sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nattribute vec2 glow;varying vec2 vGlow;').replace('#include <begin_vertex>','#include <begin_vertex>\nvGlow=glow;');
 sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nvarying vec2 vGlow;uniform vec2 flick;').replace('#include <opaque_fragment>','outgoingLight+=diffuseColor.rgb*vec3(1.5,.86,.42)*min(dot(vGlow,flick),1.25);\n#include <opaque_fragment>')};
const lamps=[];
function bake(mesh){ // works out the torchlight once per floor, so it costs nothing while you play
 const p=mesh.geometry.attributes.position,n=mesh.geometry.attributes.normal,a=new Float32Array(p.count*2);
 for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i);for(let k=0;k<lamps.length;k++){const l=lamps[k],dx=l.x-x,dz=l.z-z;if(dx>l.r||dx<-l.r||dz>l.r||dz<-l.r)continue;const dy=l.y-y,q=1-(dx*dx+dy*dy+dz*dz)/(l.r*l.r);if(q<=0)continue;
  const f=Math.abs(n.getX(i)*dx+n.getY(i)*dy+n.getZ(i)*dz)/(Math.hypot(dx,dy,dz)||1);a[i*2+(k&1)]+=q*q*(.45+.55*f)}}
 mesh.geometry.setAttribute('glow',new THREE.BufferAttribute(a,2));
}
const lid=new THREE.Mesh(new THREE.CylinderGeometry(2.75,2.75,.12,4,1).rotateY(Math.PI/4),new THREE.MeshLambertMaterial({color:'#1f1a45'}));lid.visible=false;scene.add(lid);
let lidArt=null;function dressLid(){const t=assets.texture('prop.hatch');if(!t||lidArt)return;lidArt=new THREE.Mesh(new THREE.PlaneGeometry(4,4).rotateX(-Math.PI/2),new THREE.MeshLambertMaterial({map:t,emissive:'#ffffff',emissiveMap:t,emissiveIntensity:.25}));lidArt.position.y=.08;lid.add(lidArt)}      // the shut doors, lit a little by themselves so they show in the dark
/* speed pads: chevrons painted on the slope */
const padM=new THREE.Mesh(new THREE.BufferGeometry(),new THREE.MeshBasicMaterial({color:'#ffd35c',transparent:true,depthWrite:false,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-4}));padM.frustumCulled=false;padM.visible=false;scene.add(padM);
function drawPads(){
 const P=[];for(const p of D&&D.pads||[]){const at=(t,l)=>{const x=p.x+(p.ax?t:l),z=p.z+(p.ax?l:t);return [x,ground(x,z).h+.06,z]};
  for(const c of[-1.5,-.3,.9])for(const s of[-1,1]){const a=at(c+.9,0),b=at(c,1.5*s),d=at(c-.6,1.5*s),e=at(c+.3,0);P.push(...a,...b,...d,...a,...d,...e)}}
 padM.geometry.dispose();padM.geometry=new THREE.BufferGeometry().setAttribute('position',new THREE.Float32BufferAttribute(P,3));
}
let WORLD=null;
/* ---------- Terrain: vines bounce, webs catch and fling, mud slows, flat walls give most of your speed back ---------- */
/* `strips` are stretches of unbanked edge ({a: axis they face, at, in: which way is into the room, from, to, vine or web}); `muds` lie on the floor. Edges in no strip behave as they always have. */
const strip=(a,at,t,dir)=>WORLD?.strips?.find(s=>s.a===a&&(!dir||s.in===-dir)&&Math.abs(s.at-at)<.6&&t>=s.from&&t<=s.to),SPRING=1.15,KICK=8,LEAF=new THREE.Color('#7fe03a'),SILK=new THREE.Color('#e8f4ff'),GOLD=new THREE.Color('#ffc531');
let growth=[],loose=0;
/* Slowly nudging vines that have only just thrown you does nothing special, so you can always slide past one that is in your way.
   A column also gives up after three throws in a row, unless other vines had a turn in between: rallies go on, dead ends don't. */
let thrower=null,streak=0;
const springy=(o,v)=>{const ago=S.time-(o.threw??-9),fresh=ago>2.5||ago<0;if(thrower!==o||fresh)streak=0;if(v<1.5||!fresh&&(v<7||o.r&&streak>2))return false;thrower=o;streak++;o.threw=S.time;return true};
const sprung=v=>Math.max(KICK,v*SPRING);                                                                        // how fast vines throw you back
/* Flick away from the vines within a quarter second of hitting them and they throw you harder: a shot worth learning. Leaning away early also counts, but costs you speed on the way in. */
const FLICK=.25;let whip=null;
function flicked(dt){const f=whip;if(!f)return;if((f.t-=dt)<0){whip=null;return}if(((inp.sx-inp.sy)*f.nx+(-inp.sx-inp.sy)*f.nz)*Math.SQRT1_2<.4)return;whip=null;
 const k=Math.min(1.3,T.top*1.35/speed());if(k>1){M.vx*=k;M.vz*=k}if(bits){bits.power=1;bits.flash(M.x,M.y,M.z,2,GOLD);bits.sparks(9,M.x,M.y,M.z,f.nx,f.nz,10,GOLD)}thump(640,.25,.25);haptic('HEAVY');if(S.comboT>0)S.comboT=1.3}
function boing(x,z,nx,nz,v){loose=.4;knock=S.time;if(v>3)whip={nx,nz,t:FLICK};const s=speed(),c=T.top*1.35;if(s>c){M.vx*=c/s;M.vz*=c/s}                     // two vines can't pump you up for ever
 if(bits){bits.power=1;bits.chunks([2],4+v*.4,x,M.y+.4,z,nx,nz,6,.42,LEAF);bits.dust(4,x,M.y,z,3,1,LEAF,.8)}sfx('boing',Math.min(.7,.3+v*.03),.9+Math.min(20,v)*.015)||thump(190+v*9,.4,.22);haptic('MEDIUM');S.shake=Math.min(.5,S.shake+.12)}
/* ---------- Boost ---------- */
/* Flick the screen and the marble shoots that way, just above top speed, however it was rolling. Smashing fills it, one at a time, and every floor starts with one.
   Right after a bounce (BANK seconds) it goes further. Downhill a scarecrow counts for only part of an enemy (T.straw), or you'd never stop boosting. */
const BANK=.4,BANKED=1.2;let knock=-9;
function fillBoost(){if(S.boost>=1)return;S.boost=Math.min(1,S.boost+(S.run?T.straw:1)/T.fill);if(S.boost>.999){S.boost=1;thump(880,.14,.14);haptic('LIGHT');if(!fillBoost.told){fillBoost.told=true;pop('Flick to boost!',1.4)}}}
function boost(sx,sy){
 if(held?.on){letFly();return false}                                                                            // caught in a web: a flick launches you, like a tap, and costs nothing
 if(!S.on||S.pick||S.rest||M.fall||S.boost<1)return false;
 const x=(sx-sy)*Math.SQRT1_2,z=(-sx-sy)*Math.SQRT1_2,since=S.time-knock,bank=since>=0&&since<BANK,v=Math.max(speed(),T.top*T.boost*(bank?BANKED:1));
 S.boost=0;S.boosted=S.time;knock=-9;whip=null;loose=.4;M.vx=x*v;M.vz=z*v;
 if(bits){bits.power=1;bits.flash(M.x,M.y,M.z,bank?2.6:1.8,GOLD);bits.sparks(bank?16:9,M.x,M.y,M.z,-x,-z,10,GOLD);bits.dust(7,M.x,M.y-.3,M.z,3,1,DUSTY,.8)}
 sfx('arrow',.6,bank?.9:.7)||thump(bank?620:420,.35,.25);haptic('HEAVY');S.shake=Math.min(.5,S.shake+.2);if(bank)pop('Bank shot!',.9);return true;
}
const halo=(()=>{const c=document.createElement('canvas');c.width=c.height=128;const g=c.getContext('2d'),r=g.createRadialGradient(64,64,30,64,64,63);r.addColorStop(0,'#ffffff00');r.addColorStop(.12,'#ffffffe0');r.addColorStop(.4,'#ffffff55');r.addColorStop(1,'#ffffff00');g.fillStyle=r;g.fillRect(0,0,128,128);
 const s=new THREE.Sprite(new THREE.SpriteMaterial({map:new THREE.CanvasTexture(c),color:'#ffcc48',transparent:false,blending:THREE.CustomBlending,depthTest:false,depthWrite:false}));s.visible=false;                                              // drawn with the solid things, after the floor and before the marble, hat and cape, so it always sits behind them
 s.renderOrder=2;scene.add(s);return s})();
function drawBoost(){
 const full=S.boost>=1;$('bar').classList.toggle('full',full);$('boost').firstChild.style.transform=`scaleX(${S.boost})`;
 halo.visible=full&&S.on&&!M.fall;if(halo.visible){halo.position.set(M.x,M.y,M.z);halo.scale.setScalar(R*4.2*(calm?1:1+.05*Math.sin(S.time*5)))}return full;
}
/* ---------- First lesson ---------- */
/* Your very first floor starts in a room that teaches by showing: pictures carved in the stone, no words. Lean the phone; tap at a straw dummy; flick through six of them, set up like bowling pins.
   Nothing stops you, dummies can't hurt you, and once you've left the room it never comes back (`SAVE.taught`). `?lesson` shows it every run, for trying it out. */
const LESSON=new URLSearchParams(location.search).has('lesson'),teaches=()=>S.mode==='dungeon'&&S.floor===1&&(LESSON||!SAVE.taught&&!(SAVE.stats?.runs>0));
let les=null,dummyS=null,crowS=null,extraS=null;
function endLesson(){if(!les)return;scene.remove(les.g);les.g.traverse(o=>{o.geometry?.dispose();o.material?.dispose()});les=null;$('act').classList.remove('hint')}
function carve(cell,[x,z],w,h,yaw=Math.PI/4){                                                                     // a dark groove with light in it, lying on the floor. Cells: phone, arrows, hand / rings, swipe
 const t=assets.texture('sprite.lesson'),g=new THREE.PlaneGeometry(w,h).rotateX(-Math.PI/2),uv=g.attributes.uv,c=cell%3,r=cell/3|0;for(let i=0;i<4;i++)uv.setXY(i,(uv.getX(i)+c)/3,(uv.getY(i)+1-r)/2);
 const o=new THREE.Group(),layer=(k,across,y,more)=>{const m=new THREE.Mesh(g,new THREE.MeshBasicMaterial({map:t,transparent:true,depthWrite:false,...more}));m.position.set(across,y,across);m.renderOrder=k;o.add(m);return m.material};
 o.cut=[layer(1,-.1,-.02,{color:'#000'}),layer(1,.07,-.02,{color:'#000'})];o.lit=layer(2,0,0);o.halo=layer(2,0,.01,{blending:THREE.AdditiveBlending});
 o.position.set(x,groundY(x,z)+.08,z);o.rotation.y=yaw;o.at=[x,z];les.g.add(o);return o}
function teach(){
 if(!teaches()||!assets.texture('sprite.lesson'))return;
 const a=D.rooms[0],b=D.rooms[1],dx=Math.sign(b.gx-a.gx),dz=Math.sign(b.gz-a.gz),L=dx?a.hx:a.hz,hall=D.halls.find(h=>h.a===a&&h.b===b||h.a===b&&h.b===a),way=dx?(hall.z0+hall.z1)/2-a.cz:(hall.x0+hall.x1)/2-a.cx;
 const p=(t,l=0)=>dx?[a.cx+dx*t,a.cz+way+l]:[a.cx+way+l,a.cz+dz*t];                                              // t metres towards the way out, l to the side
 les={g:new THREE.Group(),fired:false};scene.add(les.g);
 const from=p(-5.5),on=[clamp(from[0]+2.9,a.cx+4.2-a.hx,a.cx+a.hx-4.2),clamp(from[1]+2.9,a.cz+4.2-a.hz,a.cz+a.hz-4.2)],sign=on.map(v=>v-2.9);          // you start on level floor, with the first picture just above you on screen
 les.sides=carve(1,sign,13,9);les.lean=carve(inp.tilt?0:2,sign,5,6.4);les.rings=carve(3,p(1),5,6.4);les.tap=carve(2,p(1),4.2,5.4);les.swipe=carve(4,p(L-3),6,8,Math.atan2(-dx,-dz));
 for(const [t,l] of[[5.2,-3.4],[L+2.4,0],[L+3.6,-.75],[L+3.6,.75],[L+4.8,-1.5],[L+4.8,0],[L+4.8,1.5]]){const [x,z]=p(t,l);if(!isFloor(x,z))continue;Object.assign(newEnemy(x,z,false,-1,'grunt',true),{dummy:true,raised:true,sk:false,sp:0,hp:.5,mhp:.5,s:1.1})}
 [S.sx,S.sz]=on;place();
}
function drawLesson(){
 if(!les)return;const t=S.time,near=(o,far)=>1-clamp((Math.hypot(o.at[0]-M.x,o.at[1]-M.z)-3)/far,0,1),glow=(o,k,groove=1)=>{o.lit.opacity=Math.min(1,k*1.15);o.halo.opacity=.45*k*k;for(const c of o.cut)c.opacity=(.45+.35*k)*groove},sway=calm?0:Math.sin(t*2.4);
 if(S.chg<1+LV.twin)les.fired=true;
 const a=.35+.65*near(les.lean,7),b=(.35+.65*near(les.tap,6))*(les.fired?.45:1),c=.45+.55*near(les.swipe,6),beat=calm?.6:(t*1.1)%1,go=calm?.5:(t*.9)%1,w=les.swipe,k=(go-.5)*2.4;
 if(inp.tilt)les.lean.rotation.y=Math.PI/4+sway*.3;else{les.lean.position.x=les.lean.at[0]+sway*.8;les.lean.position.z=les.lean.at[1]-sway*.8}
 glow(les.lean,a);glow(les.sides,a*(.5+.5*Math.abs(sway)));
 les.tap.scale.setScalar(1-.1*Math.max(0,1-beat*4));glow(les.tap,b);les.rings.scale.setScalar(.55+.55*beat);glow(les.rings,b*(1-beat),1-beat);                                        // the finger presses, the ripple spreads
 w.position.x=w.at[0]-Math.sin(w.rotation.y)*k;w.position.z=w.at[1]-Math.cos(w.rotation.y)*k;glow(w,c*Math.sin(Math.PI*go),Math.sin(Math.PI*go));
 $('act').classList.toggle('hint',!les.fired&&near(les.tap,6)>.2);
 if(!SAVE.taught&&D?.rooms.some(m=>m.id&&m.awake)){SAVE.taught=true;store()}
}
function dressTerrain(){
 endLesson(); knock=-9;
 for(const g of growth){scene.remove(g);g.geometry.dispose();g.material.dispose()}growth=[];loose=inMud=0;held=whip=thrower=null;
 const vt=assets.texture('sprite.vinewall'),wt=assets.texture('sprite.webwall'),mt=assets.texture('sprite.mud'),it=assets.texture('sprite.ice');
 for(const s of WORLD.strips||[]){const cx=(s.from+s.to)/2,y=groundY(...(s.a==='x'?[s.at+s.in*.2,cx]:[cx,s.at+s.in*.2])),put=(t,d,h)=>s.a==='x'?[s.at+d*s.in,y+h,t]:[t,y+h,s.at+d*s.in];
  if(!s.vine&&!s.web){const g=new THREE.BufferGeometry(),q=[[s.from,.02],[s.to,.02],[s.to,.42],[s.from,.02],[s.to,.42],[s.from,.42]].flatMap(([t,d])=>put(t,d,.05));g.setAttribute('position',new THREE.Float32BufferAttribute(q,3));const m=new THREE.Mesh(g,new THREE.MeshBasicMaterial({color:'#b98a3e',side:THREE.DoubleSide}));scene.add(m);growth.push(m);continue} // a brass edging says: flat wall, no bank
  /* a picture bent over the wall: hung on the tall ones, draped across the low ones so it never hides the marble */
  const rows=(s.in>0?[[.8,-.2],[.35,.9],[-.05,1.9],[-.4,2.8]]:[[.55,.1],[.1,.85],[-.7,1.05],[-1.7,.7]]),cols=24,a=s.from-1.2,b=s.to+1.2,P=[],U=[],I=[],t=s.vine?vt:wt;
  rows.forEach(([d,h],r)=>{for(let c=0;c<=cols;c++){P.push(...put(a+(b-a)*c/cols,d,h));U.push(c/cols,r/3);if(r&&c){const k=r*(cols+1)+c;I.push(k-cols-2,k-cols-1,k,k-cols-2,k,k-1)}}});
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(U,2));g.setIndex(I);
  s.mesh=new THREE.Mesh(g,new THREE.MeshBasicMaterial({map:t,color:t?'#d4d5e0':s.vine?'#5fae2e':'#dfe6f5',transparent:true,alphaTest:.05,side:THREE.DoubleSide}));s.mesh.renderOrder=2;s.rest=P;s.hit=-9;s.bent=false;scene.add(s.mesh);growth.push(s.mesh)}
 for(const w of [...WORLD.muds||[],...WORLD.ices||[]]){const ice=WORLD.ices?.includes(w),pic=ice?it:mt,g=new THREE.PlaneGeometry(w.r*2.1,w.r*2.1,24,24).rotateX(-Math.PI/2).rotateY(w.x),p=g.attributes.position;for(let i=0;i<p.count;i++)p.setY(i,groundY(clamp(w.x+p.getX(i),.1-HALF,HALF-.1),clamp(w.z+p.getZ(i),.1-HALF,HALF-.1))+.13);
  w.mesh=new THREE.Mesh(g,new THREE.MeshBasicMaterial({map:pic,color:pic?(ice?'#dfe4f2':'#c4bfd0'):ice?'#bfeaf7':'#6b4223',transparent:true,depthWrite:false}));w.mesh.position.set(w.x,0,w.z);w.mesh.renderOrder=1;scene.add(w.mesh);growth.push(w.mesh)}
}
const mudAt=(x,z)=>WORLD.muds?.find(w=>Math.abs(x-w.x)<w.r&&Math.hypot(x-w.x,z-w.z)<w.r*.92);
let inMud=0;const MUD=new THREE.Color('#7a4a26');
function mudDrag(dt){                                                                                          // too slow to smash while you're in it, but speed carries you through and a jump clears it
 const w=mudAt(M.x,M.z);inMud=clamp(inMud+(w?6:-6)*dt,0,1);if(!w||M.y>groundY(M.x,M.z)+R+.4)return;const v=speed(),k=Math.exp(-2.5*dt);M.vx*=k;M.vz*=k;
 if(v>3&&S.time>(w.next||0)){w.next=S.time+.09;if(bits){bits.power=1;bits.chunks([4],1+v*.15,M.x,M.y-.3,M.z,-M.vx/v,-M.vz/v,3,.4,MUD)}}if(!w.on){thump(80,.35,.2);haptic('LIGHT')}w.on=S.time}
/* A web on a wall is a slingshot: it catches the marble and stretches while you aim, and a tap fires you off. A full stretch throws hardest; wait too long and it lets go by itself, softly.
   It won't grab again until you've rolled clear. Being knocked off it ends the hold. */
const FULL=.6,WAIT=1.5,FLING=1.35,LEAST=13;let held=null;
function stickBall(s,nx,nz){held={s,nx,nz,on:true,go:false,age:0,x:M.x,z:M.z,vx:M.vx,vz:M.vz,v:speed()};s.hit=-9;s.spot=s.a==='x'?M.z:M.x;M.vx=M.vy=M.vz=0;if(bits){bits.power=1;bits.dust(6,M.x,M.y,M.z,3,.9,SILK,.9)}sfx('wall',.3,.5);thump(110,.35,.3);haptic('MEDIUM');if(!stickBall.told){stickBall.told=true;pop('Tap to launch!',1.2)}}
const letFly=()=>!!held?.on&&(held.go=true);                                                                    // a tap while held launches, and doesn't spend your ability
/* Where it will fire: the way you push, turned back into the room if you push at the wall, or a plain rebound if you don't push. Never flat along the wall. */
function slingWay(){const h=held;let x=inp.sx-inp.sy,z=-inp.sx-inp.sy;if(Math.hypot(inp.sx,inp.sy)<.15){x=h.vx;z=h.vz}
 const l=Math.hypot(x,z)||1,n=Math.max(.35,Math.abs(x*h.nx+z*h.nz)/l),side=(x*-h.nz+z*h.nx)/l,k=Math.sqrt(Math.max(0,1-n*n))*Math.sign(side);return [h.nx*n-h.nz*k,h.nz*n+h.nx*k]}
function stuck(dt){if(!held)return false;const h=held;if(h.on){if(speed()>6){h.on=false;h.s.hit=S.time;return false}
  h.age+=dt;M.vx=M.vy=M.vz=0;if(!h.go&&h.age<WAIT)return true;
  const [x,z]=slingWay(),pow=h.go?.8+.35*Math.min(1,h.age/FULL):.75,v=Math.min(T.top*1.35,Math.max(LEAST,h.v*FLING)*pow);h.on=false;M.vx=x*v;M.vz=z*v;M.vy=2;loose=.5;h.s.hit=S.time;if(bits){bits.power=1;bits.dust(7,M.x,M.y,M.z,4,1,SILK,.9);bits.sparks(8,M.x,M.y,M.z,x,z,9,SILK)}sfx('twang',.65,.75+pow*.3)||thump(180+pow*90,.4,.25);haptic('HEAVY');S.shake=Math.min(.5,S.shake+.2);return false}
 if(Math.hypot(M.x-h.x,M.z-h.z)>1.2)held=null;return false}
/* Ice: no drag and hardly any grip, so you keep your speed but can't change your mind. Shoved enemies slide a long way on it. */
const iceAt=(x,z)=>WORLD.ices?.find(w=>Math.abs(x-w.x)<w.r&&Math.hypot(x-w.x,z-w.z)<w.r*.92);let onIce=false;
const aimM=new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position',new THREE.Float32BufferAttribute([-.4,0,0,.4,0,0,0,0,1],3)),new THREE.MeshBasicMaterial({color:'#ffc531',transparent:true,opacity:.95,depthWrite:false,side:THREE.DoubleSide}));aimM.visible=false;aimM.renderOrder=3;scene.add(aimM);
function drawTerrain(){
 const wob=t=>t<.6?Math.sin(t*34)*Math.exp(-t*7):0;
 for(const s of WORLD.strips||[])if(s.mesh){const pull=held&&held.on&&held.s===s?-.75*Math.sin(Math.min(1,held.age/FULL)*1.57):0,k=pull||wob(S.time-s.hit)*.9;if(!k&&!s.bent)continue;
  const p=s.mesh.geometry.attributes.position,ax=s.a==='x'?0:2,al=2-ax;s.bent=!!k;for(let i=0;i<p.count;i++){const t=(s.rest[i*3+al]-(s.spot??0))/1.5;p.array[i*3+ax]=s.rest[i*3+ax]+s.in*k*Math.exp(-t*t)}p.needsUpdate=true}   // it gives where you hit it
 for(const p of posts)if(p.c.vine){const k=wob(S.time-(p.c.hit??-9));p.mesh.scale.set(1+k*.35,1-k*.18,1)}
 for(const w of WORLD.muds||[]){const k=1+Math.sin(S.time*1.6+w.x)*.012;w.mesh.scale.set(k,1,k);if(w.on&&S.time-w.on>.3)w.on=0}
 aimM.visible=!!held&&held.on;if(aimM.visible){const [x,z]=slingWay(),u=Math.min(1,held.age/FULL);aimM.material.color.set(u<1?'#ffc531':'#ff7a1a');aimM.position.set(M.x+x*.9,M.y-R+.12,M.z+z*.9);aimM.rotation.y=Math.atan2(x,z);aimM.scale.set(1,1,1.5+4*u);ball.position.x-=held.nx*.25*u;ball.position.z-=held.nz*.25*u}
 if(inMud)ball.position.y-=.22*inMud;
}
/* Bodies and shoved enemies bounce off vines and stick to webs too. Returns which way is out and what they met, or null for bare stone. */
function vineAt(x,z,r){const c=inCol(x,z,r);if(c?.vine){const d=Math.hypot(x-c.x,z-c.z)||.01;return {nx:(x-c.x)/d,nz:(z-c.z)/d,o:c}}
 for(const s of WORLD.strips||[])if(s.vine||s.web){const d=((s.a==='x'?x:z)-s.at)*s.in,t=s.a==='x'?z:x;if(d<r&&d>-2&&t>=s.from&&t<=s.to)return {nx:s.a==='x'?s.in:0,nz:s.a==='z'?s.in:0,o:s}}return null}
function setWorld(w){
 if(bits)bits.all.length=0;WORLD=w; ({N,H,F,RID,PITS,D}=w);PILLARS=w.PILLARS||[];HALF=N/2;const [bg,t1,t2,side,r1,r2]=w.pal;bgC.set(bg);
 const P=[],C=[],UV=[],cc={},col=k=>cc[k]||(cc[k]=new THREE.Color(k));
 const tri=(a,b,c,k)=>{P.push(...a,...b,...c);const q=col(k),up=Math.abs((b[0]-a[0])*(c[2]-a[2])-(b[2]-a[2])*(c[0]-a[0]))>.01;for(const p of[a,b,c]){C.push(q.r,q.g,q.b);if(up)UV.push(p[0]/4,p[2]/4);else UV.push((p[0]+p[2])/4,p[1]/4)}};
 const quad=(a,b,c,d,k)=>{tri(a,b,c,k);tri(a,c,d,k)};
 const at=(i,j)=>[i-HALF,H[j*(N+1)+i],j-HALF],hole=(x,z)=>PITS.some(p=>x>p.x0&&x<p.x1&&z>p.z0&&z<p.z1),wall=(a,b,k)=>quad(a,b,[b[0],b[1]-6,b[2]],[a[0],a[1]-6,a[2]],k);
 for(let j=0;j<N;j++)for(let i=0;i<N;i++){
  const x=i-HALF+.5,z=j-HALF+.5;if(!isFloor(x,z))continue;
  if(hole(x,z))continue;const chk=(Math.floor((i-HALF)/2)+Math.floor((j-HALF)/2))&1;                       // counted from the world's centre, like the texture, so a slab is one colour
  quad(at(i,j),at(i,j+1),at(i+1,j+1),at(i+1,j),w.ramp(x,z)?(chk?r1:r2):(chk?t1:t2));
 }
 for(const p of PITS){const y=p.y,a=[p.x0,y,p.z0],b=[p.x1,y,p.z0],c=[p.x1,y,p.z1],d=[p.x0,y,p.z1];
  wall(a,b,'#3a2f74');wall(b,c,'#2f2663');wall(c,d,'#3a2f74');wall(d,a,'#2f2663');const f=q=>[q[0],y-5.9,q[2]];quad(f(a),f(d),f(c),f(b),p.exit?'#ff7a1a':'#1f1a45')}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('color',new THREE.Float32BufferAttribute(C,3));g.computeVertexNormals();
 g.setAttribute('uv',new THREE.Float32BufferAttribute(UV,2));
 if(land){scene.remove(land);land.geometry.dispose()}land=new THREE.Mesh(g,landMat);land.renderOrder=-2;land.receiveShadow=true;scene.add(land);buildKerb(side,t1);hangDoor();
 const x=PITS.find(p=>p.exit);dressLid();lid.visible=!!x&&x.shut;lid.material.color.set(D&&D.den?'#a9a0c8':'#1f1a45');if(x)lid.position.set((x.x0+x.x1)/2,x.y,(x.z0+x.z1)/2);
 drawPads();floorId=w.tex;floorArt();backArt();placeProps();dress();dressTerrain();
}
/* Low stone walls round every edge, so you can see what you bounce off. They stand outside the floor and change no physics.
   Taller on the two far sides; low wherever they would stand between the camera and the floor. */
const LOW=.55,TALL=1.7;let kerb=null,far=[];
function buildKerb(side,tile){
 const P=[],C=[],UV=[],dark=new THREE.Color(side).lerp(new THREE.Color('#77718c'),.55),cap=dark.clone().lerp(new THREE.Color(tile),.5),fl=(i,j)=>isFloor(i-HALF+.5,j-HALF+.5),top=new Map();
 const touch=(i,j)=>i>=0&&j>=0&&i<=N&&j<=N&&(fl(i,j)||fl(i-1,j)||fl(i,j-1)||fl(i-1,j-1));
 const base=(i,j)=>{if(touch(i,j))return H[j*(N+1)+i];let y=-1e9;for(let b=-1;b<2;b++)for(let a=-1;a<2;a++)if(touch(i+a,j+b))y=Math.max(y,H[(j+b)*(N+1)+i+a]);return y};
 for(let j=-1;j<=N;j++)for(let i=-1;i<=N;i++){if(fl(i,j))continue;let by=false,behind=false;
  for(let b=-1;b<2;b++)for(let a=-1;a<2;a++)if((a||b)&&fl(i+a,j+b)){by=true;if(a<1&&b<1)behind=true}
  if(by)top.set(i+','+j,behind||fl(i-2,j)||fl(i,j-2)||fl(i-2,j-2)?LOW:TALL)}
 far=[];for(const [k,h] of top)if(h===TALL){const [i,j]=k.split(',').map(Number);if(fl(i+1,j)!==fl(i,j+1)){const l=fl(i+1,j);const on=strip(l?'x':'z',l?i+1-HALF:j+1-HALF,l?j-HALF+.5:i-HALF+.5);if(!on?.vine&&!on?.web)far.push([i,j,l])}}                    // stretches of tall wall, for the torches
 const quad=(a,b,c,d,q,flat)=>{for(const v of[a,b,c,a,c,d]){P.push(...v);C.push(q.r,q.g,q.b);UV.push(...(flat?[v[0]/4,v[2]/4]:[(v[0]+v[2])/4,v[1]/4]))}};
 for(const [k,h] of top){const [i,j]=k.split(',').map(Number),y=(a,b,up)=>[a-HALF,base(a,b)+up,b-HALF];
  quad(y(i,j,h),y(i,j+1,h),y(i+1,j+1,h),y(i+1,j,h),cap,true);
  for(const [a,b,u,v] of[[i,j,i+1,j],[i,j+1,i+1,j+1],[i,j,i,j+1],[i+1,j,i+1,j+1]]){                               // each side, down to the floor, a lower neighbour or the void
   const ni=a===u?(a===i?i-1:i+1):i,nj=b===v?(b===j?j-1:j+1):j,o=top.get(ni+','+nj);if(o>=h)continue;const to=o??(fl(ni,nj)?0:-6);
   quad(y(a,b,h),y(u,v,h),y(u,v,to),y(a,b,to),dark)}}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('color',new THREE.Float32BufferAttribute(C,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(UV,2));g.computeVertexNormals();
 if(kerb){scene.remove(kerb);kerb.geometry.dispose()}kerb=new THREE.Mesh(g,landMat);kerb.renderOrder=-2;                       // floor and walls first, then torches, then all that moves
 kerb.castShadow=kerb.receiveShadow=true;scene.add(kerb);
}
/* Torches on the tall walls and columns in the rooms. Without the picture you get plain stone columns and just the glow. */
/* The arena door: a gate on a tall wall of a side room. Dark until the room is clear, a heap once used.
   Three painted gates take turns (`sprite.gates`: one column each; rows are the stone, its gems lit, the used stone, the rubble in it, the outline of its thick part) with a turning swirl set back in the arch. The boxes are the fallback. */
const gate=new THREE.Group(),shaft=(()=>{const c=document.createElement('canvas');c.width=1;c.height=64;const x=c.getContext('2d'),g=x.createLinearGradient(0,0,0,64);g.addColorStop(0,'rgba(255,196,90,0)');g.addColorStop(1,'rgba(255,196,90,.6)');x.fillStyle=g;x.fillRect(0,0,1,64);
 const m=new THREE.Mesh(new THREE.CylinderGeometry(2.5,1.9,11,24,1,true).translate(0,5.5,0),new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(c),transparent:true,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending}));m.visible=false;scene.add(m);return m})();   // light from the open way out
{const st=new THREE.MeshLambertMaterial({color:'#a59cc4'}),box=(w,h,d,x,y)=>{const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),st);m.position.set(x,y,0);m.castShadow=true;gate.add(m);return m};
 for(const k of[-1,1]){box(.75,3.5,.8,k*1.65,1.75);box(1,.4,1,k*1.65,.2)}const top=box(4.5,.75,.95,0,3.8),gem=new THREE.Mesh(new THREE.OctahedronGeometry(.42),new THREE.MeshBasicMaterial({color:'#c46bff'}));gem.position.set(0,3.85,.45);
 const c=document.createElement('canvas');c.width=c.height=128;const x=c.getContext('2d'),g=x.createRadialGradient(64,70,4,64,64,86);g.addColorStop(0,'#fff0ff');g.addColorStop(.25,'#e08bff');g.addColorStop(.6,'#8b2df0');g.addColorStop(1,'#2a0d5c');x.fillStyle=g;x.fillRect(0,0,128,128);
 const veil=new THREE.Mesh(new THREE.PlaneGeometry(2.6,3.5),new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(c)}));veil.position.set(0,1.75,.1);gate.add(gem,veil);gate.userData={top,gem,veil,plain:[...gate.children]};gate.visible=false;scene.add(gate)}
const GATE=5.6,ARCH=[[1.3,2.68,1.28],[1.09,1.85,.95],[1.09,2.2,.89]],DEEPG=[.6,-.5,28];let gateN=Date.now()%3;   // per gate: half the opening, where its curve starts, how high the curve is. Then front, back and slices of the stone
function dressGate(d){const u=gate.userData,map=assets.texture('sprite.gates'),swirl=assets.texture('sprite.swirl');d.look??=gateN++%3;
 if(map&&swirl&&!u.stone){const flat=z=>new THREE.PlaneGeometry(GATE,GATE).translate(0,GATE/2-.2,z),pic=(z,o={})=>{const m=new THREE.Mesh(flat(z),new THREE.MeshBasicMaterial({map,transparent:true,alphaTest:.03,color:'#f2ecff',...o}));gate.add(m);return m};
  const [f,b,n]=DEEPG;u.stone=pic(f);u.gems=pic(f+.02);u.heap=pic(.12);
  const side=new THREE.MeshBasicMaterial({map,alphaTest:.5});side.onBeforeCompile=q=>{q.fragmentShader=q.fragmentShader.replace('#include <map_fragment>','diffuseColor.a*=texture2D(map,vMapUv).a;')};   // only the outline of the picture, in plain stone
  u.thick=new THREE.InstancedMesh(flat(0),side,n);const c=new THREE.Color();for(let i=0;i<n;i++){const k=i/(n-1);u.thick.setMatrixAt(i,new THREE.Matrix4().makeTranslation(0,0,f-.03-k*(f-b)));u.thick.setColorAt(i,c.set(Math.abs(k-.5)<.03?'#3f3a57':'#736c8d').multiplyScalar(1.08-.4*k))}u.thick.frustumCulled=false;gate.add(u.thick);   // stacked: that is its thickness, with one joint halfway
  swirl.center.set(.5,.5);u.pools=ARCH.map(([w,s,r])=>{const p=new THREE.Shape();p.moveTo(-w-.12,-.3);p.lineTo(w+.12,-.3);p.lineTo(w+.12,s);p.absellipse(0,s,w+.12,r+.12,0,Math.PI,false);const g=new THREE.ShapeGeometry(p,20).translate(0,0,.1),P=g.attributes.position,v=g.attributes.uv,cy=(s+r)/2,L=2*Math.hypot(w,cy)+.4;for(let i=0;i<P.count;i++)v.setXY(i,P.getX(i)/L+.5,(P.getY(i)-cy)/L+.5);
   const m=new THREE.Mesh(g,new THREE.MeshBasicMaterial({map:swirl}));gate.add(m);return m});
  const e=document.createElement('canvas');e.width=e.height=64;const x=e.getContext('2d'),q=x.createRadialGradient(32,32,2,32,32,32);q.addColorStop(0,'rgba(190,90,255,.45)');q.addColorStop(.45,'rgba(150,60,255,.28)');q.addColorStop(1,'rgba(120,40,255,0)');x.fillStyle=q;x.fillRect(0,0,64,64);
  u.halo=new THREE.Mesh(new THREE.PlaneGeometry(7,7).translate(0,1.7,f+.25),new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(e),transparent:true,depthWrite:false,blending:THREE.AdditiveBlending}));gate.add(u.halo)}
 const art=!!u.stone;for(const m of u.plain)m.visible=!art;if(!art)return;
 const cell=(m,row)=>{const v=m.geometry.attributes.uv;[[0,1],[1,1],[0,0],[1,0]].forEach(([x,y],i)=>v.setXY(i,(d.look+x)/3,(4-row+y)/5));v.needsUpdate=true};cell(u.stone,d.used?2:0);cell(u.thick,4);cell(u.gems,1);cell(u.heap,3);u.heap.visible=!!d.used;
}
function hangDoor(){
 gate.visible=false;if(!D||!D.wantDoor)return;
 if(!D.door){const ks=new Set(far.map(f=>f.join())),at=[];
  for(const [i,j,left] of far){const x=left?i-HALF+1:i-HALF+.5,z=left?j-HALF+.5:j-HALF+1,m=D.rooms[roomAt(x+(left?.5:0),z+(left?0:.5))];if(!m||!m.id||m===D.exit)continue;
   if([-3,-2,-1,1,2,3].every(k=>ks.has((left?[i,j+k,left]:[i+k,j,left]).join()))&&!nearPit(x+(left?3:0),z+(left?0:3),1.5))at.push({x,z,left,id:m.id,used:false})}
  if(!at.length)return;D.door=at[Math.random()*at.length|0]}
 const d=D.door;d.y=ground(d.x+(d.left?.1:0),d.z+(d.left?0:.1)).h;gate.position.set(d.x,d.y-.25,d.z);gate.rotation.y=d.left?Math.PI/2:0;gate.visible=true;
 const {top,gem,veil}=gate.userData;gem.visible=veil.visible=!d.used;top.position.set(d.used?.5:0,d.used?.45:3.8,d.used?.9:0);top.rotation.z=d.used?.12:0;dressGate(d);
}
const doorOpen=()=>D&&D.door&&!D.door.used&&D.rooms[D.door.id].seen&&D.rooms[D.door.id].alive<=0;
function drawDoor(){const t=calm?0:S.time,on=doorOpen();if(gate.visible){const u=gate.userData,{gem,veil}=u,k=on?1+.12*Math.sin(t*4):.28;veil.material.color.setScalar(k);gem.material.color.set('#c46bff').multiplyScalar(on?1:.4);gem.rotation.y=t*1.5;
  if(u.stone){u.gems.visible=u.halo.visible=on;u.gems.material.color.setScalar(k);u.halo.material.opacity=.7+.3*Math.sin(t*4);u.pools.forEach((m,i)=>{m.visible=!D.door.used&&i===D.door.look;m.material.color.setScalar(on?1.05+.1*Math.sin(t*4):.2);if(m.visible)m.material.map.rotation=on?-t*1.1:0})}}
 shaft.visible=!!S.den&&S.den.open;if(shaft.visible){shaft.position.set(0,-.4,0);shaft.material.opacity=.8+.2*Math.sin(t*5)}}
const COLH=3.6,TORCH=3.7,PLATE=[200/512,1-383/512],FIRE=[283/512,1-265/512];let posts=[],torchM=null,haloM=null;
const inFront=(m,by)=>{m.onBeforeCompile=sh=>{sh.vertexShader=sh.vertexShader.replace('#include <project_vertex>',`#include <project_vertex>\nvec4 nz=projectionMatrix*(mvPosition+vec4(0.,0.,${by.toFixed(2)},0.));gl_Position.z=nz.z/nz.w*gl_Position.w;`)};m.customProgramCacheKey=()=>'front'+by;return m}; // drawn where it is, but sorted as if nearer, so it doesn't sink into the wall
function dress(){
 for(const c of posts)scene.remove(c.mesh);posts=[];lamps.length=0;for(const m of[torchM,haloM])if(m)m.count=0;
 const pic=assets.texture('sprite.decor'),style=D?Math.max(0,STONE.indexOf(floorId)):0,q=new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI/4,Math.PI/4,0,'YXZ')),M4=new THREE.Matrix4(),one=new THREE.Vector3(1,1,1);
 for(const c of PILLARS){c.y=ground(c.x,c.z).h;let mesh;
  if(pic){const vine=c.vine&&assets.texture('sprite.vinecolumn'),h=5.6,g=new THREE.PlaneGeometry(h,h*Math.SQRT2).translate(0,h*Math.SQRT2*(.5-9/512),0),uv=g.attributes.uv;if(!vine)for(let i=0;i<4;i++)uv.setX(i,(uv.getX(i)+style)/4);
   mesh=new THREE.Mesh(g,new THREE.MeshBasicMaterial({map:vine||pic,color:vine?'#dcdce8':'#c9c2e2',transparent:true,alphaTest:.03}));mesh.rotation.y=Math.PI/4;mesh.position.set(c.x+c.r*.72,c.y,c.z+c.r*.72)}                // an upright card at the column's front edge
  else{mesh=new THREE.Mesh(new THREE.CylinderGeometry(c.r*.85,c.r,COLH,14).translate(0,COLH/2,0),new THREE.MeshLambertMaterial({color:c.vine?'#6fc23a':'#9a94b4',transparent:true}));mesh.position.set(c.x,c.y,c.z)}
  mesh.renderOrder=2;scene.add(mesh);posts.push({c,mesh,a:1})}
 if(!torchM){const P=[];for(const f of[1,-1]){const x0=-PLATE[0]*TORCH*f,x1=(1-PLATE[0])*TORCH*f,y0=-PLATE[1]*TORCH,y1=(1-PLATE[1])*TORCH;const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute([x0,y0,0,x1,y0,0,x1,y1,0,x0,y0,0,x1,y1,0,x0,y1,0],3));g.setAttribute('uv',new THREE.Float32BufferAttribute([.75,0,1,0,1,1,.75,0,1,1,.75,1],2));P.push(g)}
  torchM=new THREE.Group();for(const g of P){const m=new THREE.InstancedMesh(g,inFront(new THREE.MeshBasicMaterial({alphaTest:.4,alphaToCoverage:true,depthWrite:false,side:THREE.DoubleSide}),1.1),90);m.renderOrder=-1;m.frustumCulled=false;m.count=0;torchM.add(m)}scene.add(torchM);
  const c=document.createElement('canvas');c.width=c.height=64;const x=c.getContext('2d'),g=x.createRadialGradient(32,32,0,32,32,32);g.addColorStop(0,'rgba(255,190,90,.75)');g.addColorStop(.35,'rgba(255,130,40,.28)');g.addColorStop(1,'rgba(255,90,20,0)');x.fillStyle=g;x.fillRect(0,0,64,64);
  haloM=new THREE.InstancedMesh(new THREE.PlaneGeometry(1,1),inFront(new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(c),transparent:true,depthWrite:false,blending:THREE.AdditiveBlending}),1.3),130);haloM.frustumCulled=false;haloM.count=0;haloM.renderOrder=2;scene.add(haloM)}
 const ks=new Set(far.map(f=>f.join())),side=[[],[]],right=new THREE.Vector3(Math.SQRT1_2,0,-Math.SQRT1_2),up=new THREE.Vector3(0,1,0).applyQuaternion(q);
 for(const [i,j,left] of far){const t=left?j-HALF:i-HALF;if(D&&D.door&&Math.hypot(i-HALF-D.door.x,j-HALF-D.door.z)<4.5)continue;if(((t%8)+8)%8!==4||![-1,1].every(k=>ks.has((left?[i,j+k,left]:[i+k,j,left]).join())))continue;
  const e=left?(H[j*(N+1)+i+1]+H[(j+1)*(N+1)+i+1])/2:(H[(j+1)*(N+1)+i]+H[(j+1)*(N+1)+i+1])/2,at=new THREE.Vector3(left?i-HALF+1:t+.5,e+TALL*.52,left?t+.5:j-HALF+1),f=left?1:-1;                                     // the plate's middle, on the wall face
  side[left?0:1].push(at);const fire=at.clone().addScaledVector(right,(FIRE[0]-PLATE[0])*TORCH*f).addScaledVector(up,(FIRE[1]-PLATE[1])*TORCH);lamps.push({x:at.x+(left?1:.2),y:at.y+1.3,z:at.z+(left?.2:1),r:8.5,fire})}
 side.forEach((L,k)=>{const m=torchM.children[k];if(pic&&!m.material.map){m.material.map=pic;m.material.needsUpdate=true}m.count=pic?Math.min(90,L.length):0;for(let i=0;i<m.count;i++)m.setMatrixAt(i,M4.compose(L[i],q,one));m.instanceMatrix.needsUpdate=true});
 if(props)for(let i=0;i<props.count;i++){props.getMatrixAt(i,M4);const v=new THREE.Vector3().setFromMatrixPosition(M4);lamps.push({x:v.x+1.6,y:v.y+5.2,z:v.z+1.6,r:11,fire:v.clone().add(new THREE.Vector3(0,6.6,0)),big:1})}
 bake(land);bake(kerb);
}
function drawTorches(){ // flicker, and see through a column you are behind
 const t=S.time,f=k=>calm?1:1+.07*Math.sin(t*11+k*2.1)+.05*Math.sin(t*17.3+k*4.7);flick.value.set(f(0),f(1));own.position.set(M.x+.8,M.y+3,M.z+.8);
 if(haloM){const n=Math.min(130,lamps.length);for(let i=0;i<n;i++){const l=lamps[i];o.position.copy(l.fire);o.quaternion.copy(cam.quaternion);o.scale.setScalar((l.big?4.6:3.4)*f(i*1.7));o.updateMatrix();haloM.setMatrixAt(i,o.matrix)}haloM.count=n;haloM.instanceMatrix.needsUpdate=true}
 for(const p of posts){const x=p.c.x-M.x,z=p.c.z-M.z,back=(x+z)*Math.SQRT1_2,w=Math.abs(x-z)*Math.SQRT1_2,hid=back>-.2&&back<COLH+2.2&&w<c1;p.a+=((hid?.45:1)-p.a)*.18;p.mesh.material.opacity=p.a;blob(p.c.x,p.c.z,p.c.r*1.45)}
}
const c1=2.3;
/* ---------- Art: everything below works without it, and upgrades itself if the files load (see src/assets.js) ---------- */
const assets=new AssetManager(ren),closet=new Closet(assets);let props=null,floorId='floor.tile';
function floorArt(){ // the plain tile stands in until this floor's own stone has loaded, or for good if it can't
 const t=assets.texture(floorId)||assets.texture('floor.tile');if(t&&landMat.map!==t){landMat.map=t;landMat.needsUpdate=true}
 if(assets.ready&&!assets.has(floorId)){const id=floorId;assets.load(id).then(r=>{if(r&&id===floorId)floorArt()})}
}
/* The picture far below. It fills the screen and slides slower than the floor, so it looks deep. Plain colour until it has loaded. */
let backT=null;
function backArt(){
 const id=BACK[floorId]||'back.crystal',t=assets.texture(id);backT=t;scene.background=t||bgC;scene.backgroundIntensity=t?.45:1;
 if(!t&&assets.ready&&!assets.cache.has(id))assets.load(id).then(r=>{if(r)backArt()});
}
function slideBack(){
 if(!backT){if(assets.has(BACK[floorId]||'back.crystal'))backArt();return}
 const h=2*dist*Math.tan(cam.fov*Math.PI/360)/54,w=h*cam.aspect,k=.45/54;                                              // one copy covers 54 units; it moves at .45 of the floor's speed
 backT.repeat.set(w,h);backT.offset.set(.5-w/2+(look.x-look.z)*Math.SQRT1_2*k,.5-h/2+(look.y*Math.SQRT1_2-(look.x+look.z)*.5)*k);
}
function placeProps(){ // braziers stand just outside the far corners of each room, where they can't block the view or a roll
 if(props)props.count=0;
 if(!props){const t=assets.texture('sprite.brazier'),f=t?null:assets.geometry('prop.brazier');if(!t&&!f)return;
  if(t){const h=8,w=h*Math.SQRT1_2*t.image.width/t.image.height;                                                     // drawn as seen from above, so an upright card is stretched back to full height
   props=new THREE.InstancedMesh(new THREE.PlaneGeometry(w,h).translate(0,h/2,0).rotateY(Math.PI/4),new THREE.MeshBasicMaterial({map:t,alphaTest:.35,alphaToCoverage:true}),40)}
  else{props=new THREE.InstancedMesh(f.geometry,f.material,40);props.castShadow=true}
  props.frustumCulled=false;scene.add(props)}
 const at=[],e=2;if(D&&D.slope)for(const m of D.rooms)at.push([m.cx-m.hx-e,m.y,m.cz-m.hz-e]);else if(D)for(const m of D.rooms){at.push([m.cx-m.hx-e,m.y,m.cz-m.hz-e],[m.cx+m.hx+e,m.y,m.cz-m.hz-e],[m.cx-m.hx-e,m.y,m.cz+m.hz+e])}else at.push([-HALF-e,0,-HALF-e],[HALF+e,0,-HALF-e],[-HALF-e,0,HALF+e]);
 const M4=new THREE.Matrix4();let n=0;for(const [x,y,z] of at)if(!isFloor(x,z)&&n<40)props.setMatrixAt(n++,M4.makeTranslation(x,y-3.6,z));props.count=n;props.instanceMatrix.needsUpdate=true;
}
let hordeS=null,rangeS=null,chestS=null,bossS=null,partS=null,deepS=null,pickS=null,bits=null;const zoom=(id,row)=>assets.manifest.assets[id]?.zoom?.[row]??1;
/* soft round shadows under cut-outs, laid flat on the slope */
const blobs=new THREE.InstancedMesh(new THREE.CircleGeometry(1,18).rotateX(-Math.PI/2),new THREE.MeshBasicMaterial({color:'#1f1a45',transparent:true,opacity:.26,depthWrite:false}),360);blobs.frustumCulled=false;blobs.count=0;blobs.renderOrder=1;scene.add(blobs);
const bUp=new THREE.Vector3(0,1,0),bN=new THREE.Vector3(),bO=new THREE.Object3D();let blobN=0;
function blob(x,z,r){if(blobN>=360||!isFloor(x,z)||inPit(x,z))return;const g=ground(x,z);bN.set(-g.gx,1,-g.gz).normalize();bO.position.set(x,g.h,z).addScaledVector(bN,.06);bO.quaternion.setFromUnitVectors(bUp,bN);bO.scale.setScalar(r);bO.updateMatrix();blobs.setMatrixAt(blobN++,bO.matrix)}
function useArt(){
 const ht=assets.texture('sprite.horde'),ct=assets.texture('sprite.chests');
 const rt=assets.texture('sprite.ranged'),dt=assets.texture('sprite.dummy'),xt=assets.texture('sprite.extras');if(xt&&!extraS){extraS=new SpriteSheet(xt,4,2,300);scene.add(extraS.mesh)}if(dt&&!dummyS){dummyS=new SpriteSheet(dt,1,1,12);scene.add(dummyS.mesh)}
 if(ht&&!hordeS){hordeS=new SpriteSheet(ht,12,4,320);scene.add(hordeS.mesh)}if(rt&&!rangeS){rangeS=new SpriteSheet(rt,12,2,120);scene.add(rangeS.mesh)}if(ct&&!chestS){chestS=new SpriteSheet(ct,4,1,8);scene.add(chestS.mesh)}pickArt();const bt=assets.texture('sprite.bits');if(bt&&!bits)bits=new Bits(bt,scene,(x,z)=>isFloor(x,z)&&!inPit(x,z)?groundY(x,z):null);
 for(const [id,m] of[['enemy.grunt',crowd],['enemy.spit',spitM],['enemy.turret',turM]]){const f=assets.geometry(id);if(f){m.geometry=f.geometry;m.material=f.material}}
 floorArt();backArt();
 placeProps();dress();dressTerrain();
}
const artReady=(async()=>{await null;if(new URLSearchParams(location.search).get('art')!=='off'){await assets.init();await assets.preload(assets.group('core'),p=>{const b=$('load');if(b)b.style.transform=`scaleX(${p})`});await closet.open();await closet.load([...Object.keys(CLS),...wearing()])}closet.opened=true;useArt();portraits();assets.ready=true;$('loading').hidden=true})();
const artOrTimeout=()=>assets.ready?null:Promise.race([artReady,new Promise(r=>setTimeout(r,6000))]);                      // never hold the game hostage to a slow download
setWorld(arenaWorld());
/* marble, striped so you can see it roll */
const texC=document.createElement('canvas');texC.width=256;texC.height=128;const tex=new THREE.CanvasTexture(texC);tex.colorSpace=THREE.SRGBColorSpace;
function paint(c){const x=texC.getContext('2d');x.fillStyle=c;x.fillRect(0,0,256,128);x.fillStyle='#fff';x.fillRect(0,52,256,24);x.fillStyle='#ffc531';for(let i=0;i<4;i++)x.fillRect(i*64+8,0,16,128);tex.needsUpdate=true}
paint('#2447e0');
const ballMat=new THREE.MeshStandardMaterial({map:tex,roughness:.25,metalness:.1,emissive:'#f0364f',emissiveIntensity:0});
const ball=new THREE.Mesh(new THREE.SphereGeometry(R,32,20),ballMat);ball.castShadow=true;ball.renderOrder=3;scene.add(ball);
/* the class hat: rides on top without rolling, turns to face the way you go, leans into speed and lifts off in a fall */
const hatG=new THREE.Group(),hats=new Rack(hatG,closet),wearing=()=>Object.keys(SLOTS).map(n=>worn(SAVE,n)).filter(Boolean);scene.add(hatG);let hatYaw=Math.PI/4,hatLean=0,hatUp=0;
const upG=new THREE.Group(),gear=new Gear(upG,scene,ball,closet);scene.add(upG);const softly=(x,z)=>isFloor(x,z)&&!inPit(x,z)?ground(x,z).h:-1e3;let gearT=0,gearV=0;                                              // upG: at the marble's centre, never rolls
function drawHat(){
 hats.set(worn(SAVE,'hat'),SAVE.cls,CLS[SAVE.cls].col);
 const v=Math.hypot(M.vx,M.vz);if(v>.6){const d=Math.atan2(M.vx,M.vz)-hatYaw;hatYaw+=Math.atan2(Math.sin(d),Math.cos(d))*.14}
 hatLean+=(Math.min(v,18)*.02-hatLean)*.12;hatUp+=(clamp(-M.vy*.03,0,.4)*(M.air?1:0)-hatUp)*.25;
 const k=R/R0;hatG.scale.setScalar(k);hatG.rotation.set(hatLean,hatYaw,0,'YXZ');hatG.position.set(Math.sin(hatYaw)*Math.sin(hatLean)*.4*k,(.4+hatUp)*k,Math.cos(hatYaw)*Math.sin(hatLean)*.4*k).add(ball.position);
 const look={};for(const n in SLOTS)look[n]=worn(SAVE,n);gear.set(gearOf(look),SAVE.cls,CLS[SAVE.cls].col);
 if(gear.parts.length){const dt=clamp(S.time-gearT,0,.05);gearV+=(Math.min(1,v/13)-gearV)*Math.min(1,dt*6);upG.scale.setScalar(k);upG.position.copy(ball.position);upG.rotation.set(hatLean*.7,hatYaw,0,'YXZ');gear.tick({t:S.time,dt,v:gearV,k,floor:softly,hot:ballMat.emissiveIntensity})}
 gearT=S.time;
}
/* Hot stone: roll fast enough to smash and the floor glows behind you, cracks hottest, then cools. A ring of strips laid on the ground: each is written once
   and the shader does the cooling. Only where the marble touches, so a jump leaves a gap. Orange, never the red of an enemy's warning. */
const HOT=128,HW=5,COOL=1.1,heat=(()=>{
 const g=new THREE.BufferGeometry(),n=HOT*HW,ix=new Uint16Array(HOT*(HW-1)*6),at=(k,s)=>g.setAttribute(k,new THREE.BufferAttribute(new Float32Array(n*s),s));at('position',3);at('hot',3);g.setIndex(new THREE.BufferAttribute(ix,1));   // hot: when it was laid, how hot, how far across
 const white=new THREE.DataTexture(new Uint8Array([150,150,150,255]),1,1);white.needsUpdate=true;
 const m=new THREE.Mesh(g,new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-6,uniforms:{now:{value:0},map:{value:white},uvT:{value:new THREE.Matrix3()}},
  vertexShader:'attribute vec3 hot;varying vec3 h;varying vec2 u;void main(){h=hot;u=position.xz/4.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:`uniform float now;uniform mat3 uvT;uniform sampler2D map;varying vec3 h;varying vec2 u;void main(){
   float age=(now-h.x)/${COOL.toFixed(2)};if(age<0.||age>1.)discard;
   vec2 q=u*7.;float n=.5+.25*(sin(q.x*1.7+sin(q.y*1.3)*1.6)+sin(q.y*2.1+sin(q.x*1.9)*1.4));                                                   // some of the stone holds its heat longer
   vec3 t=texture2D(map,(uvT*vec3(u,1.)).xy).rgb;float l=dot(t,vec3(.3,.6,.1)),crack=1.-smoothstep(.1,.36,l),w=abs(h.z)+(n-.5)*.35,k=clamp((1.-age)*1.15-(n-.5)*.3*age,0.,1.)*h.y,mid=k*clamp(1.-w*w,0.,1.);
   vec3 c=mix(vec3(.2,.012,.006),vec3(.8,.085,.008),mid)*(.3+l*1.7);c+=vec3(1.,.42,.06)*pow(mid,6.)*.6;c=mix(c,mix(vec3(1.,.28,.02),vec3(1.,.86,.42),k),crack*smoothstep(0.,.35,k));
   gl_FragColor=vec4(c,(1.-smoothstep(.55,1.,w))*smoothstep(0.,.5,k)*mix(.72,1.,crack));
   #include <colorspace_fragment>
  }`}));m.frustumCulled=false;m.renderOrder=0;scene.add(m);
 let at0=0,run=0,lx=0,lz=0;const P=g.attributes.position,A=g.attributes.hot;
 return Object.assign(m,{clear(){A.array.fill(-99);A.needsUpdate=true;run=0},
  lay(){const on=S.on&&!M.fall&&speed()>=T.smash&&isFloor(M.x,M.z)&&!inPit(M.x,M.z)&&M.y-R-ground(M.x,M.z).h<.35;if(!on){run=0;return}
   const dx=M.x-lx,dz=M.z-lz,l=Math.hypot(dx,dz);if(run&&l<.3)return;if(l>3)run=0;
   const v=Math.hypot(M.vx,M.vz)||1,sx=-M.vz/v,sz=M.vx/v,prev=(at0+HOT-1)%HOT,next=(at0+1)%HOT,q=(at0*(HW-1))*6;
   for(let i=0;i<HW;i++){const s=i/(HW-1)*2-1,x=M.x+sx*s*R*.95,z=M.z+sz*s*R*.95,vert=at0*HW+i;P.setXYZ(vert,x,isFloor(x,z)?groundY(x,z)+.03:M.y-R+.03,z);A.setXYZ(vert,S.time,Math.min(1,run/4),s)}
   for(let i=0;i<HW-1;i++){const a=prev*HW+i,b=at0*HW+i;ix.set(run?[a,a+1,b,a+1,b+1,b]:[0,0,0,0,0,0],q+i*6)}ix.fill(0,next*(HW-1)*6,(next+1)*(HW-1)*6);
   P.needsUpdate=A.needsUpdate=g.index.needsUpdate=true;at0=next;run++;lx=M.x;lz=M.z},
  draw(){m.material.uniforms.now.value=S.time;const t=landMat.map||white;t.updateMatrix();m.material.uniforms.map.value=t;m.material.uniforms.uvT.value.copy(t.matrix)}})})();
/* minis (Split) and flames (Fire) */
const MINIS=4,RM=.36,miniMesh=new THREE.InstancedMesh(new THREE.SphereGeometry(RM,18,12),new THREE.MeshStandardMaterial({map:tex,roughness:.3}),MINIS);miniMesh.castShadow=true;miniMesh.frustumCulled=false;miniMesh.count=0;scene.add(miniMesh);
const FMAX=90,flames=new THREE.InstancedMesh(new THREE.ConeGeometry(.42,1.1,7).translate(0,.5,0),new THREE.MeshBasicMaterial({color:'#ff7a1a'}),FMAX);flames.frustumCulled=false;flames.count=0;scene.add(flames);
/* the beam: soft light on the ground, pointing where you push. Longer with more tilt, ember orange once you're fast enough to smash. */
const BEAM=12,beam=(()=>{const g=new THREE.BufferGeometry(),n=(BEAM+1)*3,ix=[];g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(n*3),3));const c=new Float32Array(n*4).fill(1);
 for(let j=0;j<=BEAM;j++){const u=j/BEAM;c[(j*3+1)*4+3]=Math.min(1,u*5)*(1-u)**.75;c[j*12+3]=c[j*12+11]=0;if(j<BEAM)for(const k of[0,1]){const a=j*3+k;ix.push(a,a+1,a+3,a+1,a+4,a+3)}}
 g.setAttribute('color',new THREE.BufferAttribute(c,4));g.setIndex(ix);
 const m=new THREE.Mesh(g,new THREE.MeshBasicMaterial({vertexColors:true,transparent:true,side:THREE.DoubleSide,depthTest:false,depthWrite:false}));m.renderOrder=1;m.frustumCulled=false;m.visible=false;scene.add(m);return m})();
const PALE=new THREE.Color('#fffbe8'),EMBER=new THREE.Color('#ff6a1f');
function drawBeam(){
 const direct=byHand(),x=direct?inp.sx:inp.tx,y=direct?inp.sy:inp.ty,n=Math.hypot(x,y),p=Math.min(1,n);beam.visible=S.on&&!M.fall&&p>.03;if(!beam.visible)return;
 const ux=(x-y)/n*Math.SQRT1_2,uz=(-x-y)/n*Math.SQRT1_2,q=beam.geometry.attributes.position,L=1.4+p*3.8;                 // same screen-to-world turn as stepBall
 for(let j=0;j<=BEAM;j++){const u=j/BEAM,f=R*.7+u*L,w=(.8-.35*u)*(R/R0);for(let i=0;i<3;i++){const l=(i-1)*w,X=M.x+ux*f-uz*l,Z=M.z+uz*f+ux*l;q.setXYZ(j*3+i,X,groundY(X,Z)+.08,Z)}}
 q.needsUpdate=true;beam.material.color.lerp(speed()>=T.smash?EMBER:PALE,.15);beam.material.opacity=.7+.3*p;
}
/* enemies: one gumdrop with eyes, one draw call */
const MAX=320,crowd=(()=>{
 const body=new THREE.LatheGeometry([[0,0],[.46,0],[.5,.14],[.46,.42],[.32,.72],[.14,.86],[0,.9]].map(p=>new THREE.Vector2(...p)),14).toNonIndexed();
 const parts=[[body,1]];for(const s of[-1,1]){const e=new THREE.SphereGeometry(.095,8,6).toNonIndexed();e.translate(s*.16,.55,.38);parts.push([e,.03])}
 const P=[],Q=[],C=[];for(const [g,k] of parts){P.push(...g.attributes.position.array);Q.push(...g.attributes.normal.array);for(let i=0;i<g.attributes.position.count;i++)C.push(k,k,k)}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(Q,3));g.setAttribute('color',new THREE.Float32BufferAttribute(C,3));
 const m=new THREE.InstancedMesh(g,new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide}),MAX);m.castShadow=true;m.frustumCulled=false;m.setColorAt(0,new THREE.Color());scene.add(m);return m})();
/* ranged bodies, armor caps and health bars */
const merged=parts=>{const P=[],Q=[],C=[];for(let [g,k] of parts){g=g.toNonIndexed();P.push(...g.attributes.position.array);Q.push(...g.attributes.normal.array);for(let i=0;i<g.attributes.position.count;i++)C.push(k,k,k)}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(Q,3));g.setAttribute('color',new THREE.Float32BufferAttribute(C,3));return g};
const bodies=(g,n)=>{const m=new THREE.InstancedMesh(g,new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide}),n);m.castShadow=true;m.frustumCulled=false;m.count=0;m.setColorAt(0,new THREE.Color());scene.add(m);return m};
const eyes=(y,z)=>[-1,1].map(s=>[new THREE.SphereGeometry(.09,8,6).translate(s*.17,y,z),.03]);
const spitM=bodies(merged([[new THREE.LatheGeometry([[0,0],[.42,0],[.5,.25],[.34,.55],[.24,.75],[.4,1.02],[.3,1.02],[.12,.8]].map(p=>new THREE.Vector2(...p)),14),1],...eyes(.38,.42)]),60);
const turM=bodies(merged([[new THREE.CylinderGeometry(.42,.56,.5,8).translate(0,.25,0),1],[new THREE.SphereGeometry(.36,12,8).translate(0,.58,0),1.3],[new THREE.CylinderGeometry(.13,.17,.6,8).rotateX(Math.PI/2).translate(0,.62,.5),.25],...eyes(.74,.27)]),60);
const capM=bodies(merged([[new THREE.SphereGeometry(.5,14,6,0,Math.PI*2,0,Math.PI*.42).scale(1,1.05,1).translate(0,.46,0),1],[new THREE.ConeGeometry(.1,.3,6).translate(0,1.08,0),1]]),200);
const barM=[['#1f1a45',1.16,.22],['#f0364f',1,.12]].map(([c,w,h],i)=>{const m=new THREE.InstancedMesh(new THREE.PlaneGeometry(1,h).translate(.5,0,i*.02),new THREE.MeshBasicMaterial({color:c,depthTest:false}),200);m.userData.w=w;m.renderOrder=5+i;m.frustumCulled=false;m.count=0;scene.add(m);return m});
capM.material.emissive.set('#565a6e');const STEEL=new THREE.Color('#aab4c8');
const COLS=['#f0364f','#ff6a4d','#ff4f8b'].map(c=>new THREE.Color(c)),BRUTE=new THREE.Color('#5a3aa8'),ICE=new THREE.Color('#9fd0ff');

/* ---------- Input: everything becomes sx (right) and sy (up), -1..1 ---------- */
const inp={sx:0,sy:0,tx:0,ty:0,rx:0,ry:0,tilt:false,touch:null,keys:{}};
/* Tilt from gravity. We don't trust screen.orientation to say which way the screen faces: the iPhone Duo's inner
   display is mounted a quarter turn from the chassis. The resting pose tells us, since its lowest edge is the bottom. */
const DEG=180/Math.PI,Q=Math.PI/2;let zero=null,grav=null,quarter=null,gotTilt=false,sensor='';
const turned=(d,a)=>[d[0]*Math.cos(a)-d[1]*Math.sin(a),d[0]*Math.sin(a)+d[1]*Math.cos(a),d[2]];
function setZero(){
 if(Math.hypot(grav[0],grav[1])>.2)quarter=Math.round((-Q-Math.atan2(grav[1],grav[0]))/Q)*Q;
 else if(quarter===null)quarter=((screen.orientation&&screen.orientation.angle)??window.orientation??0)/DEG;     // lying flat: no lowest edge to go by
 const [x,y,z]=turned(grav,quarter),lean=Math.atan2(-y,-z);
 zero={x,lean,gain:1/Math.max(.5,Math.abs(Math.cos(lean)))};                                                      // the more upright the phone, the less gravity shifts sideways
}
function onTilt(e){
 if(e.beta==null||e.gamma==null)return;gotTilt=true;
 const b=e.beta/DEG,g=e.gamma/DEG;
 grav=[Math.cos(b)*Math.sin(g),-Math.sin(b),-Math.cos(b)*Math.cos(g)];                                            // which way is down, in phone axes
 if(!zero)setZero();
 const [x,y,z]=turned(grav,quarter),dp=Math.atan2(-y,-z)-zero.lean;
 const rx=(Math.asin(clamp(x,-1,1))-Math.asin(clamp(zero.x,-1,1)))*DEG*zero.gain,ry=-Math.atan2(Math.sin(dp),Math.cos(dp))*DEG,m=Math.hypot(rx,ry);
 inp.rx=rx;inp.ry=ry;
 const p=clamp((m-T.dead)/Math.max(1,T.full-T.dead),0,1);
 inp.tx=m?rx/m*p:0;inp.ty=m?ry/m*p:0;
 sensor=`Sensor: side ${rx.toFixed(0)}°, forward ${ry.toFixed(0)}°, lean ${(zero.lean*DEG).toFixed(0)}°, turn ${((Math.round(quarter*DEG)%360)+360)%360}°, screen ${(screen.orientation&&screen.orientation.angle)??'?'}°, raw ${e.beta.toFixed(0)}/${e.gamma.toFixed(0)}`;
}
const recenter=()=>{zero=null};
let wide=innerWidth;const rezero=()=>setTimeout(recenter,500);
addEventListener('orientationchange',rezero);
addEventListener('resize',()=>{if(Math.abs(innerWidth-wide)>40){wide=innerWidth;rezero()}});                      // folding or unfolding swaps screens
/* Taps are timed by the finger (`timeStamp`), not by when we get to them, so a stutter can't turn a tap into a hold. */
/* One finger does two jobs: a quick tap fires, and once it has moved DRAG pixels it steers instead of the tilt until it lifts. A second finger fires at once. */
const DRAG=12,TAP=300,byHand=()=>{const k=inp.keys;return !!(inp.touch?.on||k.u||k.d||k.l||k.r||!inp.tilt)};
canvas.addEventListener('pointerdown',e=>{if(inp.touch){useAbility();return}inp.touch={id:e.pointerId,x:e.clientX,y:e.clientY,dx:0,dy:0,t:e.timeStamp,on:false,way:[[e.timeStamp,e.clientX,e.clientY]]};try{canvas.setPointerCapture(e.pointerId)}catch(x){}});
/* A finger travels far more easily than a phone leans, so a drag is gentler: nothing at DRAG pixels, everything at T.reach, and `curve` keeps the middle slow. */
canvas.addEventListener('pointermove',e=>{const t=inp.touch;if(!t||t.id!==e.pointerId)return;t.way.push([e.timeStamp,e.clientX,e.clientY]);if(t.way.length>40)t.way.shift();const x=e.clientX-t.x,y=e.clientY-t.y,m=Math.hypot(x,y),n=$('knob');
 if(!t.on){if(m<DRAG)return;t.on=true;n.style.left=t.x+'px';n.style.top=t.y+'px';n.style.width=n.style.height=2*T.reach+'px';n.style.margin=-T.reach+'px';n.hidden=!S.on}
 const p=clamp((m-DRAG)/(T.reach-DRAG),0,1)**T.curve,k=m>T.reach?T.reach/m:1;t.dx=m?x/m*p:0;t.dy=m?-y/m*p:0;n.firstChild.style.transform=`translate(${x*k}px,${y*k}px)`});
for(const n of['pointerup','pointercancel'])canvas.addEventListener(n,e=>{const t=inp.touch;if(!t||t.id!==e.pointerId)return;inp.touch=null;$('knob').hidden=true;if(n!=='pointerup')return;if(!t.on){if(e.timeStamp-t.t<TAP)useAbility();return}const f=swipe(t.way,e);if(f)boost(...f)});
/* A flick is a finger still moving fast as it lifts. A steering drag ends at rest or slowly, however quickly it began, so the two don't get mixed up.
   Looks back over the last SWIPE ms and takes the fastest stretch that ends with the finger lifting. */
const SWIPE=90;
function swipe(way,e){let best=null,top=T.flick;const from=e.timeStamp-SWIPE;let before=way[0];for(const p of way)if(p[0]<=from)before=p;
 for(const p of [before,...way.filter(dot=>dot[0]>from)]){const x=e.clientX-p[1],y=e.clientY-p[2],d=Math.hypot(x,y),v=d/Math.max(25,e.timeStamp-Math.max(from,p[0]))*1000;if(d>24&&v>=top){top=v;best=[x/d,-y/d]}}
 return best}
addEventListener('keydown',e=>{if(e.key==='Shift'&&!e.repeat&&S.on){const l=Math.hypot(inp.sx,inp.sy);if(l>.1)boost(inp.sx/l,inp.sy/l)}});
const KEY={ArrowUp:'u',KeyW:'u',ArrowDown:'d',KeyS:'d',ArrowLeft:'l',KeyA:'l',ArrowRight:'r',KeyD:'r'};
addEventListener('keydown',e=>{if(KEY[e.code]&&e.target.tagName!=='INPUT'){inp.keys[KEY[e.code]]=1;e.preventDefault()}});
addEventListener('keyup',e=>{if(KEY[e.code])inp.keys[KEY[e.code]]=0});
addEventListener('blur',()=>{inp.keys={}});
function readInput(dt){
 const k=inp.keys;let x=(k.r||0)-(k.l||0),y=(k.u||0)-(k.d||0),ms=0;
 if(x||y){const m=Math.hypot(x,y);x/=m;y/=m}
 else if(inp.touch?.on){x=inp.touch.dx;y=inp.touch.dy;ms=T.ease}
 else if(inp.tilt){x=inp.tx;y=inp.ty;ms=T.smooth}
 const f=ms?1-Math.exp(-dt*1000/ms):1;inp.sx+=(x-inp.sx)*f;inp.sy+=(y-inp.sy)*f;
}

/* ---------- Sound ---------- */
const snd=new Sound(assets),audio=()=>snd.start();
function thump(f,v=.3,d=.16){if(!snd.on||!snd.fx)return;const ac=snd.ac,t=ac.currentTime,o=ac.createOscillator(),g=ac.createGain();o.type='triangle';o.frequency.setValueAtTime(f,t);o.frequency.exponentialRampToValueAtTime(f*.35,t+d);g.gain.setValueAtTime(v,t);g.gain.exponentialRampToValueAtTime(.001,t+d);o.connect(g).connect(snd.fxOut);o.start(t);o.stop(t+d)} // stands in for a missing sound
const sfx=(id,vol,rate,wait)=>snd.play('sfx.'+id,vol,rate,wait);
const TUNES={'back.crystal':'music.crystal','back.forge':'music.forge','back.ruins':'music.ruins'};
function pickMusic(){ // called every frame; only a change does anything
 snd.track(S.dead?null:!S.on?'music.menu':S.boss||S.run||S.den?'music.boss':TUNES[BACK[floorId]||'back.crystal']);snd.duck(S.on&&(!!S.pick||!!S.rest||!$('tune').hidden));
}
function soundButtons(){for(const [k,n] of[['music','Music'],['fx','Effects']]){snd[k]=SAVE[k]!==false;for(const b of document.querySelectorAll(`[data-snd=${k}]`)){b.ariaPressed=snd[k];const t=b.querySelector('span');if(t)t.textContent=n+(snd[k]?' on':' off')}}snd.set()}

/* ---------- Game state ---------- */
const S={boost:1,boosted:-9,gold:0,rest:false,run:null,den:null,dead:false,won:0,slow:0,dbl:0,echo:0,boss:null,bosses:0,max:5,cd:0,chg:1,shield:0,orbs:0,quakeT:0,loopT:0,mode:'dungeon',xp:0,lvl:1,floor:0,sx:0,sz:0,on:false,hp:5,ko:0,wave:0,combo:0,best:0,comboT:0,safe:0,time:0,stop:0,shake:0,queue:0,spawnT:0,gap:0};
const M={x:0,y:4,z:0,vx:0,vy:0,vz:0,air:false,fall:0};
let E=[];
const speed=()=>Math.hypot(M.vx,M.vy,M.vz);
const immune=()=>S.safe>0||S.shield>0||S.rush>0||!$('tune').hidden;
let popT=0;function pop(t,d=.9,lost=false){$('pop').textContent=t;$('pop').classList.toggle('lost',lost);$('pop').style.opacity=1;popT=d}
function hud(){$('info').classList.toggle('run',!!S.run);$('ko').textContent=S.run?`${S.run.smashed()} of ${S.run.n}`:S.ko;$('wave').textContent=S.run?clock(runTime()):S.den?(S.den.wave?'Wave '+S.den.wave:'Arena'):S.mode==='dungeon'?`Floor ${S.floor}, level ${S.lvl}`:'Wave '+S.wave;$('hp').innerHTML=Array.from({length:S.max},(_,i)=>`<i class="${i<S.hp?'':'off'}"></i>`).join('')}
function place(){gear.moved();const x=D?S.sx:0,z=D?S.sz:0;Object.assign(M,{x,y:(D?ground(x,z).h:0)+6,z,vx:0,vy:0,vz:0,fall:0,air:true});minis.forEach(m=>{m.x=x;m.z=z;m.vx=m.vz=0});heat.clear();S.safe=2}
function wave(){S.wave++;S.queue=Math.min(MAX-60,Math.round(T.horde+(S.wave-1)*12));S.spawnT=0;pop('Wave '+S.wave,1.3);hud()}
/* ---------- The arena behind the door ---------- */
/* Waves until you leave or drop. After each wave the way out opens, and it stays open until you smash something or get hurt.
   `S.den` is the visit in progress. `back` is the floor you came from, put back exactly as it was. Each wave cleared adds a prize; dropping keeps only the first half. */
const PRIZE=['xp','heart','level','xp','relic'],prizeAt=n=>PRIZE[(n-1)%5];
const keepAll=()=>({E,orbs:[...orbs],coins:[...coins],drops:[...drops],chests:[...chests],graves:[...graves],slime:[...slime]}),sweep=()=>{for(const a of[fires,drops,orbs,coins,shots,foe,booms,chests,slime,graves,rises])a.length=0;S.slow=S.dbl=S.rush=S.freeze=S.combo=0;flowT=0};
function enterDen(){
 assets.preload(['sprite.deep','sprite.bosses','sprite.traits']);
 S.den={wave:0,done:0,queue:0,spawnT:0,rest:1.6,open:false,want:false,bank:[],hp:S.hp,world:WORLD,back:keepAll()};E=[];sweep();setWorld(denWorld(S.floor));
 S.sx=0;S.sz=12;S.hp=S.max;place();look.set(M.x,M.y-6,M.z);S.dropT=8;hud();pop('The arena! Survive the waves',2);sfx('roar',.6,1.2)||thump(70,.7,.6);haptic('HEAVY');
}
function denWave(){
 const d=S.den,f=S.floor,n=Math.min(100,14+f*2+d.wave*8);d.wave++;d.rest=0;d.kinds=[];                                      // each wave is like going one floor deeper, see `deep`
 for(let i=1;i<Math.min(6,d.wave);i++)d.kinds.push('spit');if(d.wave>1&&deep()>=4)d.kinds.push(...deepPack(deep()));if(d.wave>4)d.kinds.push(...deepPack(deep()));
 d.boss=d.wave%10===0;d.queue=d.boss?8:n;if(d.boss)d.kinds=[];pop('Wave '+d.wave,1.3);hud();
 if(d.boss){const e=spawnBoss(D.rooms[0]),[x,z]=[[-12,4],[12,-4],[-4,-14],[4,14]].sort((a,b)=>Math.hypot(b[0]-M.x,b[1]-M.z)-Math.hypot(a[0]-M.x,a[1]-M.z))[0];e.x=x;e.z=z;e.y=ground(x,z).h;e.awake=true}   // every tenth wave: a boss, as far from you as it can land
}
function denSpawn(){
 for(let t=0;t<60;t++){const x=rnd(-22,22),z=rnd(-22,22);if(Math.hypot(x-M.x,z-M.z)<11||nearPit(x,z,1.2))continue;
  const d=S.den,k=d.kinds.pop()||'grunt',e=newEnemy(x,z,k==='grunt'&&E.length%9===8,0,k);e.awake=true;D.rooms[0].alive++;return}
}
const denHole=open=>{const d=S.den,p=PITS.find(pit=>pit.exit);if(d.open===open)return;d.open=open;d.want=false;p.shut=!open;lid.visible=!open;pop(open?'The exit\'s open. Stay if you dare!':'The exit slammed shut!',open?2.6:1);(open?sfx('hatch',.9,1,.25):sfx('hatchshut',.9))||thump(330,.35,.5)};
const commit=()=>{if(S.den&&!M.fall){S.den.want=false;if(S.den.open)denHole(false)}};                                    // you smashed something or got hurt: no leaving until the next wave is done
function stepDen(dt){
 const d=S.den;if(d.want&&Math.hypot(M.x,M.z)>4.5)denHole(true);                                                       // never opens under you
 if(d.rest>0){if((d.rest-=dt)<=0)denWave();return}
 if(d.queue>0){d.spawnT-=dt;while(d.spawnT<=0&&d.queue>0){denSpawn();d.queue--;d.spawnT+=.05}return}
 if(E.some(e=>!e.mode))return;
 const k=prizeAt(d.wave),won=d.boss?[k,'level']:[k];d.bank.push(...won);d.done++;const pay=WAVEGOLD*(d.boss?5:1);gain(pay);const prize=d.boss?wardrobe.award('arena10').join(' and '):'';if(prize)d.prize=prize;d.rest=3.5;d.want=true;fires.length=foe.length=graves.length=rises.length=0;pop(prize?`You won the ${prize.toLowerCase()}!`:`Wave ${d.wave} cleared: ${won.map(kind=>NAMES[kind]).join(' and ')}, +${pay} gold`,prize?2.8:1.8);sfx('level',.5)||thump(520,.3,.4);
}
const NAMES={xp:'bonus XP',heart:'a heart',level:'a level',relic:'a relic'};
function leaveDen(alive){
 const d=S.den,n=d.done,keep=alive?d.bank:d.bank.slice(0,d.bank.length>>1),cnt={},say=[];for(const k of keep)cnt[k]=(cnt[k]||0)+1;for(const k in cnt)say.push(k==='xp'||cnt[k]===1?NAMES[k]:`${cnt[k]} ${k}s`);d.keep=keep;S.combo=0;S.boss=null;(alive?sfx('level',.6):sfx('over',.5))||thump(alive?700:90,.4,.4);haptic('HEAVY');
 const waves=k=>`${k} wave${k===1?'':'s'}`,star='<path d="M26 14l4 8 9 1-6.500 6 1.500 9-8-4.500-8 4.500 1.500-9-6.500-6 9-1z"/>';
 showPick(alive?`Out alive! ${waves(n)}`:`Thrown out on wave ${d.wave}`,[{id:'denGo',icon:medal(alive?'#ffc531':'#8d8aa6',star),name:keep.length?(alive?'Take it all':'Take what is left'):'Back to the dungeon',
  say:(d.prize?`The ${d.prize.toLowerCase()} is yours: put it on under Your marble. `:'')+(keep.length?`You keep ${say.join(', ')}.${alive?'':` You lost the rest of ${waves(n)}.`}`:n?'One wave is not enough to keep a prize. Leave by the hole next time.':'Clear a wave to win a prize.'),go:denDone}]);
}
function denDone(){
 const d=S.den,b=d.back;S.pick=false;$('pick').hidden=true;S.den=null;sweep();E=b.E;for(const [a,k] of[[orbs,'orbs'],[coins,'coins'],[drops,'drops'],[chests,'chests'],[graves,'graves'],[slime,'slime']])a.push(...b[k]);
 const g=d.world.D.door;g.used=true;setWorld(d.world);S.sx=g.x+(g.left?3:0);S.sz=g.z+(g.left?0:3);place();M.y-=4.5;M[g.left?'vx':'vz']=9;look.set(M.x,M.y,M.z);S.shake=.6;sfx('boom',.5,.8)||thump(60,.5,.35);
 S.hp=Math.min(S.max,d.hp+d.keep.filter(k=>k==='heart').length);let up=0,relics=0;
 for(const k of d.keep){if(k==='xp')S.xp+=10+2*S.floor;if(k==='relic'&&Object.keys(RELIC).filter(r=>!RL[r]).length>relics)relics++;else if(k==='relic'||k==='level')S.xp+=xpNeed()+7*up++}    // levels open their cards as soon as you are back
 hud();const next=()=>{if(relics-->0)openRelics('Arena prize! Take one relic.',next)};next();
}
/* the run after a boss: scarecrows stand like bowling pins, and even a slow hit knocks one over */
function bonus(seed=0){ // a seed gives everyone the same track and the same scarecrows
 setWorld(seed?seeded(seed,()=>slopeWorld(S.floor)):slopeWorld(S.floor));E=[];fires.length=drops.length=orbs.length=coins.length=shots.length=foe.length=booms.length=chests.length=slime.length=graves.length=rises.length=0;flowT=S.slow=S.dbl=S.rush=S.freeze=S.combo=0;lid.visible=false;
 S.sx=D.segs[0].x;S.sz=D.segs[0].z;place();look.set(M.x,M.y-6,M.z);
 const stand=()=>{for(const m of D.rooms){const g=D.segs[m.id],put=(t,l,big=false)=>{const [x,z]=along(g,t,l);if(nearPit(x,z,.7)||!isFloor(x,z))return;const e=newEnemy(x,z,big,m.id,'grunt',true);e.hp=e.mhp=big?2:1;e.dummy=true;e.sk=false;e.look=big?3:E.length%3;e.face=g.ax?-Math.PI/2:Math.PI;e.sp*=.45;m.alive++};
  const pins=(t,n)=>{for(let a=0;a<n;a++)for(let b=0;b<=a;b++)put(t+a*1.5,(b-a/2)*1.7,n>3&&a===n-1&&b===a>>1)};
  if(g.kind==='ramp'){pins(6,4);pins(16,3)}
  if(g.kind==='stairs')for(let q=1;q<6;q++)for(let l=-3;l<=3;l+=2)put(q*4+1.4,l+(q%2?.7:-.4));
  if(g.kind==='slalom')for(let q=0;q<4;q++){const w=(q%2?1.7:-1.7)*g.s;put(3+q*6.5,w);put(4.6+q*6.5,w-.8);put(4.6+q*6.5,w+.8)}
  if(g.kind==='jump'){put(3,-1.8);put(3,1.8);pins(20,2)}
  if(m!==D.exit){put(g.L+4,-1);put(g.L+6,1);put(g.L+6,-1.5)}}};
 if(seed)seeded(seed+1,stand);else stand();
 const L=D.segs.reduce((a,g)=>a+g.L,0);S.run={t:0,go:false,n:E.length,ko:S.ko,pen:0,off:0,gold:.05*L,smashed:()=>Math.min(S.run.n,S.ko-S.run.ko)};
 S.boost=1;layCoins();pop('Downhill! Combos cut your time',2.4);hud();
}
const STREAK=5,MEDAL=[['Gold','#ffc531','a relic'],['Silver','#dfe5f2','a level'],['Bronze','#d98d4a','a heart']],medalTimes=()=>[1,1.6,2.3].map(k=>Math.round(S.run.gold*k*2)/2);
const clock=t=>`${Math.floor(t/60)}:${(t%60).toFixed(1).padStart(4,'0')}`,runTime=()=>Math.max(0,S.run.t+S.run.pen-S.run.off);   // every STREAK in a row takes a second off, a miss costs nothing
function stepRun(dt){
 const u=S.run;if(!u.go){if(Math.hypot(M.vx,M.vz)>1.5&&!M.air)u.go=true;else return}u.t+=dt;
 for(const p of D.pads){p.t-=dt;const a=M.x-p.x,b=M.z-p.z;if(p.t>0||M.air||M.fall||Math.abs(p.ax?a:b)>1.6||Math.abs(p.ax?b:a)>2)continue;p.t=1;const k=p.ax?'vx':'vz';M[k]=Math.max(M[k],T.top*1.35);S.shake=Math.max(S.shake,.25);haptic('MEDIUM');sfx('arrow',.6,.7)||thump(420,.3,.25)}
}
/* ---------- The daily downhill: a mode of its own ---------- */
/* The date picks the track, so everyone in the world gets the same one and no server is needed. You race your own best time, kept per class.
   Each day's track pays out once: a better medal only pays what it adds, and coins stop counting after DAYCOINS. */
const DAYCOINS=60,dayNow=()=>Math.floor(Date.now()/864e5),dayFloor=n=>3+3*(n%3);                                          // a different stone, colour and length each day
function seeded(seed,fn){const real=Math.random;let a=Math.imul(seed,2654435761)>>>0;Math.random=()=>{a=a+1831565813|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};try{return fn()}finally{Math.random=real}}
function dayBook(n=dayNow()){const d=SAVE.daily;if(!d||d.day!==n||!d.best||typeof d.best!=='object')SAVE.daily={day:n,best:{},paid:0,coins:0};return SAVE.daily}
const dayArt=()=>assets.preload(['sprite.scarecrows','music.boss']);                                                         // the stone and the view load themselves
function daily(){S.day=dayNow();S.floor=dayFloor(S.day);endLesson();bonus(S.day*7+1);dayArt()}
function dayDone(){
 const u=S.run,b=dayBook(S.day),was=b.best[SAVE.cls],t=Math.round(u.final*100)/100,m=u.medal,worth=PURSE[m<0?3:m],pay=Math.max(0,worth-b.paid);b.paid=Math.max(b.paid,worth);gain(pay);
 if(!(was<=t))b.best[SAVE.cls]=t;const got=b.paid+Math.min(b.coins,DAYCOINS),all=PURSE[0]+DAYCOINS,s=SAVE.stats;s.ko=(s.ko||0)+S.ko;s.combo=Math.max(s.combo||0,S.best||0);store();const left=Math.ceil((864e5-Date.now()%864e5)/36e5);
 return {best:!was?'Your first time today.':t<was?`New best! ${(was-t).toFixed(1)}s faster.`:`Your best is ${clock(was)}.`,pay,left,gold:got<all?`Gold today: ${got} of ${all}.`:'You have all of today\'s gold.'}}
function toMenu(){S.on=S.dead=S.pick=false;S.run=null;$('pick').hidden=$('hud').hidden=true;$('pop').style.opacity=0;$('start').hidden=false;purse();sayMode()}
function finish(){
 const u=S.run,ko=u.smashed(),t=runTime(),at=medalTimes(),m=at.findIndex(q=>t<=q),[name,col,prize]=MEDAL[m]||['Good','#8d8aa6',''];u.final=t;u.medal=m;const day=S.mode==='daily'&&dayDone(),pay=PURSE[m<0?3:m];if(!day)gain(pay);sfx('level',.6)||thump(700,.3,.4);haptic('HEAVY');
 const why=[`${ko} of ${u.n} smashed`];if(u.off)why.push(`Combos: -${u.off}s`);if(u.pen)why.push(`Pits: +${u.pen}s`);
 const star='<path d="M26 14l4 8 9 1-6.500 6 1.500 9-8-4.500-8 4.500 1.500-9-6.500-6 9-1z"/>',next=m?`${MEDAL[m<0?2:m-1][0]} was ${clock(at[m<0?2:m-1])}.`:'Best medal there is!';
 if(day)return showPick(`${name} run! ${clock(t)}`,[{id:'dayGo',icon:medal(col,star),name:'Go again',say:`${day.best} ${why.join('. ')}. ${next}${day.pay?` +${day.pay} gold.`:''}`,go:begin},
  {id:'dayX',icon:medal('#5a4bb0','<path d="M12 27l14-13 14 13h-4v12h-7v-8h-6v8h-7V27z"/>'),name:'Menu',say:`A new track in ${day.left} hour${day.left===1?'':'s'}. ${day.gold}`,go:toMenu}]);
 showPick(`${name} run! ${clock(t)}`,[{id:'runGo',icon:medal(col,star),name:m<0?'On to the next floor':`Claim ${prize}`,say:`+${pay} gold. ${why.join('. ')}. ${next}`,go:prizeFor}]);
}
function prizeFor(){
 const m=S.run.medal;S.pick=false;$('pick').hidden=true;
 if(m===0&&Object.keys(RELIC).some(k=>!RL[k]))return openRelics('Gold! Take one relic.',descend);
 if((m===0||m===1)&&avail().length){S.lvl++;return openPick()}
 if(m>=0)S.hp=Math.min(S.max,S.hp+1);descend();
}
function begin(){audio();goldT=0;$('gold').classList.remove('on');S.dead=S.rest=false;$('rest').hidden=true;S.run=S.den=null;clearTimeout(deadT);$('pop').style.opacity=0;E=[];orbs.length=coins.length=0;shots.length=foe.length=booms.length=slime.length=graves.length=rises.length=0;for(const k in LV)LV[k]=0;for(const k in RL)delete RL[k];chests.length=0;Object.assign(S,{boost:1,boosted:-9,gold:0,chime:0,coinT:-9,slow:0,dbl:0,echo:0,boss:null,bosses:0,max:5,cd:0,chg:1,shield:0,orbs:0,quakeT:0,loopT:0,floor:0,xp:0,lvl:1,on:true,hp:5,ko:0,wave:0,combo:0,best:0,comboT:0,time:0,stop:0,shake:0,queue:0,gap:0,pick:false,rush:0,freeze:0,dropT:6});drops.length=0;ringT=9;fires.length=minis.length=0;$('pick').hidden=true;$('map').hidden=$('xp').hidden=S.mode!=='dungeon'&&S.mode!=='daily';if(S.mode==='dungeon')descend();else if(S.mode==='daily')daily();else{setWorld(S.mode==='lab'?labWorld():arenaWorld());place();wave();if(WORLD.lab)assets.preload(['floor.mossy','back.ruins']).then(()=>{if(WORLD.lab){floorArt();backArt()}})}applyUps();zero=null;$('start').hidden=$('tree').hidden=true;$('hud').hidden=false;try{navigator.wakeLock&&navigator.wakeLock.request('screen').catch(()=>{})}catch(e){}}
function over(){if(S.den)return leaveDen(false);if(RL.wind===1){RL.wind=2;S.hp=Math.min(3,S.max);S.safe=3;hud();pop('Second wind!',1.6);burst(M.x,M.y,M.z,9,3,'#ffc531');return}
 endRun(S.boss?'Flattened!':'Swarmed!');
}
const tally=()=>{if(S.mode==='lab')return;const t=SAVE.stats;t.floor=Math.max(t.floor||0,S.mode==='dungeon'?S.floor:0);t.combo=Math.max(t.combo||0,S.best||0);t.bosses=(t.bosses||0)+S.bosses;t.ko=(t.ko||0)+S.ko;t.runs=(t.runs||0)+1};   // for the character sheet
function endRun(say,wait=1100){ // also how you quit: the points you earned are kept
 if(S.dead||!S.on)return;S.on=false;S.dead=true;$('knob').hidden=true;inp.touch=null;haptic('HEAVY');sfx('over',.8);
 if(S.mode==='daily'){pop(say,9);clearTimeout(deadT);deadT=setTimeout(()=>{if(S.dead)toMenu()},wait);return}                       // a race you stop counts for nothing, but its coins are yours
 const won=S.mode==='lab'?0:(S.mode==='dungeon'?(S.floor-1)*2:S.wave-1)+Math.floor(S.ko/40)+3*S.bosses;SAVE.pts+=won;S.won=won;if(S.mode==='arena')gain(5*Math.max(0,S.wave-1));S.hat=S.mode==='dungeon'&&S.floor>1&&wardrobe.award('run_'+SAVE.cls).join()||'';tally();store();                      // a real run earns your class's hat, to wear with any class
 pop(say,9,say!=='Run over');clearTimeout(deadT);deadT=setTimeout(()=>{if(!S.dead)return;S.dead=false;$('hud').hidden=true;$('pop').style.opacity=0;openTree(true)},wait);   // a slow-motion beat on the board, then straight to the tree
}
let deadT=0;
function spawn(){
 for(let t=0;t<30;t++){const x=rnd(-22,22),z=rnd(-22,22);if(Math.hypot(x-M.x,z-M.z)<11||inPit(x,z))continue;
  newEnemy(x,z,E.length%9===8,-1);return}
}
/* Enemy stats. Health and armor grow with depth; your damage grows with speed, Heavy and level. */
const deep=()=>D?S.floor+(S.den?Math.max(0,S.den.wave-1):0):1,power=()=>(D?1+.04*(S.lvl-1):1)*(RL.glass?1.6:1);
const TINT={knight:new THREE.Color('#2f6fd0'),ram:new THREE.Color('#ff7a1a'),spider:new THREE.Color('#26345c'),mole:new THREE.Color('#f5b81f'),snake:new THREE.Color('#e9e6f2'),caller:new THREE.Color('#d81b7a'),spit:new THREE.Color('#0f9d8f'),turret:new THREE.Color('#4a4f9c'),quick:new THREE.Color('#19b5d8'),bomb:new THREE.Color('#ff9d00'),split:new THREE.Color('#ff8ad0'),hit:new THREE.Color('#ffffff')};
function newEnemy(x,z,big,rm,kind='grunt',plain){
 const f=deep(),el=!plain&&kind==='grunt'&&!big&&f>=4&&Math.random()<Math.min(.22,.05*(f-3))?['quick','bomb','split'][Math.random()*3|0]:null;
 const dk=DEEP[kind],arm=!plain&&!dk&&!el&&kind!=='spit'&&f>=4&&Math.random()<Math.min(.5,.12*(f-3))?Math.min(1.3,.4+.12*(f-4)):0;
 const hp=dk?dk.hp*(1+.28*Math.max(0,f-2)):big?2+.5*(f-1):kind==='turret'?2+.4*(f-3):1+.28*Math.max(0,f-2);
 const e={x,z,rm,kind,el,arm,hp,mhp:hp,awake:rm<0,y:ground(x,z).h,vx:0,vy:0,vz:0,kx:0,kz:0,s:dk?dk.s:big?1.7:kind==='turret'?1.35:kind==='spit'?1.2:rnd(.95,1.15),big,mode:0,t:0,gen:0,stun:0,hitT:0,flash:0,atk:rnd(1,2.6),sp:rnd(.8,1.2)*(big?.75:el==='quick'?1.75:1),ph:rnd(0,6),face:rnd(0,6),spin:0,c:el?TINT[el]:TINT[kind]||(big?BRUTE:COLS[E.length%3])};
 if(dk)Object.assign(e,{st:null,tm:rnd(.5,2),yo:0,sp:dk.sp*rnd(.92,1.08),gone:kind==='mole',guard:3});
 e.sk=!dk&&(D?S.floor:S.wave)>=4&&Math.random()<.5;                                                                     // skeletons join from floor 4; looks only
 E.push(e);return e;
}
/* Every source of damage goes through here. Armor takes a flat bite out of each hit, so one fast hit beats three weak ones. */
function hit(e,dmg,vx,vy,vz,gen){
 if(e.mode||e.gone)return false;if(e.kind==='knight'&&blocks(e,dmg,vx,vz,gen))return false;if(DEEP[e.kind])quit(e);dmg*=power();if(e.kind==='boss'){dmg*=bossMult(e);if(!dmg){e.flash=.12;e.awake=true;clang(e,vx,vz);return false}}const d=Math.max(dmg-e.arm,dmg*.12);e.hp-=d;e.awake=true;
 if(e.hp<=.001){smash(e,vx,vy,vz,gen);return true}
 if(e.kind==='boss'){const q=e.hp/e.mhp;e.hearts=e.hearts||0;if(!e.half&&e.hearts<2&&q<(e.hearts?.33:.67)){e.hearts++;const a=rnd(0,7),x=clamp(e.x+Math.cos(a)*5,e.m.cx-12,e.m.cx+12),z=clamp(e.z+Math.sin(a)*5,e.m.cz-12,e.m.cz+12);drops.push({kind:'heart',x,z,y:groundY(x,z),t:0,life:20})}}   // bosses shed hearts as they wear down
 if(gen===0)clang(e,vx,vz,e.kind==='boss');e.flash=.12;e.stun=Math.max(e.stun,.45);if(e.kind!=='turret'&&e.kind!=='boss'){e.kx+=vx*.7;e.kz+=vz*.7}(e.arm&&d<dmg*.5?sfx('wall',.4,1.7):sfx('hit',.25,.75))||thump(e.arm&&d<dmg*.5?1300:220,.16,.07);return false;
}

/* ---------- Dungeon play ---------- */
function descend(){
 S.boost=1;S.floor++;S.run=S.den=null;for(const k of[0,1])assets.preload(assets.group('floor.'+(S.floor+k)));                                                             // next floor's art loads while you play this one
 const w=dungeonWorld(S.floor);w.D.wantDoor=S.floor>1&&S.floor%3>0&&Math.random()<.5;setWorld(w);E=[];fires.length=drops.length=orbs.length=coins.length=foe.length=booms.length=chests.length=0;S.slow=S.dbl=0;S.dropT=12;flowT=0;slime.length=graves.length=rises.length=0;
 const st=D.rooms[0];S.sx=st.cx;S.sz=st.cz;place();teach();look.set(M.x,M.y-6,M.z);
 for(const m of D.rooms)if(m!==st){const n=m===D.exit&&S.floor%3===0?0:(m===D.exit?16:11)+Math.min(14,S.floor*2);if(!n){spawnBoss(m);continue}
  const f=S.floor,put=(kind,k)=>{for(let i=0,t=0;i<k&&t<60;t++){const a=rnd(0,1)<.5?-1:1,b=rnd(0,1)<.5?-1:1,x=m.cx+a*(m.hx-rnd(4,6)),z=m.cz+b*(m.hz-rnd(4,6));if(nearPit(x,z,1.2)||E.some(e=>Math.hypot(e.x-x,e.z-z)<2.5))continue;newEnemy(x,z,false,m.id,kind);m.alive++;i++}};
  for(const k of deepPack(f))put(k,k==='spider'||k==='knight'&&f>6?2:1);
  if(f>=2)put('spit',1+(Math.random()*Math.min(3,(f-1)/2)|0));if(f>=3)put('turret',Math.random()*Math.min(3.5,1+f/3)|0);
  for(let i=0,t=0;i<n&&t<900&&E.length<MAX-60;t++){const x=m.cx+rnd(2-m.hx,m.hx-2),z=m.cz+rnd(2-m.hz,m.hz-2);if(nearPit(x,z,.8))continue;newEnemy(x,z,i%Math.max(5,10-S.floor)===4,m.id);m.alive++;i++}}
 const side=D.rooms.filter(m=>m!==st&&m!==D.exit).sort((a,b)=>b.depth-a.depth)[0];if(side)addChest(side,false);          // a small chest in the deepest side room
 pop('Floor '+S.floor,1.4);hud();
}
function nextStage(){if(!D)wave();else if(D.slope)descend()}                                                                               // dungeon picks come from levels, mid-floor
/* ---------- Gold ---------- */
/* Buys looks, never strength. It is yours the moment you touch it, whatever happens to the run after. */
const coins=[],COINS=160,PURSE=[60,40,25,10],WAVEGOLD=10;                                                                // PURSE: gold, silver, bronze, just finishing
const coinMesh=new THREE.InstancedMesh(new THREE.CylinderGeometry(.34,.34,.1,18).rotateX(Math.PI/2),new THREE.MeshLambertMaterial({color:'#ffc531',emissive:'#b87400',emissiveIntensity:.5}),COINS);coinMesh.frustumCulled=false;coinMesh.count=0;scene.add(coinMesh);
let saveT=0,goldT=0,coinArt=false;                                                                                        // no coin art if a browser still holds the sheet from before there were coins

function gain(n){if(S.mode==='lab'||!n)return;SAVE.gold+=n;S.gold+=n;clearTimeout(saveT);saveT=setTimeout(store,600);$('goldN').textContent=S.gold;goldT=2.5;purse()}
const purse=()=>{$('purse').hidden=!SAVE.gold&&!DEBUG;$('purseN').textContent=SAVE.gold.toLocaleString()};
function spill(x,y,z,n,v=4){if(S.run||S.den)return;for(let i=0;i<n&&coins.length<COINS;i++){const a=rnd(0,7),q=rnd(1,v);coins.push({x,y,z,vx:Math.cos(a)*q,vy:rnd(5,10),vz:Math.sin(a)*q,t:0,go:0})}}
function stepCoins(dt){
 for(const c of coins)if(fly(c,dt,c.lie?1.1:PULL)){if(S.mode!=='daily'||dayBook(S.day).coins++<DAYCOINS)gain(1);S.chime=S.time-S.coinT<.6?Math.min(9,(S.chime||0)+1):0;S.coinT=S.time;sfx('coin',.3,.85+S.chime*.05)||thump(900+S.chime*60,.08,.09)}
 for(let i=coins.length;i--;)if(coins[i].t>=99||(!coins[i].lie&&coins[i].t>ORBLIFE))coins.splice(i,1);
}
/* Down the hill, coins lie along the fast way through. */
function layCoins(){
 for(const g of D.segs)for(let t=2;t<g.L-1;t+=2.1){const l=g.kind==='slalom'?Math.sin((t-3)/6.5*Math.PI+Math.PI/2)*-1.7*g.s:0,[x,z]=along(g,t,l);if(!isFloor(x,z)||nearPit(x,z,.8)||coins.length>=COINS)continue;coins.push({x,y:groundY(x,z)+.75,z,vx:0,vy:0,vz:0,t:0,go:0,lie:true})}
}
function drawCoins(dt){
 if(goldT>0){goldT-=dt;$('gold').classList.toggle('on',goldT>0)}
 const dim=c=>!c.lie&&c.t>ORBLIFE-3&&!c.go?(Math.floor(c.t*8)%2?.5:.95):1;
 if(pickS&&coinArt){coinMesh.count=0;coins.forEach((c,i)=>{const k=1.05*dim(c);bN.set(c.x,c.y+(c.go?0:Math.sin(S.time*4+i*.6)*.1),c.z);pickS.pin(Math.floor(S.time*8+i*.5)&3,2,bN,k,k,cam.quaternion)});return}
 coinMesh.count=coins.length;coins.forEach((c,i)=>{o.position.set(c.x,c.y,c.z);o.rotation.set(0,S.time*4+i*.4,0);o.scale.setScalar(dim(c));o.updateMatrix();coinMesh.setMatrixAt(i,o.matrix)});coinMesh.instanceMatrix.needsUpdate=true;
}
/* XP orbs: burst out of smashed enemies, fade if you leave them, fly to you once you're close */
const ORBN=[1,1.122,1.26,1.498,1.682,2,2.245,2.52,2.997,3.364].map(n=>n*.7);                          // the pling climbs a five-note scale as the bar fills
const orbs=[],ORBS=260,ORBLIFE=11,PULL=4.6,orbMesh=new THREE.InstancedMesh(new THREE.OctahedronGeometry(.3),new THREE.MeshLambertMaterial({color:'#7a2cf0',emissive:'#7a2cf0',emissiveIntensity:.5}),ORBS);orbMesh.frustumCulled=false;orbMesh.count=0;scene.add(orbMesh);
const xpNeed=()=>15+7*(S.lvl-1);
function dropOrbs(e){for(let i=0;i<(e.big?4:1);i++){const a=rnd(0,7),v=rnd(1,e.big?5:3);orbs.push({x:e.x,y:e.y+.6,z:e.z,vx:Math.cos(a)*v,vy:rnd(4,7),vz:Math.sin(a)*v,t:0,go:0})}if(orbs.length>ORBS)orbs.splice(0,orbs.length-ORBS)}
/* One thing lying about, a gem or a coin: it bounces, then flies to you once you are close. True when you have caught it. */
function fly(b,dt,pull){
 b.t+=dt;const dx=M.x-b.x,dy=M.y-b.y,dz=M.z-b.z,d=Math.hypot(dx,dy,dz)||.01;
 if(!b.go&&b.t>.3&&d<pull+2.4*LV.magnet+R&&!M.fall)b.go=.01;
 if(b.go){b.go+=dt;const v=6+b.go*46;if(d<R+.35+v*dt){b.t=99;return true}                                             // speeds up until it outruns you
  b.x+=dx/d*v*dt;b.y+=dy/d*v*dt;b.z+=dz/d*v*dt;return false}
 if(b.lie)return false;
 b.vy-=G*dt;const nx=b.x+b.vx*dt,nz=b.z+b.vz*dt;if(isFloor(nx,nz)&&!nearPit(nx,nz,.3)){b.x=nx;b.z=nz}else{b.vx*=-.5;b.vz*=-.5}
 b.y+=b.vy*dt;const g=groundY(b.x,b.z)+.4;if(b.y<g){b.y=g;b.vy=b.vy<-3?-b.vy*.4:0;b.vx*=.6;b.vz*=.6}return false;
}
function stepOrbs(dt){
 stepCoins(dt);
 for(const b of orbs)if(fly(b,dt,PULL)){S.xp+=RL.greed?2:1;if(LV.recharge&&S.chg<1+LV.twin)S.cd-=.12*LV.recharge;if(LV.hole&&++S.orbs%25===0){for(const e of E)if(!e.mode){const x=M.x-e.x,z=M.z-e.z,d=Math.hypot(x,z)||1;if(d<10){e.awake=true;e.kx=x/d*d*4;e.kz=z/d*d*4}}S.rush=Math.max(S.rush,1.6);pop('Collapse!')}sfx('orb',.2,ORBN[Math.min(9,S.xp/xpNeed()*10|0)])||thump(500+Math.min(S.xp/xpNeed(),1)*500,.1,.09);}
 for(let i=orbs.length;i--;)if(orbs[i].t>ORBLIFE)orbs.splice(i,1);
 $('xp').firstChild.style.transform=`scaleX(${Math.min(1,S.xp/xpNeed())})`;
 if(S.xp>=xpNeed()&&!M.fall){S.xp-=xpNeed();S.lvl++;if(S.lvl%2===0||S.floor<4)S.hp=Math.min(S.max,S.hp+1); // heal every level early on, then every other
  hud();sfx('level',.6)||thump(700,.3,.4);if(avail().length)openPick();else pop('Level '+S.lvl)}
}
function drawOrbs(){
 drawCoins(1/60);
 if(pickS){orbMesh.count=0;orbs.forEach((b,i)=>{const k=1.02*(b.t>ORBLIFE-3&&!b.go?(Math.floor(b.t*8)%2?.5:.95):1);bN.set(b.x,b.y+(b.go?0:Math.sin(b.t*5)*.08),b.z);pickS.pin(Math.floor(b.t*9+i*1.7)&3,1,bN,k,k,cam.quaternion,0,GEM,.6)});pickS.end();return}   // drawDrops began the sheet
 orbMesh.count=orbs.length;orbs.forEach((b,i)=>{const k=b.t>ORBLIFE-3&&!b.go?(Math.floor(b.t*8)%2?.45:.9):1;o.position.set(b.x,b.y+(b.go?0:Math.sin(b.t*5)*.08),b.z);o.rotation.set(0,b.t*3,0);o.scale.setScalar(k);o.updateMatrix();orbMesh.setMatrixAt(i,o.matrix)});orbMesh.instanceMatrix.needsUpdate=true}

const openExit=()=>{PITS.find(p=>p.exit).shut=false;lid.visible=false;D.exit.seen=true;pop('The way down is open',1.8);sfx('hatch',.9,1,.25)||thump(330,.35,.5)};                       // a beat after the smash that did it, so you hear it
function roomCleared(m){
 S.hp=Math.min(S.max,S.hp+(m===D.exit?1:0));hud();for(const c of chests)if(c.m===m)c.shut=false;
 if(m===D.exit){if(S.floor%3)openExit();else{addChest(m,true);pop('Take the chest',1.8);sfx('pickup',.5,.8)||thump(330,.35,.5)}}                    // on boss floors the relic opens the hole
 else{const door=D.door&&D.door.id===m.id&&!D.door.used;pop(door?'A door opens':'Room cleared',1.4);if(door)sfx('gate',.9,1,.25)||thump(220,.5,.4);for(let t=0;t<40;t++){const x=m.cx+rnd(-8,8),z=m.cz+rnd(-8,8);if(nearPit(x,z,1.5))continue;const k=['rush','freeze','blast'];drops.push({kind:S.hp<S.max?'heart':k[Math.random()*3|0],x,z,y:ground(x,z).h,t:0,life:25});break}}
}
/* ---------- Chests and relics ---------- */
const chests=[];
function addChest(m,gold){
 for(let t=0;t<200;t++){const x=m.cx+(gold?rnd(-9,9):rnd(4-m.hx,m.hx-4)),z=m.cz+(gold?rnd(-9,9):rnd(4-m.hz,m.hz-4));if(nearPit(x,z,gold?4:1.8)||(gold&&Math.hypot(x-M.x,z-M.z)<4))continue;
  chests.push({m,gold,x,z,y:ground(x,z).h,shut:!gold,open:0});return}
}
/* Relics last one run and bend a rule each. You own at most one of each. */
const RELIC={
 rubber:{name:'Rubber core',say:'Bounce off an edge and your next hit does double.',g:'<circle cx="28" cy="24" r="10"/><path d="M10 12v28" stroke="#fff" stroke-width="5"/>'},
 glass:{name:'Glass heart',say:'Hit 60% harder, but lose two max health.',g:'<path d="M26 40C8 28 14 13 26 20c12-7 18 8 0 20z"/><path d="M26 18l-4 8 7 3-4 9" fill="none" stroke="#1f1a45" stroke-width="3"/>'},
 wind:{name:'Second wind',say:'The first time you would die, get back up with 3 health.',g:'<path d="M26 10v26M26 10l-10 10M26 10l10 10" stroke="#fff" stroke-width="6" fill="none"/>'},
 feather:{name:'Feather',say:'Jumps float further. Hits from the air do double.',g:'<path d="M12 40C14 20 26 10 40 11c0 14-9 25-24 25z"/>'},
 thirst:{name:'Thirst',say:'Every 30 smashed heals one health.',g:'<path d="M26 9c8 12 12 17 12 22a12 12 0 0 1-24 0c0-5 4-10 12-22z"/>'},
 clock:{name:'Slow clock',say:'Using your ability slows every enemy for 2 seconds.',g:'<circle cx="26" cy="26" r="14" fill="none" stroke="#fff" stroke-width="5"/><path d="M26 18v9l6 4" fill="none" stroke="#fff" stroke-width="4"/>'},
 echo:{name:'Echo',say:'Your ability fires again, free, half a second later.',g:'<circle cx="18" cy="26" r="7"/><path d="M29 14a17 17 0 0 1 0 24M36 9a25 25 0 0 1 0 34" fill="none" stroke="#fff" stroke-width="4"/>'},
 comet:{name:'Comet',say:'Near top speed, enemy shots break on you.',g:'<circle cx="33" cy="33" r="8"/><path d="M27 27L10 10M34 22L24 9M22 34L9 24" stroke="#fff" stroke-width="4"/>'},
 greed:{name:'Greed',say:'Every gem is worth double.',g:'<path d="M26 8l14 18-14 18-14-18z"/>'}};
const RL={},rIcon=k=>medal('#a86f00',RELIC[k].g,'#fff3d8','#c9b88a');
let relicThen=openExit;
function openRelics(title='Boss chest! Take one relic.',then=openExit){relicThen=then;
 const all=Object.keys(RELIC).filter(k=>!RL[k]),left=[];while(left.length<3&&all.length)left.push(all.splice(Math.random()*all.length|0,1)[0]);
 if(!left.length)return then();
 showPick(title,left.map(k=>({id:'re-'+k,icon:rIcon(k),name:RELIC[k].name,say:RELIC[k].say,go:()=>takeRelic(k)})));
}
function takeRelic(k){RL[k]=1;S.pick=false;$('pick').hidden=true;S.safe=Math.max(S.safe,2);applyUps();S.hp=Math.min(S.hp,S.max);hud();sfx('level',.5)||thump(520,.3,.4);relicThen()}
const shotproof=()=>RL.comet&&speed()>=T.top*.82;
const wood=new THREE.MeshLambertMaterial({color:'#9a5b22'}),goldM=new THREE.MeshLambertMaterial({color:'#ffb800',emissive:'#a86f00',emissiveIntensity:.5}),band=new THREE.MeshLambertMaterial({color:'#1f1a45'});
const chestG=[0,1].map(()=>{const g=new THREE.Group(),b=new THREE.Mesh(new THREE.BoxGeometry(2,1,1.4).translate(0,.5,0),wood),l=new THREE.Group(),lm=new THREE.Mesh(new THREE.CylinderGeometry(.7,.7,2,12,1,false,0,Math.PI).rotateZ(Math.PI/2).rotateX(-Math.PI/2).translate(0,0,.7),wood);for(const x of[-.6,.6])b.add(new THREE.Mesh(new THREE.BoxGeometry(.2,1.04,1.46).translate(x,.5,0),band));b.add(new THREE.Mesh(new THREE.BoxGeometry(.34,.4,.12).translate(0,.85,.74),band));l.position.set(0,1,-.7);l.add(lm);g.add(b,l);g.userData={b,l,lm};b.castShadow=lm.castShadow=true;g.visible=false;scene.add(g);return g});
function stepChests(dt){
 for(const c of chests){if(c.open){c.open+=dt;continue}
  if(!c.shut&&!M.fall&&Math.hypot(c.x-M.x,c.z-M.z)<R+1.3&&M.y-R<c.y+1.8){c.open=.01;S.shake=.4;haptic('MEDIUM');sfx('chest',.6)||thump(560,.35,.3);
   if(c.gold)return openRelics();
   pop('Treasure!');spill(c.x,c.y+1.2,c.z,8,6);for(let i=0;i<10+S.floor*2;i++){const a=rnd(0,7),v=rnd(2,6);orbs.push({x:c.x,y:c.y+1.2,z:c.z,vx:Math.cos(a)*v,vy:rnd(6,11),vz:Math.sin(a)*v,t:0,go:0})}S.hp=Math.min(S.max,S.hp+1);hud()}}
}
function drawChests(){
 if(chestS){chestS.begin();if(S.on||S.dead)for(const c of chests){const k=(c.gold?3.1:2.6)*(c.open?1+.28*Math.exp(-c.open*6)*Math.sin(c.open*22):c.shut?1:1+.05*Math.sin(S.time*6));
   chestS.add((c.gold?2:0)+(c.open?1:0),0,c.x,c.y,c.z,k,k,cam.quaternion,0,TINT.turret,c.shut?.45:0);blob(c.x,c.z,k*.42)}chestS.end();return}
 chestG.forEach((g,i)=>{const c=chests[i];g.visible=!!c&&(S.on||S.dead);if(!c)return;const u=g.userData;u.b.material=u.lm.material=c.gold?goldM:wood;g.position.set(c.x,c.y,c.z);g.rotation.y=Math.PI/4;const k=c.gold?1.25:1;g.scale.setScalar(k*(c.shut||c.open?1:1+.05*Math.sin(S.time*6)));u.l.rotation.x=c.open?-Math.min(1.9,c.open*7):0})}

/* ---------- Bosses: every third floor, one trait from each list. Each trait has its own part on the body and its own warning ---------- */
const BT={
 move:{charge:'Bull',hop:'Toad',roll:'Boulder',blink:'Ghost'},
 attack:{rings:'of Thunder',lobs:'of Mortars',fire:'of Embers',pull:'of the Void'},
 weak:{back:'Hit it from behind.',dizzy:'Hit it while it is dizzy.',thick:'Only your fastest hits count.',shield:'Break its shield first.'},
 twist:{split:'Splitting',summon:'Calling',rage:'Raging',mines:'Volatile'}};
const BCOL={split:'#ff6fc4',summon:'#2f9e58',rage:'#c2122f',mines:'#e07b00'};
const pickT=l=>{const k=Object.keys(BT[l]);return k[Math.random()*k.length|0]};
function rollBoss(){let b;do b={move:pickT('move'),attack:pickT('attack'),weak:pickT('weak'),twist:pickT('twist')};while((b.move==='blink'&&b.weak==='back')||(b.move==='blink'&&b.attack==='pull')||(b.move==='roll'&&b.weak==='back'));return b} // unfair pairs
const bossName=b=>`${BT.twist[b.twist]} ${BT.move[b.move]} ${BT.attack[b.attack]}`;
function spawnBoss(m,b=rollBoss()){
 const e=newEnemy(m.cx-4,m.cz-4,true,m.id,'boss',true),tier=S.den?Math.max(2,S.floor/3):S.floor/3;Object.assign(e,{b,s:3.3,hp:tier>1?18+12*tier:21,arm:0,shieldHp:3,st:'rest',tm:1.6,cyc:0,yo:0,face:Math.PI/4,m});e.mhp=e.hp;m.alive++;return e;
}
/* the body: gumdrop plus one part per trait */
function bossBody(b){
 const g=new THREE.Group(),mat=(c,o={})=>new THREE.MeshLambertMaterial({color:c,...o}),add=(geo,c,o)=>{const k=new THREE.Mesh(geo,mat(c,o));k.castShadow=true;g.add(k);return k},dark='#1f1a45',bone='#fff4dc',steel='#aab4c8';
 const body=add(new THREE.LatheGeometry([[0,0],[.46,0],[.5,.14],[.46,.42],[.32,.72],[.14,.86],[0,.9]].map(p=>new THREE.Vector2(...p)),22),b.weak==='thick'?'#7d879c':BCOL[b.twist],{side:THREE.DoubleSide});
 for(const x of[-1,1]){add(new THREE.SphereGeometry(.085,10,8).translate(x*.15,.55,.36),'#ffffff');add(new THREE.SphereGeometry(.045,8,6).translate(x*.15,.55,.435),dark);add(new THREE.BoxGeometry(.17,.035,.04).rotateZ(x*.45).translate(x*.15,.66,.38),dark)}
 if(b.move==='charge')for(const x of[-1,1])add(new THREE.ConeGeometry(.09,.42,8).rotateZ(-x*.9).translate(x*.42,.76,.12),bone);
 if(b.move==='hop')for(const x of[-1,1])add(new THREE.SphereGeometry(.24,12,8).scale(1,.55,1.5).translate(x*.42,.1,.1),BCOL[b.twist]);
 if(b.move==='roll')for(let i=0;i<10;i++){const a=i/10*Math.PI*2;add(new THREE.ConeGeometry(.07,.22,6).rotateX(Math.PI/2).translate(0,.28,.56).rotateY(a),bone)}
 if(b.move==='blink')add(new THREE.ConeGeometry(.26,.62,12).translate(0,1.05,0),'#5b2bd6');
 const top=b.move==='blink'?.62:.82;
 if(b.attack==='rings')for(const x of[-1,1])add(new THREE.SphereGeometry(.17,12,8).translate(x*.62,.3,.3),'#ffc531');
 if(b.attack==='lobs')add(new THREE.CylinderGeometry(.16,.13,.4,12).rotateX(.5).translate(0,top,-.22),dark);
 if(b.attack==='fire')for(let i=0;i<5;i++)add(new THREE.ConeGeometry(.07,.3,6).translate(0,.95,.2).rotateY(i/5*6.283),'#d6003c',{emissive:'#d6003c',emissiveIntensity:.6});
 if(b.attack==='pull')add(new THREE.TorusGeometry(.2,.07,8,14,Math.PI).rotateZ(Math.PI).translate(0,1.12,0),'#7a2cf0');
 if(b.weak==='back'){add(new THREE.SphereGeometry(.56,18,10,0,Math.PI,0,Math.PI*.6).scale(1,1.1,1).translate(0,.3,.02),steel,{side:THREE.DoubleSide,transparent:true,opacity:.75});add(new THREE.SphereGeometry(.17,12,8).translate(0,.4,-.38),'#ffe14d',{emissive:'#ffc531',emissiveIntensity:.9})}
 if(b.weak==='thick')for(const y of[.2,.48])add(new THREE.TorusGeometry(.49-(y-.2)*.35,.045,8,24).rotateX(Math.PI/2).translate(0,y,0),dark);
 if(b.twist==='summon')add(new THREE.ConeGeometry(.1,.4,10,1,true).rotateX(Math.PI/2).translate(.3,.36,.55),'#ffc531',{side:THREE.DoubleSide});
 if(b.twist==='mines')for(const x of[-.2,.2])add(new THREE.SphereGeometry(.13,10,8).translate(x,.22,-.52),dark);
 if(b.twist==='split')add(new THREE.BoxGeometry(.05,.92,1.02).translate(0,.44,0),'#ffffff');
 let sh=null;if(b.weak==='shield'){sh=new THREE.Mesh(new THREE.SphereGeometry(.78,20,14).translate(0,.42,0),new THREE.MeshBasicMaterial({color:'#2447e0',transparent:true,opacity:.32,depthWrite:false}));g.add(sh)}
 const stars=new THREE.Group();for(let i=0;i<4;i++){const k=new THREE.Mesh(new THREE.OctahedronGeometry(.09),new THREE.MeshBasicMaterial({color:'#ffe14d'}));k.position.set(Math.cos(i*1.571)*.42,0,Math.sin(i*1.571)*.42);stars.add(k)}stars.position.y=1.25;g.add(stars);
 g.userData={body,sh,stars,base:body.material.color.clone()};scene.add(g);return g;
}
/* how much of a hit gets through */
function bossMult(e){
 const w=e.b.weak;
 if(w==='back'){const a=Math.atan2(M.x-e.x,M.z-e.z)-e.face;return Math.cos(a)<-.1||e.st==='dizzy'&&Math.cos(a)<.35?1.3:.15}
 if(w==='dizzy')return e.st==='dizzy'?1.3:.15;
 if(w==='thick')return speed()>=T.top*.72?1.5:.15;
 if(e.shieldHp>0){e.shieldHp--;S.shake=.4;sfx('wall',.8,.8)||thump(1000,.3,.12);if(e.shieldHp<=0){e.shieldT=7;pop('Shield down!')}return 0}return 1.15;
}
const inRoom=(m,x,z,p)=>x>m.cx-m.hx+p&&x<m.cx+m.hx-p&&z>m.cz-m.hz+p&&z<m.cz+m.hz-p;
function slam(x,z,rad){S.shake=.7;haptic('HEAVY');sfx('slam',.7)||thump(55,.7,.35);ringT=0;ringR=rad;ring.material.color.set('#f0364f');ring.position.set(x,groundY(x,z)+.3,z);if(Math.hypot(M.x-x,M.z-z)<rad+R*.3&&M.y-R<groundY(x,z)+1.2&&!immune()&&!M.fall)hurt()}
const mark=(x,z,r,T0)=>foe.push({k:'mark',x,z,tx:x,tz:z,r,t:0,T:T0});
/* Columns are solid to a boss too (the arena has both): the nearest spot beside the one it would stand in, or null. */
const clearOf=(x,z)=>{const c=inCol(x,z,1.5);if(!c)return null;const a=x-c.x,b=z-c.z,l=Math.hypot(a,b)||.01,q=c.r+1.52;return {x:c.x+a/l*q,z:c.z+b/l*q,nx:a/l,nz:b/l}};
const beside=e=>{const p=clearOf(e.x1,e.z1);if(p){e.x1=p.x;e.z1=p.z}};
function stepBoss(e,dt){
 const b=e.b,m=e.m;e.kx=e.kz=0;if(!e.awake)return;
 if(!e.seen){e.seen=true;S.boss=e;S.hp=Math.min(S.max,S.hp+2);hud();pop(bossName(b),2.6);sfx('roar',.9)||thump(70,.7,.8)}
 if(S.freeze>0)dt*=.35;if(S.slow>0)dt*=.45;
 const mad=b.twist==='rage'&&e.hp<e.mhp*.55,k=(mad?.62:1)*(deep()<4?1.25:1),dx=M.x-e.x,dz=M.z-e.z,d=Math.hypot(dx,dz)||1,away=M.fall||roomAt(M.x,M.z)!==m.id;
 if(b.weak==='shield'&&e.shieldHp<=0&&(e.shieldT-=dt)<=0)e.shieldHp=e.half?2:3;
 const turn=r=>{const a=Math.atan2(dx,dz)-e.face,w=Math.atan2(Math.sin(a),Math.cos(a));e.face+=clamp(w,-r*dt,r*dt)},go=(st,tm)=>{e.st=st;e.tm=tm},step=(vx,vz)=>{let hitWall=false;const x=e.x+vx*dt,z=e.z+vz*dt;if(inRoom(m,x,e.z,2))e.x=x;else{hitWall=true;e.ux=-e.ux}if(inRoom(m,e.x,z,2))e.z=z;else{hitWall=true;e.uz=-e.uz}
  const p=clearOf(e.x,e.z);if(p){e.x=p.x;e.z=p.z;const v=e.ux*p.nx+e.uz*p.nz;if(v<-.3){hitWall=true;e.ux-=2*v*p.nx;e.uz-=2*v*p.nz}}return hitWall};   // a column stops a charge and turns a roll, like a wall; a graze slides past
 const mines=()=>{if(b.twist==='mines'&&(e.mt=(e.mt||0)-dt)<=0){e.mt=.55;booms.push({x:e.x,z:e.z,y:groundY(e.x,e.z),t:0,T:1.5,r:2.3,own:true})}};
 e.tm-=dt;e.yo=0;
 if(e.st==='rest'){turn(2.2);if(!away)step(dx/d*(mad?4:2.4),dz/d*(mad?4:2.4));
  if(e.tm<=0){if(away)e.tm=.4;else{
   if(b.twist==='summon'&&e.cyc%2===1&&E.filter(o=>o.rm===m.id&&!o.mode).length<9){sfx('roar',.4,1.5)||thump(740,.3,.5);for(let i=0;i<3;i++){const a=i*2.1+e.face,x=e.x+Math.cos(a)*3.2,z=e.z+Math.sin(a)*3.2;if(inRoom(m,x,z,1.5)){newEnemy(x,z,false,m.id,'grunt',true).awake=true;m.alive++}}}
   const l=d;e.ux=dx/l;e.uz=dz/l;e.cyc++;
   if(b.move==='charge')go('aim',.95*k);if(b.move==='roll')go('aim',.8*k);
   if(b.move==='hop'){go('leap',1.05*k);e.x0=e.x;e.z0=e.z;e.T=e.tm;e.x1=clamp(M.x+M.vx*.35,m.cx-m.hx+2.5,m.cx+m.hx-2.5);e.z1=clamp(M.z+M.vz*.35,m.cz-m.hz+2.5,m.cz+m.hz-2.5);beside(e);mark(e.x1,e.z1,3.4,e.T)}
   if(b.move==='blink'){go('gone',1.05*k);const a=rnd(0,7);e.x1=clamp(M.x+M.vx*.4+Math.cos(a)*1.5,m.cx-m.hx+2.5,m.cx+m.hx-2.5);e.z1=clamp(M.z+M.vz*.4+Math.sin(a)*1.5,m.cz-m.hz+2.5,m.cz+m.hz-2.5);beside(e);mark(e.x1,e.z1,3,e.tm)}}}}
 else if(e.st==='aim'){e.face=Math.atan2(e.ux,e.uz);if(e.tm<=0){go('run',b.move==='charge'?1.5:3.4);sfx('roar',.5,1.25)||thump(120,.4,.3)}}
 else if(e.st==='run'){mines();if(b.move==='charge'){e.face=Math.atan2(e.ux,e.uz);if(step(e.ux*24,e.uz*24)||e.tm<=0){S.shake=.7;sfx('pound',.7)||thump(60,.6,.3);go('dizzy',1.9)}}
  else{const w=2.2*dt;e.ux+=dx/d*w;e.uz+=dz/d*w;const l=Math.hypot(e.ux,e.uz);e.ux/=l;e.uz/=l;if(step(e.ux*12.5,e.uz*12.5)){S.shake=Math.max(S.shake,.35);sfx('wall',.8,.6)||thump(80,.4,.2)}e.face+=dt*14;if(e.tm<=0)go('dizzy',2)}}
 else if(e.st==='leap'){mines();const u=clamp(1-e.tm/e.T,0,1);e.x=e.x0+(e.x1-e.x0)*u;e.z=e.z0+(e.z1-e.z0)*u;e.yo=Math.sin(Math.PI*u)*7;if(e.tm<=0){e.yo=0;slam(e.x,e.z,3.4);go('dizzy',1.6)}}
 else if(e.st==='gone'){if(e.tm<=0){e.x=e.x1;e.z=e.z1;e.face=Math.atan2(M.x-e.x,M.z-e.z);slam(e.x,e.z,3);mines();go('dizzy',1.6)}}
 else if(e.st==='dizzy'){e.stun=.15;if(e.tm<=0)go('wind',.75*k)}
 else if(e.st==='wind'){turn(4);if(e.tm<=0){go('cast',1);const n=e.s<3?0:1;
   if(b.attack==='rings'){const c=mad?3:2;for(let i=0;i<c;i++)foe.push({k:'ring',x:e.x,z:e.z,t:-i*.75,gap:Math.atan2(dx,dz)+rnd(.95,1.6)*(i%2?1:-1),v:9});e.tm=c*.75+.6}
   if(b.attack==='lobs'){const c=(mad?8:5)+n;for(let i=0;i<c;i++){const a=rnd(0,7),q=i?rnd(2,6):0,x=clamp(M.x+M.vx*.5+Math.cos(a)*q,m.cx-m.hx+1,m.cx+m.hx-1),z=clamp(M.z+M.vz*.5+Math.sin(a)*q,m.cz-m.hz+1,m.cz+m.hz-1);foe.push({k:'lob',x0:e.x,y0:e.y+3,z0:e.z,x:e.x,y:e.y+3,z:e.z,tx:x,tz:z,t:0,T:1.2+i*.12,r:1.8})}sfx('spit',.7,.7)||thump(150,.4,.3);e.tm=1.6}
   if(b.attack==='fire'){for(let i=0;i<(mad?7:5);i++){const a=rnd(0,7),q=i?rnd(3,8):0;const x=clamp(M.x+Math.cos(a)*q,m.cx-m.hx+1.5,m.cx+m.hx-1.5),z=clamp(M.z+Math.sin(a)*q,m.cz-m.hz+1.5,m.cz+m.hz-1.5);foe.push({k:'zone',x,z,tx:x,tz:z,r:1.9,t:0,T:1.1,life:3})}e.tm=1.4}
   if(b.attack==='pull'){mark(e.x,e.z,5,1.9*k);e.tm=e.pt=1.9*k}}}
 else if(e.st==='cast'){
  if(b.attack==='pull'){if(d<17&&!M.fall&&S.shield<=0){M.vx-=dx/d*17*dt;M.vz-=dz/d*17*dt}if(e.tm<=0)slam(e.x,e.z,5)}
  if(e.tm<=0)go('rest',(1.1+(b.weak==='dizzy'?0:.3))*k)}
 e.gone=e.st==='gone';e.y=groundY(e.x,e.z)+e.yo;
}
function bossDown(e){
 spill(e.x,e.y+1.5,e.z,e.s<3?6:20,7);
 if(!S.den)for(let i=0;i<(e.s<3?8:18);i++){const a=rnd(0,7),v=rnd(2,7);orbs.push({x:e.x,y:e.y+1.5,z:e.z,vx:Math.cos(a)*v,vy:rnd(6,12),vz:Math.sin(a)*v,t:0,go:0})}
 S.shake=1;S.stop=.12;sfx('boom',1,.7)||thump(50,.8,.7);
 if(e.b.twist==='split'&&!e.half){pop('It split!');for(const a of[-1,1]){const c=spawnBoss(e.m,{...e.b});c.x=clamp(e.x+a*3,e.m.cx-e.m.hx+2.5,e.m.cx+e.m.hx-2.5);c.z=e.z;c.half=true;c.s=2.3;c.hp=c.mhp=e.mhp*(e.b.weak==='shield'||e.b.weak==='thick'?.2:.3);c.shieldHp=2;c.awake=c.seen=true;c.tm=a>0?.8:2;c.y=e.y;S.boss=c}return}
 const left=E.filter(o=>o!==e&&o.kind==='boss'&&!o.mode);if(left.length){S.boss=left[0];return}
 S.boss=null;S.bosses++;foe.length=0;for(const o of[...E])if(o!==e&&!o.mode&&o.rm===e.rm)smash(o,rnd(-5,5),9,rnd(-5,5),9);                         // its helpers go with it
 pop('Boss smashed!',2);
}
/* Picture bosses. The body shows the move (one row each), and every other trait is something it wears or carries:
   attack on its head, twist in its hand, weakness as a front shield and a target on its back, an iron collar, a bubble, or stars when dizzy. */
const BROW=Object.keys(BT.move),BTOP=[[.84,.8,.8],[.88,.76,1.2],[.95,.95,.84],[.95,.95,.95]],BHEAD=[.15,.14,0,0],BNECK=[[.48,.62],[.27,.84],[.42,1.02],[.42,.72]]; // by row: top of the head per frame, how far forward the head is, collar height and width
const dome=new THREE.Mesh(new THREE.SphereGeometry(1,24,16),new THREE.MeshBasicMaterial({color:'#7db4ff',transparent:true,opacity:.3,depthWrite:false})),domes=[dome,dome.clone(),dome.clone()];for(const k of domes){k.visible=false;scene.add(k)}
const vU=new THREE.Vector3(),vR=new THREE.Vector3(),vF=new THREE.Vector3(),vP=new THREE.Vector3(),vC=new THREE.Vector3(),STEELY=new THREE.Color('#8f9bb5'),MAD=new THREE.Color('#ff3a1a');
function bossArt(){
 if(!bossS){const a=assets.texture('sprite.bosses'),b=assets.texture('sprite.traits');if(!a||!b)return false;bossS=new SpriteSheet(a,12,4,6);partS=new SpriteSheet(b,4,3,60);scene.add(bossS.mesh,partS.mesh)}
 return true;
}
function paintBoss(e,i,rd){
 const b=e.b,row=BROW.indexOf(b.move),T0=S.time,out=e.mode,busy=e.st==='wind'||e.st==='cast',k=out?clamp((1.3-e.t)*2,.001,1):Math.min(1,e.t/.3),tall=1.5*e.s*k,z=zoom('sprite.bosses',row);
 const step=stride(e,rd,(e.st==='run'?1.5:.75)*e.s),walking=!out&&e.still<.1&&e.st!=='leap',rolling=b.move==='roll'&&e.st==='run';let fr=0,up=0,turn=0,flip=1;
 if(out)fr=b.move==='hop'?2:1;
 else if(b.move==='charge')fr=e.st==='aim'?(T0*7&1):walking?step:0;                                                           // paws the ground, then runs
 else if(b.move==='hop'){if(e.st==='leap')fr=1-e.tm/e.T<.1?1:2;else if(busy)fr=1;else if(walking)[fr,up]=leap(e.wk)}
 else if(b.move==='roll'){if(rolling||e.st==='aim')fr=2;else if(walking){fr=step?1:0;flip=step===2?-1:1}}
 else{fr=busy?2:Math.sin(T0*4)>0?1:0;up=.5+.25*Math.sin(T0*2.6)}
 vR.set(1,0,0).applyQuaternion(cam.quaternion);vU.set(0,1,0).applyQuaternion(cam.quaternion);vF.set(0,0,1).applyQuaternion(cam.quaternion);
 const view=e.vw=rolling?0:viewOf(e.face,e.vw),side=view%2?(view===1?1:-1):0;if(side)flip=1;
 if(rolling)e.roll=(e.roll||0)-rd*12.5/(.42*tall)*((e.ux-e.uz)<0?-1:1);else e.roll=0;
 turn=out?e.t*6:rolling?e.roll:e.st==='dizzy'?Math.sin(T0*7)*.12:e.st==='aim'&&b.move==='roll'?Math.sin(T0*30)*.06:walking&&!side&&b.move!=='hop'&&b.move!=='blink'?Math.cos(Math.PI/2*(e.wk-.5))*.06:0;
 const sq=busy||e.st==='aim'?1-.08*Math.abs(Math.sin(T0*16)):1+.02*Math.sin(T0*4),mad=b.twist==='rage'&&e.hp<e.mhp*.55,h=tall*z*sq,w=tall*z/Math.sqrt(sq),c=Math.cos(turn),s=Math.sin(turn);
 vC.set(e.x,e.y+up,e.z).addScaledVector(vU,h/2);
 const flash=e.flash>0,tint=flash?TINT.hit:S.freeze>0?ICE:mad?MAD:b.weak==='thick'?STEELY:null,amt=flash?2:S.freeze>0?.6:mad?.4+.2*Math.sin(T0*12):b.weak==='thick'?.42:0;
 bossS.pin(view+4*fr,row,vC,w*flip,h,cam.quaternion,turn,tint,amt);
 // x right, y up from the feet, d toward the camera, all in body heights; everything turns with the body
 const mid=h/2/tall,wear=(col,r,x,y,d,big,a=0,stretch=1)=>{const v=y-mid;vP.copy(vC).addScaledVector(vR,(x*c-v*s)*tall).addScaledVector(vU,(x*s+v*c)*tall).addScaledVector(vF,d*tall);partS.pin(col,r,vP,big*tall*stretch,big*tall,cam.quaternion,turn+a,flash?TINT.hit:null,flash?2:0)};
 const top=BTOP[row][fr]*sq,hx=side*BHEAD[row];
 wear(Object.keys(BT.attack).indexOf(b.attack),0,hx,top+.13+(busy?.05*Math.abs(Math.sin(T0*14)):0),.12,.36*(busy?1.15:1));
 wear(Object.keys(BT.twist).indexOf(b.twist),2,side?-side*.05:.43,.3+(up?0:.02*Math.sin(T0*5)),.25,.32,Math.sin(T0*3)*.12);
 if(b.weak==='back'){const f=(col,m,big)=>{vP.set(Math.sin(e.face)*m,0,Math.cos(e.face)*m);const x=vP.dot(vR),y=vP.dot(vU),d=vP.dot(vF);wear(col,1,x,.42+y*.35,d+Math.sign(d)*.08,big,0,.3+.7*Math.min(1,Math.abs(d)/Math.abs(m)*1.35))};f(0,.42,.5);f(1,-.38,.44+.05*Math.sin(T0*6))}
 if(b.weak==='thick')wear(2,1,0,BNECK[row][0]+BNECK[row][1]*.2,.1,BNECK[row][1]);
 if(e.st==='dizzy'&&!out)for(let j=0;j<4;j++){const a=T0*5+j*1.571;wear(3,1,hx+Math.cos(a)*.3,top+.3+Math.sin(a)*-.07,.16+Math.sin(a)*.12,.17)}
 const u=domes[i];if(u&&b.weak==='shield'&&e.shieldHp>0&&!out){u.visible=true;u.position.copy(vC);u.scale.setScalar(tall*.62*(1+.02*Math.sin(T0*5)));u.material.opacity=.14+.06*e.shieldHp}
 if(e.mode!==2)blob(e.x,e.z,.42*e.s*k*(1-Math.min(.5,(e.yo||0)*.07)));
}
let bossAt=0;
const bossG=new Map();
function drawBoss(){
 const art=bossArt(),rd=clamp(S.time-bossAt,0,.1);bossAt=S.time;for(const k of domes)k.visible=false;
 if(art){bossS.begin();partS.begin();if(S.on||S.dead){let i=0;for(const e of E)if(e.kind==='boss'&&(e.st!=='gone'||e.mode))paintBoss(e,i++,rd)}bossS.end();partS.end()}
 for(const [e,g] of bossG)if(art||!E.includes(e)||!(S.on||S.dead)){scene.remove(g);g.traverse(k=>{if(k.geometry){k.geometry.dispose();k.material.dispose()}});bossG.delete(e)}
 if(!S.on&&!S.dead)return;
 if(!art)for(const e of E)if(e.kind==='boss'){let g=bossG.get(e);if(!g)bossG.set(e,g=bossBody(e.b));const u=g.userData,mad=e.b.twist==='rage'&&e.hp<e.mhp*.55,sq=e.st==='wind'||e.st==='aim'?1-.12*Math.abs(Math.sin(S.time*16)):e.st==='leap'?1.12:1+.03*Math.sin(S.time*4);
  g.visible=e.st!=='gone'||e.mode;g.position.set(e.x,e.y,e.z);const z=e.s*(e.mode?clamp((1.3-e.t)*2,.001,1):Math.min(1,e.t/.3));g.scale.set(z/Math.sqrt(sq),z*sq,z/Math.sqrt(sq));g.rotation.set(e.mode?e.t*6:e.st==='run'&&e.b.move==='charge'?.25:0,e.face,e.st==='dizzy'?Math.sin(S.time*7)*.14:0);
  u.stars.visible=e.st==='dizzy';u.stars.rotation.y=S.time*5;if(u.sh){u.sh.visible=e.shieldHp>0;u.sh.material.opacity=.14+.1*Math.max(0,e.shieldHp)}
  u.body.material.color.copy(e.flash>0?TINT.hit:u.base);u.body.material.emissive.set(mad?'#ff2a00':'#000000');u.body.material.emissiveIntensity=mad?.35+.3*Math.sin(S.time*12):0}
 const e=S.boss,el=$('boss');el.hidden=!e||!e.seen;if(e){$('bossN').textContent=bossName(e.b);$('bossW').textContent=BT.weak[e.b.weak];$('bossH').style.transform=`scaleX(${clamp(e.hp/e.mhp,0,1)})`}
}
/* Steps to the marble for every floor cell, so enemies can follow you through corridors. */
let flow=new Int16Array(0),bfs=new Int32Array(0),flowT=0;
function stepDungeon(dt){
 const id=roomAt(M.x,M.z),m=D.rooms[id];
 if(m&&!m.awake){m.awake=m.seen=true;if(!S.run)for(const e of E)if(e.rm===id)e.awake=true}
 if(!M.air&&!M.fall&&!nearPit(M.x,M.z,3)&&isFloor(M.x,M.z)){S.sx=M.x;S.sz=M.z}
 if((flowT-=dt)>0||!isFloor(M.x,M.z))return;flowT=.3;
 if(flow.length!==N*N){flow=new Int16Array(N*N);bfs=new Int32Array(N*N)}flow.fill(-1);
 let a=0,b=0;const s=Math.floor(M.z+HALF)*N+Math.floor(M.x+HALF);flow[s]=0;bfs[b++]=s;
 while(a<b){const k=bfs[a++];for(const n of[k+1,k-1,k+N,k-N])if(n>=0&&n<N*N&&F[n]&&flow[n]<0){flow[n]=flow[k]+1;bfs[b++]=n}}
}
function stepDoor(){ // roll into it on purpose: a bounce off the wall isn't enough
 if(!doorOpen()||M.fall)return;const d=D.door,q=d.left?M.x-d.x:M.z-d.z,l=d.left?M.z-d.z:M.x-d.x,push=d.left?inp.sy-inp.sx:inp.sx+inp.sy;
 if(q<R+.35&&Math.abs(l)<1.6&&push>.35&&M.y<d.y+3)enterDen();
}
const dir=[0,0];
function follow(e,dx,dz,d){ // straight at you in the same room, otherwise along the flow
 dir[0]=dx/d;dir[1]=dz/d;if(!D||d<9||(roomAt(e.x,e.z)>=0&&roomAt(e.x,e.z)===roomAt(M.x,M.z)))return;
 const i=Math.floor(e.x+HALF),j=Math.floor(e.z+HALF),k=j*N+i;if(flow.length!==N*N||!(flow[k]>0))return;let best=flow[k],bx=0,bz=0;
 for(let a=-1;a<2;a++)for(let b=-1;b<2;b++){const n=k+b*N+a;if((a||b)&&F[n]&&F[k+a]&&F[k+b*N]&&flow[n]>=0&&flow[n]<best){best=flow[n];bx=a;bz=b}}
 if(bx||bz){const x=i-HALF+.5+bx-e.x,z=j-HALF+.5+bz-e.z,l=Math.hypot(x,z)||1;dir[0]=x/l;dir[1]=z/l}
}
const mapC=$('map').getContext('2d');let mapT=0;
function drawMap(){ // turned 45 degrees to match the camera
 if(!D||mapT++%5)return;const c=mapC;let k=1.3*.7071;c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,224,224);let ox=112,oy=112;
 if(D.slope){let a=1e9,b=-1e9,e=1e9,f=-1e9;for(const m of D.rooms)for(const u of[-m.hx,m.hx])for(const v of[-m.hz,m.hz]){const x=m.cx+u-m.cz-v,y=m.cx+u+m.cz+v;a=Math.min(a,x);b=Math.max(b,x);e=Math.min(e,y);f=Math.max(f,y)}k=Math.min(192/(b-a),192/(f-e));ox-=k*(a+b)/2;oy-=k*(e+f)/2}                     // the whole track, as big as fits
 c.setTransform(k,k,-k,k,ox,oy);const px=.92/k;
 const rect=(a,f)=>{c.fillStyle=f;c.fillRect(a.x0,a.z0,a.x1-a.x0,a.z1-a.z0)};
 for(const h of D.halls)if(h.a.seen||h.b.seen)rect(h,'#ffffff33');
 for(const m of D.rooms){const linked=D.slope||D.halls.some(h=>(h.a===m&&h.b.seen)||(h.b===m&&h.a.seen));if(!m.seen&&!linked)continue;rect({x0:m.cx-m.hx,x1:m.cx+m.hx,z0:m.cz-m.hz,z1:m.cz+m.hz},m.seen?(m.alive&&!D.slope?'#f0364f':D.slope?'#ffc531':'#8d8aa6'):D.slope?'#a9a4d0':'#ffffff33');
  if(m===D.exit&&m.seen){c.fillStyle=lid.visible?'#1f1a45':'#ff7a1a';const hole=PITS.find(p=>p.exit);c.beginPath();c.arc((hole.x0+hole.x1)/2,(hole.z0+hole.z1)/2,7*px,0,7);c.fill()}}
 for(const q of chests)if(q.m.seen&&!q.open){c.fillStyle='#ffb800';c.strokeStyle='#1f1a45';c.lineWidth=1.5;c.fillRect(q.x-4,q.z-4,8,8);c.strokeRect(q.x-4,q.z-4,8,8)}
 const g=D.door;if(g&&!g.used&&D.rooms[g.id].seen){c.fillStyle='#c46bff';c.beginPath();c.arc(g.x,g.z,5,0,7);c.fill()}
 c.fillStyle='#2447e0';c.strokeStyle='#fff';c.lineWidth=2.5*px;c.beginPath();c.arc(M.x,M.z,5*px,0,7);c.fill();c.stroke();
}
/* Impact bits. `power` is how much flies: 1 for ordinary hits, 1.8 for bosses and big enemies. Skipped when far away, and when the art didn't load. */
const seen=e=>bits&&Math.hypot(e.x-M.x,e.z-M.z)<20,DUSTY=new THREE.Color('#e8d3b0'),STRAW=new THREE.Color('#e3b95a');
function clang(e,vx,vz,big){ // it took the hit
 if(!seen(e))return;bits.power=big||e.big?1.8:1;const dx=e.x-M.x,dz=e.z-M.z,l=Math.hypot(dx,dz)||1,x=M.x+dx/l*R*1.3,z=M.z+dz/l*R*1.3,y=e.y+.8;
 bits.sparks(big?14:9,x,y,z,-dx/l,-dz/l,8);if(big)bits.flash(x,y+.3,z,3);else bits.flash(x,y+.2,z,2);if(e.arm>0)bits.chunks([SHARD],3,x,y,z,-dx/l,-dz/l,5,.65)}
function shatter(e,vx,vz,gen){ // it didn't
 if(!seen(e))return;bits.power=e.big||e.kind==='boss'?1.8:1;const l=Math.hypot(vx,vz)||1,x=e.x,y=e.y+.8,z=e.z,k=e.big?1.5:1,f=Math.min(l,16),near=gen<2;
 if(e.dummy)bits.chunks([STALK],near?11:5,x,y,z,vx/l,vz/l,f*.7,.75,STRAW);else if(e.sk)bits.chunks([BONE,BONE,SKULL],near?6*k:3,x,y,z,vx/l,vz/l,f*.7,.72*k);else{bits.chunks([HORN],e.kind==='grunt'&&near?2:0,x,y,z,vx/l,vz/l,f*.7,.6*k,e.kind==='grunt'?null:e.c)}
 bits.dust(near?(e.sk?3:6)*k:2,x,y,z,5,1.25*k,e.sk?DUSTY:e.dummy?STRAW:e.c,.85);if(e.arm>0)bits.chunks([SHARD],3,x,y,z,vx/l,vz/l,f*.7,.65);
 if(gen===0){bits.flash((x+M.x)/2,y+.2,(z+M.z)/2,(e.big?3.4:1.7)+f*.05);bits.sparks(4*k,x,y,z,vx/l,vz/l,f)}}
function chip(x,z,nx,nz,v){if(!bits||v<4)return;bits.power=1;const k=Math.min(1.8,v/8);if(v>8)bits.flash(x,M.y,z,1.1*k);bits.chunks([CHIP],4*k,x,M.y,z,nx,nz,5*k,.5);bits.sparks(6*k,x,M.y,z,nx,nz,8*k);bits.dust(3*k,x,M.y-.2,z,2.5,1,DUSTY)}
function smash(e,vx,vy,vz,gen){
 if(e.kind==='boss'){vx*=.3;vz*=.3;vy=11;gen=9;e.mode=1;bossDown(e)}
 if(S.den&&!e.fell)commit();if(!e.fell)shatter(e,vx,vz,gen);
 if(DEEP[e.kind])quit(e);else if(D&&S.floor>=DEEP.caller.from&&e.kind==='grunt'&&!e.raised&&!inPit(e.x,e.z)){graves.push({x:e.x,z:e.z,rm:e.rm,big:e.big,t:0});if(graves.length>40)graves.shift()}
 if(RL.thirst&&(S.ko+1)%30===0){S.hp=Math.min(S.max,S.hp+1)}
 if(!inPit(e.x,e.z)){
  if(e.el==='bomb')booms.push({x:e.x,z:e.z,y:e.y,t:0,T:.85,r:3});
  if(e.el==='split'&&E.length<MAX-4)for(const a of[-1,1]){const x=e.x+a*.7;if(!isFloor(x,e.z))continue;const c=newEnemy(x,e.z,false,e.rm,'grunt',true);c.sk=e.sk;c.s=.75;c.hp=c.mhp=e.mhp*.5;c.awake=true;c.sp*=1.25;c.c=TINT.split;if(D&&e.rm>=0)D.rooms[e.rm].alive++}
 }
 if(gen<9){ // your own hits, and the bodies they knock over, but not fire or blasts
  fillBoost();
  if(LV.embers&&Math.random()<.3*LV.embers)flame(e.x,e.z,1.8);
  const v=Math.hypot(M.vx,M.vz);if(LV.plow&&v>1&&v<T.top*1.35){const k=1+.45*LV.plow/v;M.vx*=k;M.vz*=k}}
 if(D&&!S.run&&!S.den&&!e.raised&&!inPit(e.x,e.z)){dropOrbs(e);if(e.kind!=='boss'&&(e.big||e.el))spill(e.x,e.y+.6,e.z,2)}                                                                      // raised bones give nothing, so they can't be farmed
 if(D&&e.rm>=0&&--D.rooms[e.rm].alive===0&&!S.run&&!S.den)roomCleared(D.rooms[e.rm]);
 e.mode=1;e.t=0;e.gen=gen;e.vx=vx;e.vy=vy;e.vz=vz;e.spin=rnd(6,14);S.ko++;S.combo++;S.comboT=1.3;S.best=Math.max(S.best,S.combo);
 sfx(e.big?'big':e.sk?'bones':'hit',e.big?.8:.5,(e.big?.95:.92)+Math.min(S.combo,24)*.02+rnd(-.04,.04))||thump(150+Math.min(S.combo,24)*16,.28);if(S.run&&S.combo%STREAK===0){S.run.off++;pop(S.combo+' combo! -1 second')}else if(S.combo>=5&&S.combo%5===0)pop(S.combo+' combo');
 S.shake=Math.min(.7,S.shake+(e.big?.35:.1));if(e.big)S.stop=.05;hud();haptic(e.big?'MEDIUM':'LIGHT');
 if(e.kind==='caller')for(const o of [...E])if(o.raised===e&&!o.mode)smash(o,rnd(-3,3),7,rnd(-3,3),9);                     // its bones fall apart with it
}
function hurt(){
 if(immune()||!S.on||S.run)return;
 S.hp--;S.safe=1.6;commit();S.shake=.8;haptic('HEAVY');sfx('hurt',.9)||thump(90,.5,.35);hud();
 for(const e of E)if(!e.mode){const dx=e.x-M.x,dz=e.z-M.z,d=Math.hypot(dx,dz)||1;if(d<7){e.kx=dx/d*20;e.kz=dz/d*20}}  // shove the crowd back so you can get rolling
 if(S.hp<=0)over();
}

/* ---------- Skills. Four branches plus the class branch: a core, two side skills, and a big one at the end ----------
   Within a run you find skills by levelling. Between runs, points unlock which skills can turn up at all.
   Each should change how you want to roll, not just add damage. */
const BR={heavy:['Heavy','#2447e0'],split:['Split','#c2185b'],fire:['Fire','#e8590c'],magnet:['Magnet','#7a2cf0'],cls:['Class','#b06a14']};
const UP={
 heavy:{b:'heavy',name:'Heavy',max:3,say:['Hit 25% harder and send bodies further. You turn slower.','Hit harder still. Crowds barely slow you.','Hardest hits, widest turns.'],g:'<circle cx="26" cy="26" r="13"/>'},
 tough:{b:'heavy',name:'Thick glass',max:2,cost:3,say:['One more health, and heal one now.'],g:'<path d="M26 40C8 28 14 13 26 20c12-7 18 8 0 20z"/>'},
 plow:{b:'heavy',name:'Plow',max:2,cost:3,say:['Every body you send flying speeds you up.'],g:'<path d="M12 14l14 12-14 12zM27 14l14 12-14 12z"/>'},
 quake:{b:'heavy',name:'Quake',max:1,cost:8,cap:1,say:['Land a jump and the shockwave throws everyone nearby.'],g:'<path d="M26 10v18m-7-7l7 8 7-8" fill="none" stroke="#fff" stroke-width="5"/><path d="M10 38h32" stroke="#fff" stroke-width="5"/>'},
 split:{b:'split',name:'Split',max:3,say:['Two small marbles whip around behind you.','A third small marble joins.','A fourth small marble joins.'],g:'<circle cx="26" cy="17" r="8"/><circle cx="16" cy="34" r="6"/><circle cx="36" cy="34" r="6"/>'},
 wide:{b:'split',name:'Long leash',max:2,cost:3,say:['Small marbles swing wider when you turn.'],g:'<path d="M12 34a16 16 0 0 1 28 0" fill="none" stroke="#fff" stroke-width="4"/><circle cx="12" cy="35" r="6"/><circle cx="40" cy="35" r="6"/>'},
 shell:{b:'split',name:'Steel shot',max:1,cost:3,say:['Small marbles hit twice as hard and can hurt big enemies.'],g:'<path d="M26 11l13 7v15l-13 8-13-8V18z"/>'},
 pinball:{b:'split',name:'Pinball',max:1,cost:8,cap:1,say:['Small marbles hunt nearby enemies by themselves.'],g:'<path d="M11 38l9-22 9 16 12-20" fill="none" stroke="#fff" stroke-width="5"/>'},
 fire:{b:'fire',name:'Fire trail',max:3,say:['The ground burns behind you at smashing speed.','Flames are wider and last longer.','Flames last longest and burn faster.'],g:'<path d="M27 9c2 8 11 11 11 20a12 12 0 0 1-24 0c0-6 4-8 5-13 3 2 4 4 4 7 2-4 4-8 4-14z"/>'},
 embers:{b:'fire',name:'Embers',max:2,cost:3,say:['Enemies you smash can leave a flame behind.'],g:'<circle cx="16" cy="33" r="5"/><circle cx="28" cy="20" r="6"/><circle cx="37" cy="34" r="4"/>'},
 after:{b:'fire',name:'Afterburner',max:2,cost:3,say:['Roll through your own flames for a burst of speed.'],g:'<path d="M30 9L15 29h10l-4 15 16-21H27z"/>'},
 loop:{b:'fire',name:'Ring of fire',max:1,cost:8,cap:1,say:['Close a loop with your trail and everyone inside burns.'],g:'<circle cx="26" cy="26" r="13" fill="none" stroke="#fff" stroke-width="6"/>'},
 magnet:{b:'magnet',name:'Magnet',max:3,say:['XP gems come from further away. Drops drift to you.','Pulls from further.','Pulls from furthest.'],g:'<path d="M14 12v14a12 12 0 0 0 24 0V12h-8v14a4 4 0 0 1-8 0V12z"/>'},
 drag:{b:'magnet',name:'Undertow',max:2,cost:3,say:['At speed, enemies ahead get dragged into your path.'],g:'<path d="M11 13l10 10M41 13L31 23M26 40V20" stroke="#fff" stroke-width="5"/><circle cx="26" cy="36" r="6"/>'},
 recharge:{b:'magnet',name:'Recharge',max:2,cost:3,say:['Every gem takes a moment off your ability cooldown.'],g:'<path d="M26 12a14 14 0 1 0 14 14" fill="none" stroke="#fff" stroke-width="5"/><path d="M26 5l9 7-9 7z"/>'},
 hole:{b:'magnet',name:'Collapse',max:1,cost:8,cap:1,say:['Every 25 gems, yank everyone nearby in and rush through them.'],g:'<circle cx="26" cy="26" r="6"/><path d="M26 9a17 17 0 0 1 17 17M26 43A17 17 0 0 1 9 26" fill="none" stroke="#fff" stroke-width="5"/>'},
 power:{b:'cls',name:'Mastery',max:3,say:['Your ability is stronger and comes back 12% faster.'],g:'<path d="M26 9l5 11 12 1-9 8 3 12-11-6-11 6 3-12-9-8 12-1z"/>'},
 twin:{b:'cls',name:'Double tap',max:1,cost:8,cap:1,say:['Hold two charges of your ability.'],g:'<circle cx="19" cy="26" r="8"/><circle cx="34" cy="26" r="8"/>'}};
const medal=(fill,g,rim='#ffc531',lip='#c98200')=>`<svg viewBox="0 0 52 52" aria-hidden="true"><circle cx="26" cy="26" r="25.500" fill="${lip}"/><circle cx="26" cy="25" r="24.500" fill="${rim}"/><circle cx="26" cy="26" r="20.500" fill="${fill}"/><path d="M8 22a18.500 18.500 0 0 1 36 0c-8-7-28-7-36 0z" fill="#fff" opacity=".2"/><g transform="translate(5.200 5.200) scale(.8)" fill="#fff" stroke-linecap="round" stroke-linejoin="round">${g}</g></svg>`;
const icon=(k,off)=>off?medal('#6b6592',UP[k].g,'#a9a4c4','#6f6a8f'):medal(BR[UP[k].b][1],UP[k].g);
const inBr=b=>Object.keys(UP).filter(k=>UP[k].b===b);
/* saved between runs */
const SAVE={pts:0,gold:0,own:[],cls:'archer'};try{Object.assign(SAVE,JSON.parse(localStorage.getItem('marble-save')||'{}'))}catch(e){}
tidy(SAVE);
let wiped=false;const store=()=>{if(wiped)return;try{localStorage.setItem('marble-save',JSON.stringify(SAVE))}catch(e){}mirrorSave('marble-save',JSON.stringify(SAVE))};
const owned=k=>!UP[k].cost||SAVE.own.includes(k);
const canBuy=k=>!owned(k)&&(!UP[k].cap||UP[k].b==='cls'||inBr(UP[k].b).some(j=>UP[j].cost&&!UP[j].cap&&owned(j)));
function avail(){return Object.keys(UP).filter(k=>{const u=UP[k],c=inBr(u.b)[0];return owned(k)&&LV[k]<u.max&&(k===c||LV[c]>=(u.cap&&u.b!=='cls'?2:1))})}
const LV=Object.fromEntries(Object.keys(UP).map(k=>[k,0])),minis=[],fires=[];let lastFire=[99,99];
function applyUps(){
 R=R0*(1+.14*LV.heavy);ball.scale.setScalar(R/R0);
 const n=LV.split?LV.split+1:0;while(minis.length<n)minis.push({x:M.x,y:M.y,z:M.z,vx:0,vz:0,q:new THREE.Quaternion()});minis.length=n;
 S.max=5+LV.tough-(RL.glass?2:0);S.chg=Math.min(S.chg,1+LV.twin);
 $('ups').innerHTML=Object.keys(RL).map(k=>`<li>${rIcon(k)}<span>${RELIC[k].name}</span></li>`).join('')+Object.keys(UP).filter(k=>LV[k]).map(k=>`<li>${icon(k)}<span>${UP[k].name}${LV[k]>1?` <b>${LV[k]}</b>`:''}</span></li>`).join('');hud();
}
function openPick(){
 const all=avail();if(!all.length)return nextStage();
 const left=[];while(left.length<3&&all.length)left.push(all.splice(Math.random()*all.length|0,1)[0]);
 showPick(S.mode==='dungeon'?`Level ${S.lvl}! Pick one.`:`Wave ${S.wave} cleared. Pick one.`,left.map(k=>({id:'up-'+k,icon:icon(k),name:UP[k].name+(LV[k]?' '+(LV[k]+1):''),say:UP[k].say[Math.min(LV[k],UP[k].say.length-1)],go:()=>choose(k)})));
}
let cards=[];
function showPick(title,list){
 cards=list;S.pick=true;inp.touch=null;$('knob').hidden=true;$('pickT').textContent=title;
 $('cards').innerHTML=list.map(c=>`<button id="${c.id}">${c.icon}<b>${c.name}</b><span>${c.say}</span></button>`).join('');
 const t0=performance.now();for(const c of list)$(c.id).onclick=()=>{if(performance.now()-t0>350)c.go()};                              // ignore a tap that was already on its way
 $('pick').hidden=false;
}
function choose(k){LV[k]++;if(k==='tough')S.hp++;if(k==='twin')S.chg++;S.pick=false;$('pick').hidden=true;S.safe=Math.max(S.safe,2);applyUps();sfx('pickup',.5)||thump(420,.25,.25);nextStage()}
const flame=(x,z,life,trail)=>{if(!isFloor(x,z)||inPit(x,z))return;fires.push({x,z,y:ground(x,z).h,t:0,life,trail,p:rnd(0,6)});if(fires.length>FMAX)fires.shift()};
function closeLoop(){ // did the trail just cross itself? then burn whoever is inside
 if(S.loopT>0)return;const f=fires.filter(a=>a.trail),n=f.length;
 for(let i=0;i<n-9;i++)if(Math.hypot(f[i].x-M.x,f[i].z-M.z)<1.3){const p=f.slice(i);let hits=0;
  for(const e of E)if(!e.mode){let c=false;for(let a=0,b=p.length-1;a<p.length;b=a++)if((p[a].z>e.z)!==(p[b].z>e.z)&&e.x<(p[b].x-p[a].x)*(e.z-p[a].z)/(p[b].z-p[a].z)+p[a].x)c=!c;if(c){hits++;hit(e,5,rnd(-3,3),rnd(8,12),rnd(-3,3),9);flame(e.x,e.z,.8)}}
  if(hits){pop('Ring of fire!');S.shake=.6;S.loopT=1}return}
}
/* throw (or just shove) everyone in a circle */
function burst(x,y,z,rad,kill,col,dmg=3){ringT=0;ringR=rad;ring.material.color.set(col);ring.position.set(x,y,z);S.shake=Math.max(S.shake,.6);
 for(const e of E)if(!e.mode){if(e.gone)continue;const dx=e.x-x,dz=e.z-z,d=Math.hypot(dx,dz)||.01;if(d>rad+.4*e.s)continue;e.awake=true;if(d<kill+.4*e.s&&hit(e,dmg,dx/d*14,rnd(6,10),dz/d*14,9))continue;const k=e.kind==='turret'?4:30;e.kx=dx/d*k;e.kz=dz/d*k;e.stun=Math.max(e.stun,.5)}}
function stepUps(dt){
 S.quakeT-=dt;S.loopT-=dt;
 if(LV.after&&fires.length&&!M.air){const v=Math.hypot(M.vx,M.vz);if(v>1&&v<T.top*1.7&&fires.some(f=>f.t>.7&&Math.hypot(f.x-M.x,f.z-M.z)<1.1)){const k=1+(14+14*LV.after)*dt/v;M.vx*=k;M.vz*=k}}
 if(LV.drag&&speed()>=T.smash){const v=Math.hypot(M.vx,M.vz),a=M.vx/v,b=M.vz/v,L=7+2*LV.drag;for(const e of E)if(!e.mode&&!e.gone&&e.kind!=='boss'){const dx=e.x-M.x,dz=e.z-M.z,f=dx*a+dz*b,l=-dx*b+dz*a;if(f>0&&f<L&&Math.abs(l)<2.5+LV.drag&&Math.abs(l)>.3){const p=-Math.sign(l)*7*LV.drag*dt;if(isFloor(e.x-b*p,e.z+a*p)){e.x-=b*p;e.z+=a*p}}}}
 const s=Math.hypot(M.vx,M.vz),ux=s>.5?M.vx/s:0,uz=s>.5?M.vz/s:0;
 minis.forEach((m,i)=>{ // springs to a slot behind you; loose enough to swing wide when you turn
  const side=(i%2?1:-1)*(1.9+.7*(i>>1))*(1+.45*LV.wide),back=.7+.7*(i>>1);let tx=M.x-ux*back-uz*side+(s>.5?0:side),tz=M.z-uz*back+ux*side;
  if(LV.pinball&&!M.fall){let bd=7;m.tgt=null;for(const e of E)if(!e.mode&&!e.gone&&e.t>.35&&(!e.big||LV.shell)&&Math.hypot(e.x-M.x,e.z-M.z)<9&&!minis.some(o=>o!==m&&o.tgt===e)){const d=Math.hypot(e.x-m.x,e.z-m.z);if(d<bd){bd=d;m.tgt=e}}if(m.tgt){const d=Math.max(bd,.5);tx=m.x+(m.tgt.x-m.x)/d*5;tz=m.z+(m.tgt.z-m.z)/d*5}}
  m.vx+=((tx-m.x)*34-m.vx*4+M.vx*1.5)*dt;m.vz+=((tz-m.z)*34-m.vz*4+M.vz*1.5)*dt;const v=Math.hypot(m.vx,m.vz);if(v>26){m.vx*=26/v;m.vz*=26/v}
  m.x+=m.vx*dt;m.z+=m.vz*dt;
  const g=groundY(m.x,m.z)+RM;m.y=M.fall?g:Math.max(g,m.y+(M.y-R+RM-m.y)*Math.min(1,dt*14));
  if(v>.01){ax.set(m.vz/v,0,-m.vx/v);m.q.premultiply(q.setFromAxisAngle(ax,v*dt/RM))}
  if(v>=T.smash*.6&&!M.fall)for(const e of E)if(!e.mode&&!e.gone&&e.t>.35){const dx=e.x-m.x,dz=e.z-m.z,d=Math.hypot(dx,dz)||.01;
   if(d<RM+.46*e.s&&m.y-RM<e.y+.85*e.s&&m.y+RM>e.y){if(e.mT>S.time)continue;e.mT=S.time+.3;if(e.big&&!LV.shell){e.kx+=m.vx*.5;e.kz+=m.vz*.5;m.vx*=-.4;m.vz*=-.4}else{hit(e,LV.shell?2:1.1,m.vx*.7+dx/d*3,5,m.vz*.7+dz/d*3,1);m.vx*=.85;m.vz*=.85}}}
 });
 if(LV.fire&&!M.air&&!M.fall&&speed()>=T.smash&&Math.hypot(M.x-lastFire[0],M.z-lastFire[1])>.85){lastFire=[M.x,M.z];flame(M.x,M.z,1.1+.6*LV.fire,true);if(LV.loop)closeLoop()}
 for(const f of fires)f.t+=dt;for(let i=fires.length;i--;)if(fires[i].t>fires[i].life)fires.splice(i,1);
 if(fires.length){const rad=.55+.17*LV.fire;for(const e of E)if(!e.mode&&e.t>.35&&!(e.gone&&e.kind!=='boss')){let hot=false;for(const f of fires)if(f.t<f.life&&Math.abs(f.x-e.x)<2&&Math.hypot(f.x-e.x,f.z-e.z)<rad+.3*e.s){hot=true;break}
   if(hot){e.hp-=(3.4+1.4*LV.fire)*power()*dt*(e.kind==='boss'?e.gone?0:e.b.weak==='shield'&&e.shieldHp>0?0:.3:1);e.awake=true;e.flash=Math.max(e.flash,.03);if(e.hp<=0)smash(e,rnd(-2,2),6,rnd(-2,2),9)}}}   // fire ignores armor
}
function drawUps(){
 miniMesh.count=minis.length;minis.forEach((m,i)=>{o.position.set(m.x,m.y,m.z);o.quaternion.copy(m.q);o.scale.setScalar(1);o.updateMatrix();miniMesh.setMatrixAt(i,o.matrix)});miniMesh.instanceMatrix.needsUpdate=true;
 flames.count=fires.length;fires.forEach((f,i)=>{const k=clamp((f.life-f.t)*3,0.01,1)*Math.min(1,f.t*12+.2)*(.8+.12*LV.fire),w=Math.sin(S.time*17+f.p)*.16;o.position.set(f.x,f.y,f.z);o.rotation.set(w,f.p,w);o.scale.set(k*(1-w),k*(1+w*1.6),k*(1-w));o.updateMatrix();flames.setMatrixAt(i,o.matrix)});flames.instanceMatrix.needsUpdate=true;
}

/* ---------- Classes: one tap ability each, on a cooldown ---------- */
const CLS={
 archer:{name:'Archer',col:'#0c8a5b',cd:2.4,act:'Arrow',say:'Tap to fire a piercing arrow where you\'re rolling.',g:'<path d="M15 37L33 19" fill="none" stroke="#fff" stroke-width="4"/><path d="M43 9L38 26 26 14z"/><path d="M19 33v-8l-9 8v8zM19 33h8l-8 9h-8z"/>'},
 mage:{name:'Mage',col:'#c2185b',cd:4,act:'Fireball',say:'Tap to lob a fireball at the nearest enemy ahead.',g:UP.fire.g},
 bruiser:{name:'Bruiser',col:'#e8590c',cd:5,act:'Knockback',say:'Tap to slam everyone away and clear shots. Pits and edges do the rest.',g:'<circle cx="26" cy="26" r="7"/><path d="M26 6v8M26 38v8M6 26h8M38 26h8" stroke="#fff" stroke-width="5"/>'},
 guardian:{name:'Guardian',col:'#2447e0',cd:9,act:'Shield',say:'Tap for a short shield. Turret shots bounce back.',g:'<path d="M26 8l15 5v12c0 10-7 16-15 19-8-3-15-9-15-19V13z"/>'}};
const shots=[],bolt=new THREE.InstancedMesh(new THREE.ConeGeometry(.22,1.9,6).rotateX(Math.PI/2),new THREE.MeshBasicMaterial({color:'#0c8a5b'}),12),orbF=new THREE.InstancedMesh(new THREE.SphereGeometry(.5,14,10),new THREE.MeshBasicMaterial({color:'#ff5a1a'}),6);
for(const m of[bolt,orbF]){m.frustumCulled=false;m.count=0;scene.add(m)}
const bubble=new THREE.Mesh(new THREE.SphereGeometry(1,24,16),new THREE.MeshBasicMaterial({color:'#2447e0',transparent:true,opacity:.28,depthWrite:false}));bubble.visible=false;scene.add(bubble);
const cdFor=()=>CLS[SAVE.cls].cd*(1-.12*LV.power);
function aim(){ // where you're tilting, else where you're rolling; then lean toward an enemy that's roughly that way
 let x=inp.sx-inp.sy,z=-inp.sx-inp.sy;if(Math.hypot(x,z)<.12){x=M.vx;z=M.vz}let l=Math.hypot(x,z);if(l<.05){x=-1;z=-1;l=Math.SQRT2}x/=l;z/=l;
 let best=null,bs=1e9;for(const e of E)if(!e.mode&&!e.gone){const dx=e.x-M.x,dz=e.z-M.z,d=Math.hypot(dx,dz)||.01,c=(dx*x+dz*z)/d;if(d<17&&c>.7){const w=d*(1.6-c);if(w<bs){bs=w;best=e}}}
 return {x,z,e:best};
}
function useAbility(){
 if(letFly())return false;
 if(!S.on||S.pick||M.fall||S.chg<1)return false;
 if(S.chg===1+LV.twin)S.cd=cdFor();S.chg--;if(RL.clock)S.slow=2;if(RL.echo)S.echo=.5;cast();return true;
}
function cast(){
 const a=aim(),p=LV.power;let {x,z}=a;
 if(a.e){const l=Math.hypot(a.e.x-M.x,a.e.z-M.z)||1;x=(a.e.x-M.x)/l;z=(a.e.z-M.z)/l}
 if(SAVE.cls==='archer'){const n=1+p;for(let i=0;i<n;i++){const t=Math.atan2(z,x)+(i-(n-1)/2)*.2;shots.push({k:'arrow',x:M.x,z:M.z,y:M.y,vx:Math.cos(t)*36,vz:Math.sin(t)*36,t:0})}sfx('arrow',.6)||thump(900,.2,.12)}
 if(SAVE.cls==='mage'){const tx=a.e?a.e.x:M.x+x*8,tz=a.e?a.e.z:M.z+z*8,T0=.5;shots.push({k:'ball',x:M.x,y:M.y,z:M.z,x0:M.x,y0:M.y,z0:M.z,tx,tz,ty:groundY(tx,tz)+.4,e:a.e,T0,t:0});sfx('fire',.6)||thump(260,.3,.4)}
 if(SAVE.cls==='bruiser'){burst(M.x,M.y,M.z,6.5+.8*p,3.4+.6*p,'#e8590c',2.2+.8*p);clearShots(7+p);sfx('pound',.9)||thump(80,.6,.35)}
 if(SAVE.cls==='guardian'){S.shield=Math.max(0,S.shield)+2.6+.6*p;sfx('shield',.6)||thump(380,.3,.4)}
}
function stepClass(dt){
 S.slow=Math.max(0,S.slow-dt);S.dbl=Math.max(0,S.dbl-dt);if(S.echo>0&&(S.echo-=dt)<=0&&!M.fall)cast();
 S.shield=Math.max(0,S.shield-dt);const full=1+LV.twin;if(S.chg<full&&(S.cd-=dt)<=0){S.chg++;S.cd=S.chg<full?cdFor():0;thump(660,.12,.12)}
 for(const s of shots){s.t+=dt;
  if(s.k==='arrow'){for(let n=0;n<2;n++){s.x+=s.vx*dt/2;s.z+=s.vz*dt/2;for(const e of E)if(!e.mode&&!e.gone&&Math.hypot(e.x-s.x,e.z-s.z)<.5+.46*e.s&&e.shot!==s){e.shot=s;if(!hit(e,1.6+.5*LV.power,s.vx*.35,5,s.vz*.35,1)&&e.big&&LV.power<2){s.t=9;break}}}
   if(isFloor(s.x,s.z))s.y+=(groundY(s.x,s.z)+.6-s.y)*Math.min(1,dt*20);if(s.t>.55)s.dead=true}
  else{const e=s.e;if(e&&!e.mode){s.tx=e.x;s.tz=e.z;s.ty=e.y+.4}const u=Math.min(1,s.t/s.T0);s.x=s.x0+(s.tx-s.x0)*u;s.z=s.z0+(s.tz-s.z0)*u;s.y=s.y0+(s.ty-s.y0)*u+Math.sin(Math.PI*u)*3;
   if(u>=1){s.dead=true;const w=3+.6*LV.power;burst(s.tx,s.ty,s.tz,w,w,'#ff5a1a',3.2+LV.power);sfx('boom',.8)||thump(70,.6,.4);for(let i=0;i<6;i++)flame(s.tx+Math.cos(i*1.05)*w*.6,s.tz+Math.sin(i*1.05)*w*.6,1.8)}}}
 for(let i=shots.length;i--;)if(shots[i].dead)shots.splice(i,1);
}
function drawClass(){
 let a=0,b=0;for(const s of shots){o.position.set(s.x,s.y,s.z);o.rotation.set(0,s.k==='arrow'?Math.atan2(s.vx,s.vz):0,0);o.scale.setScalar(1);o.updateMatrix();if(s.k==='arrow'){if(a<12)bolt.setMatrixAt(a++,o.matrix)}else if(b<6)orbF.setMatrixAt(b++,o.matrix)}
 bolt.count=a;orbF.count=b;bolt.instanceMatrix.needsUpdate=orbF.instanceMatrix.needsUpdate=true;
 bubble.visible=S.shield>0&&(S.shield>.7||Math.floor(S.shield*12)%2===0);bubble.position.set(M.x,M.y,M.z);bubble.scale.setScalar(R+.55);
 const full=1+LV.twin,el=$('act'),k=S.chg>=full?1:clamp(1-S.cd/cdFor(),0,1);el.style.setProperty('--k',k*360+'deg');el.classList.toggle('ready',S.chg>0);$('chg').textContent=full>1?S.chg:'';
}
function setClass(k){if(!CLS[k])k='archer';SAVE.cls=k;store();paint(CLS[k].col);$('act').style.setProperty('--c',CLS[k].col);$('actI').innerHTML=clsIcon(k);$('act').ariaLabel=CLS[k].act;for(const j in CLS)$('c-'+j).ariaPressed=j===k;$('clsSay').textContent=CLS[k].say;sayMode()}
const clsIcon=k=>medal(CLS[k].col,CLS[k].g,'#fff3d8','#c9b88a');
$('classes').innerHTML=Object.keys(CLS).map(k=>`<button id="c-${k}"><span>${clsIcon(k)}</span>${CLS[k].name}</button>`).join('');for(const k in CLS)$('c-'+k).onclick=()=>setClass(k);
$('act').addEventListener('pointerdown',e=>{e.preventDefault();useAbility()});addEventListener('keydown',e=>{if(e.code==='Space'&&S.on){e.preventDefault();if(!e.repeat)useAbility()}});
function portraits(){try{ // drawn once with the real marble and hats; the icons above stay if this fails
 const r=new THREE.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:true}),sc=new THREE.Scene(),c=new THREE.PerspectiveCamera(26,1,.1,20),g=new THREE.Group(),hs=new Rack(g,closet),m=new THREE.Mesh(new THREE.SphereGeometry(R0,36,24),new THREE.MeshStandardMaterial({map:tex,roughness:.25,metalness:.1}));
 r.setSize(192,192,false);const l=new THREE.DirectionalLight('#fff3d6',2.6);l.position.set(-2,4,4);sc.add(m,l,new THREE.HemisphereLight('#ffffff','#a58be0',2));m.rotation.set(.25,.5,.2);c.position.set(0,1.5,4.3);c.lookAt(0,.32,0);
 g.position.y=.4;g.rotation.set(.12,.45,0,'YXZ');sc.add(g);
 for(const k in CLS){paint(CLS[k].col);hs.set(k,k,CLS[k].col);const[back,mid]=frame(hs.top,4.3,.32);c.position.z=back;c.lookAt(0,mid,0);r.render(sc,c);const i=new Image();i.alt='';i.src=r.domElement.toDataURL();$('c-'+k).firstChild.replaceChildren(i)}
 r.dispose();r.forceContextLoss()}catch(e){}paint(CLS[SAVE.cls]?CLS[SAVE.cls].col:CLS.archer.col)}

/* ---------- Skill tree screen ---------- */
let sel='tough',fresh='';
const afford=k=>canBuy(k)&&SAVE.pts>=UP[k].cost;
const badge=()=>{const n=Object.keys(UP).some(afford);$('treeA').textContent=n?`Skill tree: ${SAVE.pts} to spend`:'Skill tree'};
function openTree(ran){ // ran: the run just ended, so say how it went and offer the next one from here
 fresh='';const ks=Object.keys(UP);sel=ks.find(afford)||ks.find(canBuy)||'heavy';
 $('treeT').textContent=ran?(S.mode==='dungeon'?'Floor '+S.floor:'Wave '+S.wave):'Skill tree';$('treeSay').classList.toggle('won',ran);                        // after a run the result is the headline
 $('treeSay').textContent=ran?`+${S.won} point${S.won===1?'':'s'}${S.gold?`   +${S.gold.toLocaleString()} gold`:''}${S.hat?`\n${S.hat} hat is yours!`:''}`:'Unlocked skills can turn up when you level up.';
 $('treeGo').hidden=!ran;$('treeX').textContent=ran?'Menu':'Done';$('tree').hidden=false;$('branches').scrollTop=0;drawTree();
 if(ran){$('tree').classList.add('wait');setTimeout(()=>$('tree').classList.remove('wait'),500)}                             // frantic taps from the run don't count
}
const TICK='<i class="bdg"><svg viewBox="0 0 24 24" role="img" aria-label="yours"><circle cx="12" cy="12" r="11" fill="#17a35f" stroke="#14102f" stroke-width="2"/><path d="M7 12.500l3.500 3.500L17 9" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg></i>',
 LOCK='<i class="bdg"><svg viewBox="0 0 24 24" role="img" aria-label="locked"><circle cx="12" cy="12" r="11" fill="#3a3168" stroke="#14102f" stroke-width="2"/><path d="M9 11V9a3 3 0 0 1 6 0v2" fill="none" stroke="#d9d4ee" stroke-width="2"/><rect x="7" y="11" width="10" height="7" rx="1.500" fill="#d9d4ee"/></svg></i>';
function drawTree(){
 $('pts').textContent=`${SAVE.pts} to spend`;
 $('branches').innerHTML=Object.keys(BR).map(b=>`<div class="br"><h3 style="background:${BR[b][1]}">${BR[b][0]}</h3><div>${inBr(b).map(k=>`<button data-k="${k}" class="${owned(k)?'own':canBuy(k)?'buy':'no'}${afford(k)?' can':''}" aria-pressed="${k===sel}">${icon(k,!owned(k))}${owned(k)?TICK:canBuy(k)?'':LOCK}<span>${UP[k].name}</span></button>`).join('')}</div></div>`).join('');
 for(const e of $('branches').querySelectorAll('button'))e.onclick=()=>{sel=e.dataset.k;drawTree()};
 const u=UP[sel],b=$('buy');$('selT').textContent=u.name;$('selS').textContent=u.say[0]+(u.max>1?` Up to level ${u.max}.`:'');
 b.hidden=owned(sel);b.disabled=!canBuy(sel)||SAVE.pts<u.cost;b.textContent=!canBuy(sel)?'Unlock a skill before it first':SAVE.pts<u.cost?`Costs ${u.cost} points`:`Unlock for ${u.cost} points`;$('selO').hidden=!owned(sel);$('selO').textContent=fresh===sel?'Unlocked! Now in your runs':'In your runs';badge();
}
$('buy').onclick=()=>{const u=UP[sel];if(!canBuy(sel)||SAVE.pts<u.cost)return;SAVE.pts-=u.cost;SAVE.own.push(sel);fresh=sel;store();sfx('level',.5)||thump(620,.3,.3);drawTree()};
const wardrobe=new Wardrobe({closet,save:SAVE,store,classes:CLS,skin:tex,changed(){},bought(){purse();sfx('level',.6)||thump(620,.3,.3);haptic('MEDIUM')}});$('sheetGo').onclick=()=>wardrobe.open();$('shopGo').onclick=()=>wardrobe.open(true);
/* only with the debug flag: gold for trying things on, and a fresh start. `wiped` stops anything saving again on the way out */
if(DEBUG){$('purse').onclick=$('moreGold').onclick=()=>{SAVE.gold+=1000;store();purse()};let t=0;
 $('wipe').onclick=async()=>{const b=$('wipe');clearTimeout(t);if(b.className!=='sure'){b.className='sure';b.textContent='Tap again to wipe';t=setTimeout(()=>{b.className='';b.textContent='Wipe data'},3000);return}
  wiped=true;for(const k of['marble-save','marble-tune'])try{localStorage.removeItem(k)}catch(e){}await dropSave('marble-save');location.reload()}}
$('treeA').onclick=()=>openTree(false);$('treeGo').onclick=()=>{$('tree').hidden=true;begin()};$('treeX').onclick=()=>{$('tree').hidden=true;if(!S.on)$('start').hidden=false};

/* ---------- Enemy attacks: always marked on the ground first ---------- */
const foe=[],booms=[];
function shoot(e,dx,dz,d,dt){
 const near=!D||roomAt(e.x,e.z)===roomAt(M.x,M.z);if(M.fall||!near||d>(e.kind==='spit'?15:19)){e.wind=0;return}
 if(e.kind==='spit'){if((e.atk-=dt)>0)return;e.atk=Math.max(1.7,3-.12*deep())*rnd(.85,1.2);
  const T0=1.15,k=rnd(.15,.65),tx=M.x+M.vx*T0*k,tz=M.z+M.vz*T0*k,ok=isFloor(tx,tz);foe.push({k:'lob',x0:e.x,y0:e.y+1.1,z0:e.z,x:e.x,y:e.y+1,z:e.z,tx:ok?tx:M.x,tz:ok?tz:M.z,t:0,T:T0,r:1.6});sfx('spit',.4,rnd(.92,1.08))||thump(180,.12,.2);return}
 if(e.wind>0){e.wind-=dt;if(e.wind<=0){for(let i=0;i<3;i++)foe.push({k:'bolt',x:e.x+e.ax*.9,z:e.z+e.az*.9,y:e.y+.7,vx:e.ax*15,vz:e.az*15,t:-i*.13,by:e});e.shot=S.time;e.atk=Math.max(1.6,2.8-.1*deep());sfx('shots',.35)||thump(420,.12,.1)}return}
 if((e.atk-=dt)<=0){e.wind=.85;e.ax=dx/d;e.az=dz/d}
}
const clearShots=r=>{for(const s of foe)if((s.k==='lob'||s.k==='bolt')&&Math.hypot(s.x-M.x,s.z-M.z)<r)s.dead=true};
function stepFoe(dt){
 if(S.freeze>0)return;if(S.slow>0)dt*=.5;
 for(const s of foe){s.t+=dt;if(s.t<0||s.dead)continue;
  if(s.k==='mark'){if(s.t>=s.T)s.dead=true;continue}
  if(s.k==='zone'){if(s.t>s.T+s.life)s.dead=true;else if(s.t>s.T&&Math.hypot(M.x-s.x,M.z-s.z)<s.r&&M.y-R<groundY(s.x,s.z)+.8&&!immune()&&!M.fall){hurt();if(!S.on)return}continue}
  if(s.k==='ring'){const q=s.t*s.v;if(q>26){s.dead=true;continue}const d=Math.hypot(M.x-s.x,M.z-s.z),w=Math.atan2(M.x-s.x,M.z-s.z)-s.gap;if(q>1.5&&Math.abs(d-q)<.55&&Math.cos(w)<.72&&!M.air&&roomAt(M.x,M.z)===D.exit.id&&!immune()&&!M.fall){hurt();if(!S.on)return}continue}
  if(s.k==='lob'){const u=Math.min(1,s.t/s.T);s.x=s.x0+(s.tx-s.x0)*u;s.z=s.z0+(s.tz-s.z0)*u;s.y=s.y0+(groundY(s.tx,s.tz)-s.y0)*u+Math.sin(Math.PI*u)*4;
   if(u>=1){s.dead=true;sfx('spit',.35,.6)||thump(110,.2,.15);if(Math.hypot(M.x-s.tx,M.z-s.tz)<s.r+R*.4&&M.y-R<groundY(s.tx,s.tz)+1&&!immune()&&!shotproof()&&!M.fall){hurt();if(!S.on)return}}continue}
  s.x+=s.vx*dt;s.z+=s.vz*dt;if(s.t>1.7||!isFloor(s.x,s.z)||inCol(s.x,s.z,.1)){s.dead=true;continue}s.y+=(groundY(s.x,s.z)+.6-s.y)*Math.min(1,dt*20);
  if(s.back){for(const e of E)if(!e.mode&&!e.gone&&Math.hypot(e.x-s.x,e.z-s.z)<.4+.46*e.s){hit(e,3,s.vx*.5,5,s.vz*.5,1);s.dead=true;break}continue}
  if(!M.fall&&Math.hypot(M.x-s.x,M.z-s.z)<R+.28+(S.shield>0?.5:0)&&Math.abs(M.y-s.y)<R+.6){
   if(S.shield>0){const l=Math.hypot(s.by.x-s.x,s.by.z-s.z)||1,a=s.by.mode?-s.vx:(s.by.x-s.x)/l*22,b=s.by.mode?-s.vz:(s.by.z-s.z)/l*22;s.vx=a;s.vz=b;s.back=true;s.t=0;sfx('wall',.6,1.6)||thump(900,.2,.08)}   // back to sender
   else{s.dead=true;if(!immune()&&!shotproof()){hurt();if(!S.on)return}}}}
 for(let i=foe.length;i--;)if(foe[i].dead)foe.splice(i,1);
 for(const b of booms){b.t+=dt;if(b.t<b.T)continue;b.dead=true;if(b.own){ringT=0;ringR=b.r;ring.material.color.set('#ff9d00');ring.position.set(b.x,b.y+.3,b.z)}else burst(b.x,b.y,b.z,b.r,b.r,'#ff9d00',3);sfx('boom',.7,1.1)||thump(60,.5,.35);if(Math.hypot(M.x-b.x,M.z-b.z)<b.r+R*.4&&!immune()&&!M.fall){hurt();if(!S.on)return}}
 for(let i=booms.length;i--;)if(booms[i].dead)booms.splice(i,1);
}
const flat=(g,c,op,n,ro)=>{const m=new THREE.InstancedMesh(g,new THREE.MeshBasicMaterial({color:c,transparent:true,opacity:op,depthTest:false,depthWrite:false,side:THREE.DoubleSide}),n);m.frustumCulled=false;m.renderOrder=ro;m.count=0;scene.add(m);return m};
const wRing=flat(new THREE.RingGeometry(.88,1,36).rotateX(-Math.PI/2),'#ff4d62',1,60,1),wFill=flat(new THREE.CircleGeometry(1,30).rotateX(-Math.PI/2),'#ff3b52',.45,60,1),wLine=flat(new THREE.PlaneGeometry(1,1).rotateX(-Math.PI/2).translate(0,0,.5),'#ff3b52',.55,40,1);
const foeM=new THREE.InstancedMesh(new THREE.SphereGeometry(.34,12,8),new THREE.MeshBasicMaterial({color:'#ffffff'}),160);foeM.frustumCulled=false;foeM.count=0;foeM.setColorAt(0,new THREE.Color());scene.add(foeM);
const hotM=new THREE.InstancedMesh(new THREE.ConeGeometry(.42,1.1,7).translate(0,.5,0),new THREE.MeshBasicMaterial({color:'#d6003c'}),90),arcM=flat((()=>{const g=new THREE.RingGeometry(.94,1,64,1,Math.PI/2+.77,Math.PI*2-1.54);return g.rotateX(-Math.PI/2).rotateY(Math.PI)})(),'#f0364f',.9,8,1);hotM.frustumCulled=false;hotM.count=0;scene.add(hotM);
const FC=[new THREE.Color('#0b6e64'),new THREE.Color('#f0364f'),new THREE.Color('#2447e0')];
const bU=new THREE.Vector3(),Zed=new THREE.Vector3(0,0,1),HELM={imp:[.79,.64,.06],bones:[.79,.64,-.04],big:[.8,.5,0],turret:[.8,.52,0],lord:[.79,.53,-.02]};                    // per body: how far up it sits, how wide, how far forward in a side view. All in body heights
/* Toad spit wobbles as it flies, with its drips trailing behind. */
function spitFly(){if(!extraS)return;for(const s of foe){if(s.k!=='lob'||s.t<0)continue;bU.set(s.x-(s.lx??s.x),s.y-(s.ly??s.y-.1),s.z-(s.lz??s.z)).applyQuaternion(bO.quaternion.copy(cam.quaternion).invert());if(bU.x||bU.y)s.way=Math.atan2(bU.y,bU.x)+Math.PI;s.lx=s.x;s.ly=s.y;s.lz=s.z;o.position.set(s.x,s.y,s.z);
 extraS.pin([0,1,0,2][(S.time*11+s.tx*3&3)>>>0],1,o.position,1.45,1.45,cam.quaternion,s.way||0,s.back?FC[2]:null,s.back?.7:0)}}
function drawFoe(){
 let a=0,b=0,c=0,h=0,w=0;const blot=(x,y,z,r,u)=>{if(a>=60)return;o.rotation.set(0,0,0);o.position.set(x,y+.12,z);o.scale.set(r,1,r);o.updateMatrix();wRing.setMatrixAt(a,o.matrix);o.scale.set(r*u,1,r*u);o.updateMatrix();wFill.setMatrixAt(a++,o.matrix)};
 for(const s of foe){if(s.k==='mark'){blot(s.x,groundY(s.x,s.z),s.z,s.r,s.t/s.T);continue}if(s.k==='zone'){if(s.t<s.T)blot(s.x,groundY(s.x,s.z),s.z,s.r,s.t/s.T);else for(let i=0;i<5&&h<90;i++){const turn=i*1.257+s.x,q=i?s.r*.62:0,z=s.life+s.T-s.t;o.position.set(s.x+Math.cos(turn)*q,groundY(s.x,s.z),s.z+Math.sin(turn)*q);o.rotation.set(0,turn,Math.sin(S.time*15+i)*.14);o.scale.setScalar(1.5*Math.min(1,z*3,(s.t-s.T)*6+.1));o.updateMatrix();hotM.setMatrixAt(h++,o.matrix)}continue}if(s.k==='ring'){if(s.t>0&&w<8){const q=s.t*s.v;o.position.set(s.x,groundY(s.x,s.z)+.25,s.z);o.rotation.set(0,s.gap,0);o.scale.set(q,1,q);o.updateMatrix();arcM.setMatrixAt(w++,o.matrix)}continue}if(s.k==='lob')blot(s.tx,groundY(s.tx,s.tz),s.tz,s.r,Math.min(1,s.t/s.T));if(s.t<0||b>=160||s.k==='lob'&&extraS)continue;o.position.set(s.x,s.y,s.z);o.rotation.set(0,0,0);o.scale.setScalar(s.k==='lob'?1.25:.85);o.updateMatrix();foeM.setMatrixAt(b,o.matrix);foeM.setColorAt(b++,FC[s.back?2:s.k==='lob'?0:1])}
 for(const s of booms)blot(s.x,s.y,s.z,s.r,s.t/s.T);
 for(const e of E)if(e.kind==='boss'&&e.st==='aim'&&c<40){o.position.set(e.x,e.y+.12,e.z);o.rotation.set(0,Math.atan2(e.ux,e.uz),0);o.scale.set(3.2,1,e.b.move==='charge'?26:12);o.updateMatrix();wLine.setMatrixAt(c++,o.matrix)}else if(e.wind>0&&!e.mode&&c<40){o.position.set(e.x,e.y+.12,e.z);o.rotation.set(0,Math.atan2(e.ax,e.az),0);o.scale.set(e.kind==='ram'?1.7:.25+.5*(1-e.wind/.85),1,e.kind==='ram'?e.len??21:17);o.updateMatrix();wLine.setMatrixAt(c++,o.matrix)}
 hotM.count=h;arcM.count=w;hotM.instanceMatrix.needsUpdate=arcM.instanceMatrix.needsUpdate=true;wRing.count=wFill.count=a;foeM.count=b;wLine.count=c;for(const m of[wRing,wFill,foeM,wLine])m.instanceMatrix.needsUpdate=true;foeM.instanceColor.needsUpdate=true;
}

/* ---------- Deep enemies: from floor 4 on, each kind asks for a different way of rolling ----------
   `st` is what it is doing, `tm` how long that lasts, `yo` its height off the floor. `gone` means nothing can touch it (in the air, underground). */
const gait=(e,rd,len,fast)=>{const f=stride(e,rd,len*e.s),a=Math.PI/2*((e.wk??0)-.5);return e.still<.1?[fast?1+(Math.floor(e.wk)&1):f,Math.abs(Math.sin(a))*(fast?.22:.1),Math.cos(a)*.06]:[0,0,0]};
const dizzy=e=>Math.sin(S.time*9+e.ph)*.13;
const DEEP={
 knight:{from:4,row:0,s:1.3,hp:1.5,sp:.72,h:1.9,pose:(e,rd)=>e.mode?[1,0,0]:e.stun>0&&e.awake?[0,0,dizzy(e)]:gait(e,rd,1.5)},
 ram:{from:5,row:1,s:1.35,hp:1.5,sp:.8,h:1.5,pose:(e,rd)=>{const g=gait(e,rd,e.st==='run'?2.4:1.6,true);return e.mode?[1,0,0]:e.stun>0&&e.awake?[0,0,dizzy(e)]:e.wind>0?[2,0,Math.sin(S.time*40)*.05]:g}},
 spider:{from:6,row:2,s:1.05,hp:1.1,sp:.95,h:1.6,pose:(e,rd)=>{const g=gait(e,rd,.8);return e.mode||e.st==='leap'?[2,0,0]:e.st==='crouch'||e.stun>0&&e.awake?[1,0,0]:[0,g[1]*.8,0]}},
 mole:{from:7,row:3,s:1.3,hp:1.8,sp:1.35,h:1.6,pose:e=>e.mode||e.st==='up'&&e.tm>1.9?[1,0,0]:[2,0,dizzy(e)*.5]},
 snake:{from:7,row:4,s:1.25,hp:1.3,sp:1.55,h:1.6,pose:(e,rd)=>{stride(e,rd,1.8*e.s);return e.mode?[2,0,0]:e.still<.1?[1+(Math.floor(e.wk/2)&1),0,0]:[0,0,0]}},
 caller:{from:8,row:5,s:1.3,hp:1.7,sp:.7,h:1.85,pose:(e,rd)=>{stride(e,rd,2);return [e.st==='cast'||e.mode?2:e.still<.1?1:0,.12+Math.sin(S.time*3+e.ph)*.08,0]}}};
const slime=[],graves=[],rises=[];
/* Which kinds a room gets: the newest one always turns up on its first floor, the rest are drawn at random. */
function deepPack(f){const all=Object.keys(DEEP).filter(k=>DEEP[k].from<=f),out=all.filter(k=>DEEP[k].from===f),n=f<5?1:f<7?2:3;
 const others=all.filter(k=>!out.includes(k));while(out.length<n&&others.length)out.push(...others.splice(Math.random()*others.length|0,1));return out}
/* Drop whatever it was doing: hit, stunned or smashed */
function quit(e){if(e.mk)e.mk.dead=true;for(const r of rises)if(r.by===e)r.dead=true;e.mk=null;e.st=null;e.wind=0;e.yo=0;e.gone=false;e.tm=rnd(1.4,2.6)}
/* The shield stops anything from the front, except fire and blasts. A third block, a rush or a very hard hit breaks it. */
function blocks(e,dmg,vx,vz,gen){
 const l=Math.hypot(vx,vz);if(gen>=9||!e.awake||e.stun>0||S.freeze>0||S.rush>0||S.shield>0||dmg>=3||l<.1||(vx*Math.sin(e.face)+vz*Math.cos(e.face))/l>-.45)return false;
 e.guardT=S.time+.5;e.kx+=vx*.4;e.kz+=vz*.4;sfx('wall',.6,1.5)||thump(1300,.2,.07);if(--e.guard<=0){e.guard=3;e.stun=1.6;pop('Guard broken')}return true;
}
const turnTo=(e,a,by)=>{const q=Math.atan2(Math.sin(a-e.face),Math.cos(a-e.face));e.face+=clamp(q,-by,by)};
const safeAt=(x,z,rm)=>isFloor(x,z)&&!nearPit(x,z,.9)&&(!D||roomAt(x,z)===rm);
const pound=(e,r)=>{sfx('hit',.5,.7)||thump(90,.35,.2);S.shake=Math.min(.6,S.shake+.12);if(Math.hypot(M.x-e.x,M.z-e.z)<r+R*.4&&M.y-R<e.y+1&&!immune()&&!M.fall)hurt()};
/* One step of thinking. Points `dir` where it wants to go and returns how fast. Not called while asleep, stunned or frozen. */
function prowl(e,dx,dz,d,dt,v){
 if(S.slow>0)dt*=.5;const rm=roomAt(M.x,M.z),spotted=!M.fall&&(!D||(rm>=0&&roomAt(e.x,e.z)===rm)),at=Math.atan2(dx,dz);e.tm-=dt;
 const orbit=(near,most,side)=>{const w=d<near?-1:d<most?0:1,o=d<most?side:0,a=dir[0],b=dir[1];dir[0]=a*w-b*o;dir[1]=b*w+a*o};
 if(e.kind==='knight'){turnTo(e,at,1.7*dt);return v*(spotted&&Math.cos(at-e.face)<.3?.35:1)}
 if(e.kind==='ram'){
  if(e.st==='run'){dir[0]=e.ax;dir[1]=e.az;e.face=Math.atan2(e.ax,e.az);if(e.tm<=0){quit(e);e.stun=.7;return 0}
   for(const o of E)if(o!==e&&!o.mode&&!o.gone&&o.kind==='grunt'&&!o.big&&Math.hypot(o.x-e.x,o.z-e.z)<.5*(e.s+o.s))hit(o,2.5,e.ax*13,6,e.az*13,2);      // bait it through the crowd
   return S.slow>0?8:17}
  if(e.wind>0){turnTo(e,Math.atan2(e.ax,e.az),9*dt);if((e.wind-=dt)<=0){e.wind=0;e.st='run';e.tm=1.25}return 0}
  e.face=at;if(spotted&&e.tm<=0&&d<15&&d>3){e.wind=.85;const k=.35,x=dx+M.vx*k,z=dz+M.vz*k,l=Math.hypot(x,z)||1;e.ax=x/l;e.az=z/l;e.len=1;while(e.len<21&&isFloor(e.x+e.ax*(e.len+.5),e.z+e.az*(e.len+.5))&&!inCol(e.x+e.ax*e.len,e.z+e.az*e.len,.4))e.len+=.5;sfx('roar',.25,1.9)||thump(240,.25,.2);return 0}
  if(spotted)orbit(5,9,Math.sign(Math.sin(e.ph)));return v}
 if(e.kind==='spider'){
  if(e.st==='crouch'){e.face=Math.atan2(e.x1-e.x,e.z1-e.z);if(e.tm<=0){e.st='leap';e.tm=.6;e.x0=e.x;e.z0=e.z;e.gone=true;sfx('spit',.3,1.5)||thump(500,.12,.12)}return 0}
  if(e.st==='leap'){const u=clamp(1-e.tm/.6,0,1);e.x=e.x0+(e.x1-e.x0)*u;e.z=e.z0+(e.z1-e.z0)*u;e.kx=e.kz=0;e.yo=Math.sin(Math.PI*u)*3.4;if(u>=1){quit(e);e.stun=1.15;pound(e,1.6)}return 0}
  e.face=at;if(spotted&&e.tm<=0&&d<14){const k=rnd(.3,.9),x=M.x+M.vx*k,z=M.z+M.vz*k,ok=safeAt(x,z,rm);e.x1=ok?x:M.x;e.z1=ok?z:M.z;if(!safeAt(e.x1,e.z1,rm)){e.tm=.4;return v}
   e.st='crouch';e.tm=.55;foe.push(e.mk={k:'mark',x:e.x1,z:e.z1,r:1.6,t:0,T:1.15});return 0}
  if(spotted)orbit(5,10,Math.sign(Math.sin(S.time*.8+e.ph)));return v}
 if(e.kind==='mole'){
  if(e.st==='rise'){e.x+=(e.x1-e.x)*Math.min(1,dt*7);e.z+=(e.z1-e.z)*Math.min(1,dt*7);if(e.tm<=0){e.x=e.x1;e.z=e.z1;quit(e);e.st='up';e.tm=2.3;e.face=at;pound(e,2)}return 0}
  if(e.st==='up'){if(e.tm<=0){quit(e);e.gone=true;e.tm=rnd(1.2,2.4)}return 0}
  e.gone=true;e.face=at;if(spotted&&e.tm<=0&&d<7){const k=.55,x=M.x+M.vx*k,z=M.z+M.vz*k,ok=safeAt(x,z,rm);e.x1=ok?x:M.x;e.z1=ok?z:M.z;if(!safeAt(e.x1,e.z1,rm)){e.tm=.3;return v}
   e.st='rise';e.tm=.95;foe.push(e.mk={k:'mark',x:e.x1,z:e.z1,r:2,t:0,T:.95});sfx('pound',.25,1.7)||thump(70,.4,.12);return 0}
  return v}
 if(e.kind==='snake'){
  if(spotted)orbit(4,8,Math.sin(e.ph)>0?1:-1);const w=Math.sin(S.time*4.5+e.ph)*.85,a=dir[0],b=dir[1],l=Math.hypot(1,w);dir[0]=(a-b*w)/l;dir[1]=(b+a*w)/l;turnTo(e,Math.atan2(dir[0],dir[1]),7*dt);
  if(e.tm<=0){e.tm=.16;if(!inPit(e.x,e.z)){slime.push({x:e.x,z:e.z,t:0,r:rnd(.7,.95)});if(slime.length>150)slime.shift()}}return v}
 if(e.kind==='caller'){e.face=at;
  if(e.st==='cast'){if(e.tm<=0){e.st=null;e.tm=Math.max(3,5-.15*deep())}return 0}
  if(spotted&&e.tm<=0){const near=graves.filter(g=>g.rm===e.rm&&Math.hypot(g.x-e.x,g.z-e.z)<16).slice(-3),up=E.filter(o=>o.raised===e&&!o.mode).length;
   if(near.length&&up<6){e.st='cast';e.tm=1.3;for(const g of near){graves.splice(graves.indexOf(g),1);rises.push({...g,t:0,T:1.3,by:e})}sfx('bones',.5,.6)||thump(300,.6,.25);return 0}e.tm=.5}
  if(spotted)orbit(8,13,Math.sign(Math.sin(S.time*.5+e.ph)));return v}
 return v;
}
function stepDeep(dt){
 for(const g of graves)g.t+=dt;while(graves.length&&graves[0].t>12)graves.shift();if(S.freeze>0)return;
 let slimed=false;for(const q of slime){q.t+=dt;if(!slimed&&q.t>.25&&Math.abs(q.x-M.x)<1.2&&Math.hypot(q.x-M.x,q.z-M.z)<q.r+.2)slimed=true}while(slime.length&&slime[0].t>5)slime.shift();
 if(slimed&&!M.air&&!M.fall&&!(S.rush>0)&&!(S.shield>0)){const k=Math.exp(-2.6*dt);M.vx*=k;M.vz*=k}
 for(const r of rises){if(r.dead)continue;r.t+=dt;if(r.t<r.T)continue;r.dead=true;if(E.length>=MAX-4||!isFloor(r.x,r.z))continue;
  const c=newEnemy(r.x,r.z,false,r.rm,'grunt',true);c.sk=true;c.raised=r.by;c.awake=true;c.hp=c.mhp*=.6;if(D&&r.rm>=0)D.rooms[r.rm].alive++}
 for(let i=rises.length;i--;)if(rises[i].dead)rises.splice(i,1);
}
const slimeM=flat(new THREE.CircleGeometry(1,16).rotateX(-Math.PI/2),'#7b2fd0',.6,150,1),riseM=flat(new THREE.RingGeometry(.62,1,20).rotateX(-Math.PI/2),'#ff3fa4',.95,24,1);for(const m of[slimeM,riseM])Object.assign(m.material,{depthTest:true,depthWrite:true,depthFunc:THREE.LessDepth});   // under everyone's feet, and overlapping puddles read as one
const moundM=(()=>{const m=new THREE.InstancedMesh(new THREE.DodecahedronGeometry(.42),new THREE.MeshLambertMaterial({color:'#8a5a35',flatShading:true}),80);m.frustumCulled=false;m.count=0;m.castShadow=true;scene.add(m);return m})();
function drawDeep(){
 if(!deepS){const t=assets.texture('sprite.deep');if(t){deepS=new SpriteSheet(t,12,6,90);scene.add(deepS.mesh)}}
 let a=0,b=0,c=0;o.rotation.set(0,0,0);
 for(const q of slime){if(a>=150)break;const k=q.r*Math.min(1,q.t*5+.1,(5-q.t)*2);if(k<=0)continue;o.position.set(q.x,groundY(q.x,q.z)+.07,q.z);o.scale.set(k,1,k);o.updateMatrix();slimeM.setMatrixAt(a++,o.matrix)}
 for(const r of rises){if(b>=24)break;const k=.35+.6*r.t/r.T;o.position.set(r.x,groundY(r.x,r.z)+.1,r.z);o.scale.set(k,1,k);o.updateMatrix();riseM.setMatrixAt(b++,o.matrix)}
 for(const e of E)if(e.kind==='mole'&&e.gone&&!e.mode)for(let i=0;i<5&&c<80;i++){ // a rolling heap of earth
  const w=i*1.257+e.ph,q=i?.5:0,j=e.awake?Math.abs(Math.sin(S.time*(e.st==='rise'?26:11)+i*2))*.16:0;o.position.set(e.x+Math.cos(w)*q,e.y+(i?.06:.2)+j,e.z+Math.sin(w)*q);o.rotation.set(w,i,S.time*(e.awake?2:0)+i);o.scale.setScalar(i?.75:1.35);o.updateMatrix();moundM.setMatrixAt(c++,o.matrix)}
 slimeM.count=a;riseM.count=b;moundM.count=c;for(const m of[slimeM,riseM,moundM])m.instanceMatrix.needsUpdate=true;
}

/* ---------- Drops: timed pickups that pull you across the arena ---------- */
const DROP={rush:{say:'Rush!',bg:'#f0364f',glow:'#ffc531'},freeze:{say:'Freeze!',bg:'#2447e0',glow:'#3fa8ff'},blast:{say:'Blast!',bg:'#ff7a1a',glow:'#ff7a1a'},heart:{say:'+1 health',bg:'#ffffff',glow:'#ff4a6a'}};
const DROPLIFE=12,RUSH=5,FREEZE=4.5,drops=[];
for(const k in DROP){const c=document.createElement('canvas');c.width=c.height=128;const x=c.getContext('2d'),d=DROP[k];
 x.lineJoin=x.lineCap='round';x.beginPath();x.arc(64,64,56,0,7);x.fillStyle=d.bg;x.fill();x.lineWidth=8;x.strokeStyle='#1f1a45';x.stroke();x.fillStyle=x.strokeStyle='#fff';
 if(k==='rush'){x.fillStyle='#ffc531';x.beginPath();for(const p of[[74,18],[36,72],[60,72],[52,110],[92,54],[67,54]])x.lineTo(...p);x.fill()}
 if(k==='freeze'){x.lineWidth=9;for(let i=0;i<3;i++){const a=i*Math.PI/3,u=Math.cos(a)*36,v=Math.sin(a)*36;x.beginPath();x.moveTo(64-u,64-v);x.lineTo(64+u,64+v);x.stroke()}}
 if(k==='blast'){x.beginPath();for(let i=0;i<16;i++){const a=i*Math.PI/8,l=i%2?18:42;x.lineTo(64+Math.cos(a)*l,64+Math.sin(a)*l)}x.fill()}
 if(k==='heart'){x.fillStyle='#f0364f';x.beginPath();x.moveTo(64,98);x.bezierCurveTo(8,62,30,22,64,46);x.bezierCurveTo(98,22,120,62,64,98);x.fill()}
 const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;d.mat=new THREE.SpriteMaterial({map:t});d.url=`url(${c.toDataURL()})`}
/* The painted versions: row 0 is the four pickups in DROP's order, row 1 the XP gem turning, row 2 the coin. */
const glowM=(()=>{const c=document.createElement('canvas');c.width=c.height=64;const x=c.getContext('2d'),g=x.createRadialGradient(32,32,2,32,32,32);g.addColorStop(0,'#fff');g.addColorStop(.5,'#777');g.addColorStop(1,'#000');x.fillStyle=g;x.fillRect(0,0,64,64);const map=new THREE.CanvasTexture(c);map.colorSpace=THREE.SRGBColorSpace;
 const m=new THREE.InstancedMesh(new THREE.PlaneGeometry(2,2).rotateX(-Math.PI/2),new THREE.MeshBasicMaterial({map,opacity:.75,blending:THREE.AdditiveBlending,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-6,polygonOffsetUnits:-6}),6);m.frustumCulled=false;m.count=0;m.renderOrder=2;scene.add(m);return m})(),glowC=new THREE.Color(),COLD=new THREE.Color('#1f8dff'),GEM=new THREE.Color('#ff35e0');   // the last two push the ice and gems away from blue and purple stone
function pickArt(){
 const t=assets.texture('sprite.pickups');if(!t||pickS)return;const rows=Math.round(4*t.image.height/t.image.width);coinArt=rows>2;pickS=new SpriteSheet(t,4,rows,ORBS+COINS+6);scene.add(pickS.mesh);const im=t.image,q=im.width/4;
 Object.keys(DROP).forEach((k,i)=>{const c=document.createElement('canvas');c.width=c.height=128;const x=c.getContext('2d');x.beginPath();x.arc(64,64,58,0,7);x.fillStyle='#1f1a45';x.fill();x.lineWidth=7;x.strokeStyle=DROP[k].glow;x.stroke();x.drawImage(im,i*q,0,q,q,18,18,92,92);DROP[k].url=`url(${c.toDataURL()})`});   // for the edge of the screen
}
const dropSp=[0,1,2,3,4,5].map(()=>{const p=new THREE.Sprite(DROP.rush.mat);p.visible=false;p.renderOrder=4;scene.add(p);return p});
const ring=new THREE.Mesh(new THREE.RingGeometry(.86,1,48).rotateX(-Math.PI/2),new THREE.MeshBasicMaterial({color:'#ff7a1a',transparent:true,side:THREE.DoubleSide,depthTest:false}));ring.visible=false;scene.add(ring);let ringT=9,ringR=9;
function addDrop(kind){
 const all=S.hp<4?['rush','freeze','blast','heart','heart']:['rush','freeze','blast'],free=all.filter(k=>!drops.some(d=>d.kind===k));
 for(let t=0;t<40;t++){const x=(D?M.x:0)+rnd(-20,20),z=(D?M.z:0)+rnd(-20,20),d=Math.hypot(x-M.x,z-M.z);if(d<8||d>24||nearPit(x,z,1.5)||![-1.5,1.5].every(a=>isFloor(x+a,z)&&isFloor(x,z+a)))continue;
  drops.push({kind:kind||free[Math.random()*free.length|0],x,z,y:ground(x,z).h,t:0,life:DROPLIFE});thump(520,.12,.2);return}
}
function take(k){
 if(bits){bits.power=1;const c=glowC.set(DROP[k].glow).clone();bits.sparks(12,M.x,M.y,M.z,0,0,0,c);bits.flash(M.x,M.y+.4,M.z,2,c)}
 pop(DROP[k].say);sfx('pickup',.6)||thump(620,.3,.3);
 if(k==='rush')S.rush=RUSH;if(k==='freeze')S.freeze=FREEZE;if(k==='heart'){S.hp=Math.min(S.max,S.hp+1);hud()}
 if(k==='blast')burst(M.x,M.y,M.z,9,9,'#ff7a1a',4+.5*deep());clearShots(9);
}
function stepDrops(dt){
 S.rush=Math.max(0,S.rush-dt);S.freeze=Math.max(0,S.freeze-dt);
 if(!S.run&&(S.dropT-=dt)<=0&&drops.length<2){addDrop();S.dropT=rnd(7,11)}
 for(const d of drops){d.t+=dt;if(LV.magnet){const x=M.x-d.x,z=M.z-d.z,l=Math.hypot(x,z);if(l<4+2.5*LV.magnet&&l>.1&&isFloor(d.x+x/l*.3,d.z+z/l*.3)){d.x+=x/l*7*dt;d.z+=z/l*7*dt;d.y=groundY(d.x,d.z)}}if(!M.fall&&Math.hypot(d.x-M.x,d.z-M.z)<R+1&&Math.abs(M.y-d.y)<3){d.t=99;take(d.kind)}}
 for(let i=drops.length;i--;)if(drops[i].t>drops[i].life)drops.splice(i,1);
}
const pv=new THREE.Vector3(),fars=[...document.querySelectorAll('.far')];
function drawDrops(){
 const w=innerWidth,h=innerHeight,kinds=Object.keys(DROP);let lit=0;pickS?.begin();
 dropSp.forEach((p,i)=>{const d=drops[i],f=fars[i];p.visible=!!d&&!(d.t>d.life-3&&Math.floor(d.t*7)%2);if(!d||!S.on){f.hidden=true;return}
  p.material=DROP[d.kind].mat;p.scale.setScalar(2*Math.min(1,d.t*4+.05));p.position.set(d.x,d.y+1.4+Math.sin(d.t*4)*.18,d.z);
  if(pickS&&p.visible){const k=2.1*Math.min(1,d.t*4+.05),sq=1+.05*Math.sin(d.t*4+1);pickS.pin(kinds.indexOf(d.kind),0,p.position,k/sq,k*sq,cam.quaternion,Math.sin(d.t*2.3)*.1,d.kind==='freeze'?COLD:null,d.kind==='freeze'?.55:0);
   const g=ground(d.x,d.z);bN.set(-g.gx,1,-g.gz).normalize();bO.position.set(d.x,g.h,d.z).addScaledVector(bN,.12);bO.quaternion.setFromUnitVectors(bUp,bN);bO.scale.setScalar(2.1+.2*Math.sin(d.t*4));bO.updateMatrix();glowM.setMatrixAt(lit,bO.matrix);glowM.setColorAt(lit++,glowC.set(DROP[d.kind].glow));blob(d.x,d.z,.5)}
  pv.copy(p.position).project(cam);const x=(pv.x+1)/2*w,y=(1-pv.y)/2*h,off=x<10||x>w-10||y<10||y>h-60;f.hidden=!off||!p.visible;                    // off screen: pin its icon to the edge
  if(off){f.style.backgroundImage=DROP[d.kind].url;const X=clamp(x,42,w-42),Y=clamp(y,190,h-190);f.style.transform=`translate(${X}px,${Y}px)`;f.style.setProperty('--a',Math.atan2(y-Y,x-X)+'rad');f.style.setProperty('--c',DROP[d.kind].glow)}if(pickS)p.visible=false});
 glowM.count=lit;if(lit){glowM.instanceMatrix.needsUpdate=true;glowM.instanceColor.needsUpdate=true}
 ringT+=1/60;ring.visible=ringT<.45;if(ring.visible){ring.scale.setScalar(.5+ringT/.45*ringR);ring.material.opacity=1-ringT/.45}
 for(const [k,m] of [['rush',RUSH],['freeze',FREEZE]]){const el=$('fx').querySelector('.'+k);el.hidden=!(S[k]>0);if(S[k]>0)el.firstChild.style.transform=`scaleX(${S[k]/m})`}
}

/* ---------- Marble physics: gravity, slope contact, tilt force ---------- */
/* Turn grip: swing the direction of travel toward the push while keeping speed, so turning doesn't kill momentum. */
function steer(ax,az,dt){
 const a=Math.hypot(ax,az),s=Math.hypot(M.vx,M.vz);if(M.air||onIce||loose>0||a<.5||s<.5||!T.turn)return;
 const ux=ax/a,uz=az/a;let f=M.vx*ux+M.vz*uz,l=-M.vx*uz+M.vz*ux;
 l*=Math.exp(-T.turn*(1-.13*LV.heavy)*Math.min(1,a/T.accel)*dt);if(f>=0)f=Math.sqrt(Math.max(0,s*s-l*l));
 M.vx=f*ux-l*uz;M.vz=f*uz+l*ux;
}
function stepBall(dt){
 if(M.fall){M.fall+=dt;M.vy-=G*dt;M.y+=M.vy*dt;const p=M.pit;M.x+=(clamp(M.x,p.x0+R,p.x1-R)-M.x)*.1;M.z+=(clamp(M.z,p.z0+R,p.z1-R)-M.z)*.1;if(M.fall>.7){if(p.exit){if(S.run)return finish();if(S.den)return leaveDen(true);S.hp=Math.min(S.max,S.hp+1);hud();return S.floor%3?descend():bonus()}if(S.run){S.run.pen+=2;[S.sx,S.sz]=p.out;pop('Pit! +2 seconds');return place()}place();if(!$('tune').hidden)return;S.hp--;commit();S.shake=.6;pop('Mind the pit');hud();if(S.hp<=0)over()}return}
 if(stuck(dt))return;flicked(dt);
 let ax=(inp.sx-inp.sy)*Math.SQRT1_2*T.accel*(S.rush>0?1.4:1),az=(-inp.sx-inp.sy)*Math.SQRT1_2*T.accel*(S.rush>0?1.4:1);                                  // screen to world, camera sits at 45 degrees
 if(ax*M.vx+az*M.vz<0){ax*=1.6;az*=1.6}                                                                                 // extra bite when turning back
 if(loose>0)loose-=dt;const was=onIce;onIce=!M.air&&!!iceAt(M.x,M.z);if(onIce&&!was){thump(900,.12,.2);haptic('LIGHT')}
 const grip=onIce?.28:M.air||loose>0?.35:1,drag=onIce?0:T.accel/T.top*grip;
 steer(ax,az,dt);
 M.vx+=(ax*grip-M.vx*drag)*dt;M.vz+=(az*grip-M.vz*drag)*dt;M.vy-=G*(RL.feather?.62:1)*dt;
 M.x+=M.vx*dt;M.y+=M.vy*dt;M.z+=M.vz*dt;
 for(const a of['x','z']){const v=M['v'+a],s=Math.sign(v);if(!s||isFloor(M.x+(a==='x'?s*R:0),M.z+(a==='z'?s*R:0)))continue; // bounce off the edge of the floor
  const st=strip(a,M[a]+s*R,a==='x'?M.z:M.x,s),va=Math.abs(v);
  if(st?.web&&!held&&va>2){M[a]=st.at-s*(R+.001);stickBall(st,a==='x'?-s:0,a==='z'?-s:0);return}
  if(st?.vine&&springy(st,va)){M[a]=st.at-s*(R+.001);M['v'+a]=-s*sprung(va);st.hit=S.time;st.spot=a==='x'?M.z:M.x;boing(M.x+(a==='x'?s*R:0),M.z+(a==='z'?s*R:0),a==='x'?-s:0,a==='z'?-s:0,va);continue}
  if(va>4)knock=S.time;if(a==='x')chip(M.x+s*R,M.z,-s,0,Math.abs(v));else chip(M.x,M.z+s*R,0,-s,Math.abs(v));
  M[a]=(s>0?Math.floor(M[a]+R+HALF):Math.ceil(M[a]-R+HALF))-HALF-s*(R+.001);if(Math.abs(v)>3)sfx('wall',Math.min(.6,Math.abs(v)*.035),rnd(.94,1.06))||thump(70,.2,.1);if(RL.rubber&&Math.abs(v)>3)S.dbl=2.5;M['v'+a]*=RL.rubber?-.95:st?-.85:-.6;if(st&&va>4)loose=.2}
 const c=inCol(M.x,M.z,R);if(c&&M.y<c.y+COLH){const dx=M.x-c.x,dz=M.z-c.z,d=Math.hypot(dx,dz)||.01,nx=dx/d,nz=dz/d,v=M.vx*nx+M.vz*nz;M.x=c.x+nx*(c.r+R+.001);M.z=c.z+nz*(c.r+R+.001);
  if(c.vine&&v<0&&springy(c,-v)){const k=sprung(-v)-v;M.vx+=k*nx;M.vz+=k*nz;c.hit=S.time;boing(M.x-nx*R,M.z-nz*R,nx,nz,-v)}
  else if(v<0){if(v<-4)knock=S.time;chip(M.x-nx*R,M.z-nz*R,nx,nz,-v);if(v<-3){sfx('wall',Math.min(.6,-v*.035),rnd(.8,.9))||thump(70,.2,.1);if(RL.rubber)S.dbl=2.5}const k=RL.rubber?1.95:1.6;M.vx-=k*v*nx;M.vz-=k*v*nz}}
 if(!isFloor(M.x,M.z))return place();
 mudDrag(dt);
 const p=inPit(M.x,M.z);
 if(p){M.air=true;if(M.y<p.y+R-.45){M.fall=.001;M.pit=p;M.vx*=.3;M.vz*=.3;thump(200,.3,.6)}return}
 const g=ground(M.x,M.z),h=g.h+R;
 if(M.y<=h){const l=1/Math.hypot(g.gx,1,g.gz),nx=-g.gx*l,ny=l,nz=-g.gz*l,vn=M.vx*nx+M.vy*ny+M.vz*nz;
  if(vn<0){const b=vn<-7?1.25:1;M.vx-=b*vn*nx;M.vy-=b*vn*ny;M.vz-=b*vn*nz;if(vn<-7){if(bits)bits.power=1;bits?.dust(9,M.x,h-R+.25,M.z,0,1.3,DUSTY,.8,6.5);if(LV.quake&&S.quakeT<=0){S.quakeT=.5;burst(M.x,M.y,M.z,7,5,'#2447e0')}sfx('wall',.45,.55)||thump(60,.35,.14);S.shake=Math.min(.6,S.shake+.2)}}
  M.y=h;M.air=false}
 else if(M.y>h+.12)M.air=true;
}

/* ---------- Horde ---------- */
const HOLE={x:0,z:0,r:3};                                                                                              // the crowd walks round the arena's open way out
function stepCrowd(dt){
 const sp=speed();
 for(let i=0;i<E.length;i++){const e=E[i];e.t+=dt;
  if(e.mode){ // flying or falling
   if(e.hung){e.vx=e.vy=e.vz=e.spin=0;if(e.t>1.3)e.dead=true;continue}                                               // stuck on a web, until it fades
   e.vy-=G*dt;e.x+=e.vx*dt;e.y+=e.vy*dt;e.z+=e.vz*dt;
   if(e.mode===1){const g=ground(e.x,e.z);if(isFloor(e.x,e.z)&&!inPit(e.x,e.z)&&e.y<g.h){e.y=g.h;e.vy=Math.abs(e.vy)*.4;e.vx*=.6;e.vz*=.6}
    if(e.gen<2+LV.heavy&&e.t<.5&&Math.hypot(e.vx,e.vz)>5)for(const o of E)if(!o.mode&&!o.big&&o.by!==e&&Math.hypot(o.x-e.x,o.y-e.y,o.z-e.z)<(.95+.12*LV.heavy)*e.s){o.by=e;hit(o,1.1+.3*LV.heavy,e.vx*.75,rnd(4,7),e.vz*.75,e.gen+1)}} // bowled bodies knock others down
   const b=e.mode===1&&!e.hung&&vineAt(e.x,e.z,.4*e.s);if(b&&b.o.web){e.hung=true;e.t=0;b.o.hit=S.time;b.o.spot=b.nx?e.z:e.x}else if(b&&e.y<groundY(e.x,e.z)+COLH){const v=e.vx*b.nx+e.vz*b.nz;if(v<0){e.vx-=2.1*v*b.nx;e.vz-=2.1*v*b.nz;e.x+=b.nx*.2;e.z+=b.nz*.2;e.vy=Math.max(e.vy,4);e.t=Math.min(e.t,.15);b.o.hit=S.time;b.o.spot=b.nx?e.z:e.x}}   // thrown back, and bowling again
   if(e.t>1.3)e.dead=true;continue}
  if(e.t<.35)continue;
  let dx=M.x-e.x,dz=M.z-e.z,d=Math.hypot(dx,dz)||1;e.stun-=dt;e.flash-=dt;
  if(e.kind==='boss'){stepBoss(e,dt);if(!S.on)return;if(e.gone||e.mode)continue}else{
  const still=S.freeze>0||!e.awake||e.stun>0;if(!still&&(e.kind==='spit'||e.kind==='turret'))shoot(e,dx,dz,d,dt);
  let v=still||e.kind==='turret'?0:(S.slow>0?.35:1)*(T.espeed+(D?(deep()-1)*.1+Math.max(0,deep()-3)*.25:0))*e.sp;follow(e,dx,dz,d);if(DEEP[e.kind]&&!still){v=prowl(e,dx,dz,d,dt,v);if(!S.on)return}if(v&&mudAt(e.x,e.z))v*=.4;if(e.kind==='spit'){const w=d<6.5?-1:d<11?0:1,o=d<11?.5*Math.sign(Math.sin(e.ph)):0,a=dir[0],b=dir[1];dir[0]=a*w-b*o;dir[1]=b*w+a*o}let mx=dir[0]*v,mz=dir[1]*v;
  if(e.awake&&!e.gone&&e.st!=='run')for(let j=0;j<E.length;j++){const o=E[j];if(o===e||o.mode||o.gone)continue;const qx=e.x-o.x,qz=e.z-o.z,r=.5*(e.s+o.s),q=qx*qx+qz*qz;if(q<r*r&&q>1e-6){const l=Math.sqrt(q),f=(r-l)/l*9;mx+=qx*f;mz+=qz*f}}
  const nx=e.x+(mx+e.kx)*dt,nz=e.z+(mz+e.kz)*dt;let wall=false;if(isFloor(nx+Math.sign(nx-e.x)*.5,e.z))e.x=nx;else wall=true;if(isFloor(e.x,nz+Math.sign(nz-e.z)*.5))e.z=nz;else wall=true;
  const post=!e.gone&&(inCol(e.x,e.z,.4*e.s)||S.den&&S.den.open&&Math.hypot(e.x,e.z)<3+.4*e.s&&HOLE);if(post){const a=e.x-post.x,b=e.z-post.z,l=Math.hypot(a,b)||.01,q=post.r+.4*e.s;e.x=post.x+a/l*q;e.z=post.z+b/l*q;if(post===HOLE){const w=(a*dz-b*dx<0?1:-1)*v*.7*dt/l;e.x+=b*w;e.z-=a*w}if((mx+e.kx)*a+(mz+e.kz)*b<-.5*l*Math.hypot(mx+e.kx,mz+e.kz))wall=true}                 // slides round, unless it hit square on
  const vb=wall&&Math.hypot(e.kx,e.kz)>4&&vineAt(e.x,e.z,.6+.4*e.s);if(vb){const into=e.kx*vb.nx+e.kz*vb.nz;if(vb.o.web){e.kx=e.kz=0;e.stun=Math.max(e.stun,e.big?1.5:3)}else if(into<0){e.kx-=2.1*into*vb.nx;e.kz-=2.1*into*vb.nz}vb.o.hit=S.time;vb.o.spot=vb.nx?e.z:e.x;wall=false}
  if(wall&&Math.hypot(e.kx,e.kz)>11){const a=-e.kx*.3,b=-e.kz*.3;e.kx=e.kz=0;if(hit(e,2,a,6,b,9))continue}                      // slammed into the edge
  if(wall&&e.st==='run'){quit(e);e.stun=1.7;S.shake=Math.min(.6,S.shake+.25);sfx('wall',.6,.7)||thump(70,.4,.2)}                 // a ram that finds the edge knocks itself silly
  const k=Math.exp(-(iceAt(e.x,e.z)?1:5)*dt);e.kx*=k;e.kz*=k;if(e.awake&&!DEEP[e.kind])e.face=Math.atan2(dx,dz);
  if(!e.gone&&inPit(e.x,e.z)){e.fell=Math.hypot(e.kx,e.kz)<3;smash(e,mx*.5,0,mz*.5,9);e.mode=2;continue}
  e.y=ground(e.x,e.z).h}
  if(!S.on||M.fall||e.gone)continue;
  dx=e.x-M.x;dz=e.z-M.z;d=Math.hypot(dx,dz)||.01;const reach=R+.46*e.s;
  if(d<reach&&M.y-R<e.y+(S.run?1.6:.85)*e.s&&M.y+R>e.y){
   const nx=dx/d,nz=dz/d,vn=M.vx*nx+M.vz*nz;
   if(e.kind==='boss'){const p=reach-d;let ox=-nx,oz=-nz;if(!isFloor(M.x+ox*(p+R+.3),M.z+oz*(p+R+.3))){ox=e.m.cx-e.x;oz=e.m.cz-e.z;const l=Math.hypot(ox,oz)||1;ox/=l;oz/=l}               // never pinned: slide you out, toward the room if you're against the edge
    if(isFloor(M.x+ox*p,M.z+oz*p)){M.x+=ox*p;M.z+=oz*p}if(sp<T.smash){M.vx+=ox*7;M.vz+=oz*7}}
   const need=S.shield>0?0:e.st==='run'&&S.rush<=0&&S.freeze<=0&&-(nx*e.ax+nz*e.az)>.35?1e9:S.rush>0?1.5:(S.freeze>0?.6:1)*T.smash*(S.run?.35:S.safe>0?.5:1); // easier to break out right after a hit
   if(sp>=need&&S.time>=e.hitT){
    const kick=S.shield>0?9:0,raw=Math.max(1,sp/T.smash,S.rush>0?3:0,S.shield>0?1.5+.5*LV.power:0)*(1+.25*LV.heavy)*(S.freeze>0?1.5:1)*(S.dbl>0?2:1)*(RL.feather&&M.air?2:1);S.dbl=0;e.hitT=S.time+.3;
    if(hit(e,raw,M.vx*.9+nx*(sp*.45+kick),4+sp*.35,M.vz*.9+nz*(sp*.45+kick),0)){const l=S.rush>0?1:1-(e.big?.28:.035)*(1-.3*LV.heavy);M.vx*=l;M.vz*=l}
    else if(vn>0){const b=(e.kind==='boss'?1.8:e.big?1.45:1.15)*(S.rush>0?.3:1);M.vx-=b*vn*nx;M.vz-=b*vn*nz;S.shake=Math.min(.6,S.shake+.12)}   // it held: you bounce
   }else if(S.shield>0){e.kx=nx*22;e.kz=nz*22}
   else{if(vn>0){const b=e.big?1.5:1;M.vx-=b*vn*nx;M.vz-=b*vn*nz;if(e.kind!=='turret'){e.kx+=nx*vn;e.kz+=nz*vn}}
    if(!e.dummy&&!immune()&&!(S.freeze>0)&&e.stun<=0&&e.kind!=='turret'&&!(e.guardT>S.time)){hurt();if(!S.on)return}}
  }}
 E=E.filter(e=>!e.dead);
}

/* ---------- Frame ---------- */
const o=new THREE.Object3D(),q=new THREE.Quaternion(),ax=new THREE.Vector3(),look=new THREE.Vector3(0,2,0),want=new THREE.Vector3();let dist=45,acc=0;
// The arena's waves: spawn what is still to come, and a second after the last one falls, offer a skill. True: stop here, the player is picking.
function stepWave(dt){
 if(S.queue>0){
  S.spawnT-=dt;
  while(S.spawnT<=0&&S.queue>0){spawn();S.queue--;S.spawnT+=.04}
  return false;
 }
 if(E.some(e=>!e.mode))return false;
 S.gap+=dt;
 if(S.gap<=1)return false;
 S.gap=0;S.hp=Math.min(S.max,S.hp+1);hud();openPick();
 return S.pick;
}
function update(dt){
 if(S.pick||S.rest)return;
 readInput(dt);if(popT>0&&(popT-=dt)<=0)$('pop').style.opacity=0;
 S.shake=Math.max(0,S.shake-dt*2.2);
 if(S.stop>0){S.stop-=dt;return}
 bits?.step(dt);
 if(WORLD.lab&&S.hp<3){S.hp=S.max;hud()}                                                                            // the test room never ends a run
 if(S.on){S.time+=dt;S.safe=Math.max(0,S.safe-dt);if(S.comboT>0&&(S.comboT-=dt)<=0)S.combo=0;
  if(!D&&stepWave(dt))return;
  acc+=dt;while(acc>=1/120&&S.on&&!S.pick){acc-=1/120;stepBall(1/120)}if(S.pick)return;if(D){stepDungeon(dt);if(S.run)stepRun(dt);if(S.den)stepDen(dt);else stepDoor();if(!D)return;stepOrbs(dt);if(S.pick)return;stepChests(dt);if(S.pick)return}}
 if(S.on){stepUps(dt);stepClass(dt);stepFoe(dt);stepDeep(dt);stepDrops(dt)}
 stepCrowd(dt);
 const hs=Math.hypot(M.vx,M.vz);if(hs>.01){ax.set(M.vz/hs,0,-M.vx/hs);q.setFromAxisAngle(ax,hs*dt/R);ball.quaternion.premultiply(q)}
 heat.lay();
}
/* Tilt level: the dot shows raw tilt, rolling the way the marble is pushed. Edge = full power, inner ring = dead zone. */
const DOT=33;
function drawLevel(){
 const direct=byHand();
 const x=direct?inp.sx:inp.rx/T.full,y=direct?inp.sy:inp.ry/T.full;const m=Math.hypot(x,y),c=m>1?1/m:1;
 $('dot').style.transform=`translate(${(x*c*DOT).toFixed(1)}px,${(-y*c*DOT).toFixed(1)}px)`;
 $('dot').className=m>=.99?'full':m<=(direct?.02:T.dead/T.full)?'idle':'';
 $('flat').hidden=!inp.tilt;const w=24+2*DOT*T.dead/T.full+4;$('flat').style.width=$('flat').style.height=w+'px';
}
let drawnAt=0,fps=60;
const leap=w=>{const p=((w%4)+4)%4/4;return p<.22?[1,0]:p<.82?[2,Math.sin(Math.PI*(p-.22)/.6)*.55]:[0,0]};                         // a toad's hop: gather, fly, land
function render(){
 if(!$('tune').hidden)$('sensor').textContent=`${Math.round(fps)} frames a second. ${sensor||''}`;
 if(S.run)$('wave').textContent=clock(runTime());padM.visible=!!(D&&D.slope);if(padM.visible)padM.material.opacity=.6+.3*Math.sin(S.time*9);
 if(DEBUG&&S.on)drawLevel();drawBeam();
 ball.position.set(M.x,M.y,M.z);drawHat();blobN=0;drawTorches();drawTerrain();drawLesson();drawDoor();const blink=S.safe>0&&S.hp<S.max&&Math.floor(S.safe*10)%2;
 const sp=speed(),hot=sp>=T.smash;ballMat.emissiveIntensity=S.rush>0?.8+.3*Math.sin(S.time*25):blink?1.2:hot?.45:0;
 heat.draw();
 drawUps();drawDrops();drawOrbs();bits?.draw(cam.quaternion);drawClass();drawFoe();drawDeep();drawChests();drawBoss();if(S.on)drawMap();
 const cnt=new Map([[crowd,0],[spitM,0],[turM,0]]);let caps=0,bars=0;for(const h of[hordeS,rangeS,deepS])if(h)h.begin();const rd=clamp(S.time-drawnAt,0,.1);drawnAt=S.time;
 if(S.run&&!crowS){const t=assets.texture('sprite.scarecrows');if(t){crowS=new SpriteSheet(t,4,1,MAX);scene.add(crowS.mesh)}}   // comes with floor 3's art
 dummyS?.begin();crowS?.begin();extraS?.begin();spitFly();for(const e of E){if(e.kind==='boss'||e.gone&&e.kind==='mole')continue;
  const straw=e.look>=0?crowS:dummyS;if(e.dummy&&straw){const h=2.3*e.s*(e.mode?clamp((1.3-e.t)*3,.001,1):1);straw.add(e.look||0,0,e.x,e.y,e.z,h,h,cam.quaternion,e.mode?e.t*e.spin:Math.sin(S.time*1.5+e.ph)*.03,e.flash>0?TINT.hit:null,e.flash>0?2:0);if(e.mode!==2)blob(e.x,e.z,.5*e.s);continue}
  const dk=DEEP[e.kind],shooter=e.kind==='spit'||e.kind==='turret',sheet=dk?deepS:shooter?rangeS:hordeS,painted=!!sheet,m=e.kind==='spit'?spitM:e.kind==='turret'?turM:crowd,n=cnt.get(m);if(n>=(m===crowd?MAX:60))continue;
  let hop=0,fr=0,sway=0;const idle=e.mode||S.freeze>0||!e.awake||e.kind==='turret'||e.stun>0;
  if(!painted)hop=idle?0:Math.abs(Math.sin(S.time*9*e.sp+e.ph))*.16;
  else if(e.mode)fr=e.kind==='turret'?0:e.kind==='spit'?2:1+(e.ph>3?1:0);
  else if(e.kind==='turret')fr=e.wind>0?1:S.time-(e.shot??-9)<.45?2:0;
  else{const f=stride(e,rd,(e.kind==='spit'?2.1:1.5)*e.s);if(!idle&&e.still<.1){
    if(e.kind==='spit')[fr,hop]=leap(e.wk);
    else{fr=f;const a=Math.PI/2*(e.wk-.5);hop=Math.abs(Math.sin(a))*.1;sway=Math.cos(a)*(e.big?.09:.07)}}                             // up as the legs pass, rocking from foot to foot
   if(e.kind==='spit'&&e.awake&&e.atk<.4&&!S.freeze&&Math.hypot(e.x-M.x,e.z-M.z)<15){fr=1;hop=0}}                              // cheeks fill before it spits
  if(painted&&dk)[fr,hop,sway]=dk.pose(e,rd,idle);const up=e.yo||0;
  const s=e.s*Math.min(1,e.t/.3+(e.mode?1:0))*(e.mode?clamp((1.3-e.t)*3,0.001,1):1);o.position.set(e.x,e.y+hop+up,e.z);o.rotation.set(e.mode?e.t*e.spin:0,e.face,e.mode?e.t*e.spin*.6:0);o.scale.set(s*(1+hop*.4),s*(1-hop*.4),s*(1+hop*.4));o.updateMatrix();
  if(painted){const row=dk?dk.row:shooter?+(e.kind==='turret'):(e.big?2:0)+(e.sk?1:0),h=(dk?dk.h:e.big?1.62:e.kind==='spit'?1.55:1.75)*s*zoom(dk?'sprite.deep':shooter?'sprite.ranged':'sprite.horde',row),wh=e.flash>0||(e.el==='bomb'&&!e.mode&&Math.sin(S.time*14+e.ph)>.5),ice=S.freeze>0&&!e.mode,view=e.vw=viewOf(e.face,e.vw),turn=e.mode?e.t*e.spin*(e.ph>3?1:-1):view%2?0:sway;
   sheet.add(view+4*fr,row,e.x,e.y+hop+up,e.z,h*(1+hop*.4),h*(1-hop*.4),cam.quaternion,turn,wh?TINT.hit:ice?ICE:e.c,wh?2:ice?.75:e.el?.8:0);
   if(e.mode!==2)blob(e.x,e.z,.46*s*(e.mode?.7:1));
   if(e.arm>0&&extraS){const [rise,girth,out]=e.kind==='turret'?HELM.turret:e.big?e.sk?HELM.lord:HELM.big:e.sk?HELM.bones:HELM.imp,k=view===1?1:view===3?-1:0;bN.set(0,1,0).applyQuaternion(cam.quaternion);
    o.position.set(e.x,e.y+hop,e.z).addScaledVector(bN,h/2);bU.set(k*out*h,(rise-.5)*h,.12).applyAxisAngle(Zed,turn).applyQuaternion(cam.quaternion);extraS.pin(view,0,o.position.add(bU),girth*h,girth*h,cam.quaternion,turn,wh?TINT.hit:ice?ICE:null,wh?2:ice?.75:0)}
   else if(e.arm>0){const t=(e.big?.3:shooter?.24:.36)*h;o.position.set(e.x,e.y+hop,e.z).addScaledVector(bN.set(0,1,0).applyQuaternion(cam.quaternion),h/2).addScaledVector(bN.set(-Math.sin(turn),Math.cos(turn),0).applyQuaternion(cam.quaternion),t);
    o.quaternion.copy(cam.quaternion).multiply(bO.quaternion.setFromAxisAngle(bN.set(0,0,1),turn)).multiply(bO.quaternion.setFromAxisAngle(bN.set(1,0,0),.55));o.scale.setScalar(.8*s);o.translateY(-.42*s)}}       // the helmet sits on the brow, clear of the eyes
  else{m.setMatrixAt(n,o.matrix);m.setColorAt(n,e.flash>0||(e.el==='bomb'&&!e.mode&&Math.sin(S.time*14+e.ph)>.5)?TINT.hit:S.freeze>0&&!e.mode?ICE:e.c);cnt.set(m,n+1)}
  if(e.arm>0&&!(painted&&extraS)&&caps<200){if(painted)o.updateMatrix();capM.setMatrixAt(caps,o.matrix);capM.setColorAt(caps++,e.flash>0?TINT.hit:STEEL)}
  if(!e.mode&&!e.gone&&e.hp<e.mhp-.01&&bars<200){o.rotation.set(0,Math.PI/4,0);const w=.9*Math.sqrt(e.s),y=e.y+(painted?2.35:1.35)*e.s+.25;for(const b of barM){const k=b.userData.w,l=b===barM[1]?w*Math.max(.05,e.hp/e.mhp):w*k,a=-w/2-(b===barM[0]?w*(k-1)/2:0);o.position.set(e.x+a*Math.SQRT1_2,y,e.z-a*Math.SQRT1_2);o.scale.set(l,1,1);o.updateMatrix();b.setMatrixAt(bars,o.matrix)}bars++}}
 for(const h of[hordeS,rangeS,deepS,dummyS,crowS,extraS])if(h)h.end();blobs.count=blobN;blobs.instanceMatrix.needsUpdate=true;
 for(const [m,n] of cnt){m.count=n;m.instanceMatrix.needsUpdate=m.instanceColor.needsUpdate=true}capM.count=caps;capM.instanceMatrix.needsUpdate=capM.instanceColor.needsUpdate=true;for(const b of barM){b.count=bars;b.instanceMatrix.needsUpdate=true}
 const gy=M.fall?M.pit.y:groundY(M.x,M.z);const sl=S.run?1:0,ah=.22+.16*sl;want.set(M.x+M.vx*ah+2.6*sl,gy+clamp(M.y-gy,0,5)*.5-1.2*sl,M.z+M.vz*ah+2.6*sl);look.lerp(want,.09);
 const a=cam.aspect,back=clamp((sl?17.5:15)/(.63*a),30,sl?56:50)*(1+Math.min(sp,20)*.006);dist+=(back-dist)*.05;const j=calm?0:S.shake*.5;
 cam.position.set(look.x+dist*.5+rnd(-j,j),look.y+dist*.7071+rnd(-j,j),look.z+dist*.5);cam.lookAt(look);
 sun.target.position.copy(look);sun.position.set(look.x-14,look.y+30,look.z+8);
 $('fill').style.transform=`scaleX(${clamp(sp/T.top,0,1)})`;$('fill').style.background=hot?'#f0364f':'#5b8cff';$('mark').style.left=clamp(T.smash/T.top*100,0,99)+'%';const w=drawBoost()?'Flick!':hot?'Smashing':'Roll faster';if($('spd').textContent!==w)$('spd').textContent=w;
 slideBack();pickMusic();ren.render(scene,cam);
}
function size(){const w=innerWidth,h=innerHeight;ren.setSize(w,h,false);cam.aspect=w/h;cam.updateProjectionMatrix()}
addEventListener('resize',size);size();
/* a crowd to look at behind the title */
for(let i=0;i<46;i++){const a=i*2.4,r=2.6+Math.sqrt(i)*1.15,x=Math.cos(a)*r,z=Math.sin(a)*r;E.push({x,z,rm:-1,awake:true,y:ground(x,z).h,vx:0,vy:0,vz:0,kx:0,kz:0,s:i%9===8?1.7:1,big:i%9===8,mode:0,t:1,gen:0,sp:0,ph:i,face:Math.atan2(-x,-z),spin:0,c:i%9===8?BRUTE:COLS[i%3]})}
M.y=2.6+R;let prev=0;
function loop(t){const dt=Math.min(.033,(t-prev)/1000||0);if(t>prev)fps+=(1000/(t-prev)-fps)*.03;prev=t;if(!window.__manual){if(S.dead){S.time+=dt*.25;stepCrowd(dt*.25)}else if(S.on)update(dt);else S.time+=dt;render()}requestAnimationFrame(loop)}
requestAnimationFrame(loop);
window.proto={dayBook,dayNow,seeded,chip,get crowS(){return crowS},roomCleared,denHole,get extraS(){return extraS},capM,foeM,lid,hatG,upG,get les(){return les},boost,swipe,halo,closet,gear,wardrobe,worn,endRun,coins,gain,spill,heat,labWorld,dungeonWorld,mudAt,iceAt,useAbility,get held(){return held},get WORLD(){return WORLD},rest,gate,shaft,far:()=>far,enterDen,leaveDen,denDone,doorOpen,commit,prizeAt,slopeWorld,bonus,finish,medalTimes,runTime,along,snd,get hordeS(){return hordeS},get rangeS(){return rangeS},get kerb(){return kerb},get PILLARS(){return PILLARS},get posts(){return posts},lamps,get torchM(){return torchM},get deepS(){return deepS},DEEP,deepPack,slime,graves,rises,get bossS(){return bossS},get partS(){return partS},scene,cam,get chestS(){return chestS},get pickS(){return pickS},get bits(){return bits},glowM,hats,get floorId(){return floorId},ren,assets,artReady,useArt,crowd,landMat,get props(){return props},RL,RELIC,BT,chests,rollBoss,spawnBoss,bossName,takeRelic,addChest,hurt,get cards(){return cards},autoPick(){const c=cards[Math.random()*cards.length|0];c.go()},foe,booms,hit,newEnemy,SAVE,CLS,BR,avail,owned,canBuy,setClass,shots,closeLoop,flame,over,orbs,xpNeed,get D(){return D},get PITS(){return PITS},get N(){return N},get F(){return F},get H(){return H},isFloor,ground,roomAt,nearPit,setWorld,arenaWorld,denWorld,KEEP,descend,setMode,drops,take,addDrop,LV,UP,minis,fires,choose,applyUps,begin,nextWave:wave,beam,DEBUG,S,M,T,inp,update,render,onTilt,recenter,get E(){return E}};

/* ---------- Starting, and asking for the tilt sensor ---------- */
let perms=null,mState='';
(async()=>{try{perms=window.claude&&claude.use?await claude.use('permissions'):null;if(perms&&perms.state)mState=await perms.state('motion')}catch(e){}})();
const note=t=>{$('note').textContent=t;$('note').hidden=false};
/* One Play button. We ask for the sensor and use it if it's there; if not, the game starts anyway and dragging or keys steer. */
async function findTilt(){ // true: tilt works. A string: something the player should do first
 if(mState==='unavailable')return false;
 if(perms&&mState!=='granted'){note('Allow motion when asked.');await perms.request(['motion']);mState=await perms.state('motion');if(mState==='unavailable'||mState==='denied')return false}
 const Sensor=window.DeviceOrientationEvent;if(!Sensor||!navigator.maxTouchPoints)return false;                                 // computers have the event but no sensor behind it
 if(Sensor.requestPermission){let r;try{r=await Sensor.requestPermission()}catch(e){if(e&&e.name==='NotAllowedError'&&!asked){asked=true;return 'Tap Play once more to turn on tilt.'}return false}if(r!=='granted')return false}
 gotTilt=false;removeEventListener('deviceorientation',onTilt);addEventListener('deviceorientation',onTilt);
 note('Hold your phone at a comfortable angle…');await new Promise(r=>setTimeout(r,1000));return gotTilt;
}
let asked=false,busy=false;
$('play').onclick=async()=>{
 if(busy)return;busy=true;audio();let got=false;try{got=await findTilt()}catch(e){}
 if(typeof got==='string'){busy=false;return note(got)}
 const w=artOrTimeout();if(w)await w;inp.tilt=got;$('note').hidden=true;busy=false;begin();
 if(!got)setTimeout(()=>{if(S.on&&!inp.tilt)pop(navigator.maxTouchPoints?'Drag to steer':'Arrow keys to steer',2)},1500);
};
function sayMode(){const m=S.mode,t=m==='daily'&&dayBook().best[SAVE.cls];$('modeSay').textContent=m==='dungeon'?'Hit them fast, then drop down the hole.':m==='daily'?t?`A new track every day. Your best: ${clock(t)}`:'Combos take time off the clock.':m==='lab'?'Try out boosts, vines, webs, mud and ice.':'One arena, endless waves.'}
function setMode(m){S.mode=m;if(m==='daily'&&assets.ready)dayArt();$('mDungeon').ariaPressed=m==='dungeon';$('mArena').ariaPressed=m==='arena';$('mDaily').ariaPressed=m==='daily';$('mLab').ariaPressed=m==='lab';$('mLab').hidden=!DEBUG;sayMode()}
$('mDungeon').onclick=()=>setMode('dungeon');$('mArena').onclick=()=>setMode('arena');$('mDaily').onclick=()=>setMode('daily');$('mLab').onclick=()=>setMode('lab');setMode(S.mode);
/* ---------- Pause ---------- */
let sureT=0;const unsure=()=>{clearTimeout(sureT);$('quitRun').textContent='Quit run';$('quitRun').className=''};
function rest(v){
 if(v&&(!S.on||S.pick||S.rest))return;S.rest=v;$('rest').hidden=!v;$('again').hidden=S.mode!=='daily';unsure();
 if(v){inp.touch=null;inp.keys={};$('knob').hidden=true;$('center').hidden=$('centerSay').hidden=!inp.tilt;$('center').textContent='Recenter tilt';$('resume').focus({preventScroll:true})}else S.safe=Math.max(S.safe,1);
}
const side=()=>{const r=SAVE.hand==='right';document.body.classList.toggle('right',r);for(const b of document.querySelectorAll('[data-hand]'))b.ariaPressed=(b.dataset.hand==='right')===r};
for(const b of document.querySelectorAll('[data-hand]'))b.onclick=()=>{SAVE.hand=b.dataset.hand;store();side()};side();
let from=null;for(const b of document.querySelectorAll('.setGo'))b.onclick=()=>{from=b;$('set').hidden=false;$('setX').focus({preventScroll:true})};$('setX').onclick=()=>{$('set').hidden=true;from?.focus({preventScroll:true})};
$('pause').onclick=()=>rest(true);$('resume').onclick=()=>rest(false);$('again').onclick=()=>{rest(false);begin()};
$('center').onclick=()=>{recenter();$('center').textContent='Centered'};
$('quitRun').onclick=()=>{if($('quitRun').className!=='sure'){$('quitRun').className='sure';$('quitRun').textContent='Tap again to quit';sureT=setTimeout(unsure,3000);return}   // one stray tap can't end a run
 rest(false);S.den=S.run=S.boss=null;endRun('Run over',350)};
addEventListener('keydown',e=>{if(e.code==='Escape'&&!$('set').hidden){e.preventDefault();$('setX').onclick();return}if((e.code==='Escape'||e.code==='KeyP')&&S.on&&!e.repeat){e.preventDefault();rest(!S.rest)}});
document.addEventListener('visibilitychange',()=>{if(document.hidden){clearTimeout(saveT);store();if(!window.__manual)rest(true)}});                                    // a call or a swipe home shouldn't cost you the run
$('recenter').onclick=()=>{recenter();pop('Centered',.6)};
const tune=v=>{$('tune').hidden=!v;if(!v)S.safe=Math.max(S.safe,1)};
$('tuneBtn').onclick=()=>tune($('tune').hidden);$('tuneX').onclick=()=>tune(false);
$('reset').onclick=()=>{for(const t of TUNE)T[t[0]]=t[5];try{localStorage.removeItem('marble-tune')}catch(e){}drawSliders()};
for(const b of document.querySelectorAll('[data-snd]'))b.onclick=()=>{const k=b.dataset.snd;SAVE[k]=!snd[k];store();soundButtons()};
soundButtons();for(const n of['click','keydown'])addEventListener(n,()=>audio(),true);                                      // any press may be the first, or the first since a phone call cut the sound
addEventListener('click',e=>{if(e.target.closest('button:not(#buy):not(#cards button)'))sfx('tap',.4)});
artReady.then(()=>{snd.prime();snd.set();return assets.load('music.menu')}).then(()=>assets.load('music.crystal'));                 // after the art, so music never holds up the game
let had=null;try{had=localStorage.getItem('marble-save')}catch(e){}
if(!(SAVE.gold>=0))SAVE.gold=0;setClass(SAVE.cls);hud();badge();purse();
if(!had)restoreSave('marble-save').then(v=>{if(v)try{Object.assign(SAVE,JSON.parse(v));tidy(SAVE);setClass(SAVE.cls);badge();purse();side();soundButtons()}catch(e){}});
}
