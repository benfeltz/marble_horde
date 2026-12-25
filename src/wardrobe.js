/** What the marble can wear, the character sheet where you choose, and the shop where you buy with gold you earned. Looks only: nothing here may change how the marble plays. */
import * as THREE from 'three';
import { makeHats } from './hats.js';
import { Gear, loadEmblems } from './gear.js';

/* Each slot, and what its default look is called. The default is always there, so you can always go back. */
export const SLOTS = { hat: ['Hat', 'Hats', 'No hat'], back: ['Back', 'Back', 'Nothing'], wrap: ['Wrap', 'Wraps', 'Nothing'], inside: ['Inside', 'Inside', 'Solid'] };
/* id: slot, name, price in gold, or `earn`: how to win something that gold can't buy. Ids are in people's saves, so never rename or reuse one. A class hat belongs to everybody. */
export const ITEMS = {
  archer: { slot: 'hat', name: 'Archer', free: true }, mage: { slot: 'hat', name: 'Mage', free: true }, bruiser: { slot: 'hat', name: 'Bruiser', free: true }, guardian: { slot: 'hat', name: 'Guardian', free: true },
  party: { slot: 'hat', name: 'Party hat', cost: 150 }, cap: { slot: 'hat', name: 'Cap', cost: 250 }, santa: { slot: 'hat', name: 'Santa hat', cost: 400 }, pirate: { slot: 'hat', name: 'Pirate', cost: 550 }, halo: { slot: 'hat', name: 'Halo', cost: 800 }, crown: { slot: 'hat', name: 'Crown', earn: 'Beat the arena boss on wave 10' },
  cape_red: { slot: 'back', name: 'Red cape', cost: 500 }, cape_race: { slot: 'back', name: 'Race cape', cost: 650 }, banner: { slot: 'back', name: 'Banner', cost: 750 }, cape_royal: { slot: 'back', name: 'Royal cape', cost: 900 },
  tinsel: { slot: 'wrap', name: 'Tinsel', cost: 350 }, scarf: { slot: 'wrap', name: 'Scarf', cost: 450 }, ribbons: { slot: 'wrap', name: 'Ribbons', cost: 600 }, flowers: { slot: 'wrap', name: 'Flowers', cost: 700 },
  swirl: { slot: 'inside', name: 'Glass swirl', cost: 600 }, stars: { slot: 'inside', name: 'Stars', cost: 900 }, fireworks: { slot: 'inside', name: 'Fireworks', cost: 1200 }
};
const NONE = 'none', FACE = { back: 2.6, wrap: 2.2 };                                                       // FACE: which way to turn the marble to show a slot off
const owns = (save, id) => !!ITEMS[id] && (!!ITEMS[id].free || save.have.includes(id));
/** What is really on in a slot: an id, or null for nothing. With no choice made you wear the hat of your class, and it changes with the class. */
export function worn(save, slot) {
  const w = save.wear[slot];
  if (w && w !== NONE && owns(save, w) && ITEMS[w].slot === slot) return w;
  return slot === 'hat' && w !== NONE ? save.cls : null;
}
/** The things worn besides the hat, for Gear. */
export const gearOf = look => Object.keys(SLOTS).filter(s => s !== 'hat' && look[s]).map(s => look[s]);
/** Old or damaged saves: make sure both lists are there and hold nothing odd. */
export function tidy(save) {
  if (!Array.isArray(save.have)) save.have = [];
  if (!save.wear || typeof save.wear !== 'object' || Array.isArray(save.wear)) save.wear = {};
  if (!save.stats || typeof save.stats !== 'object') save.stats = {};
}

const COIN = '<i class="coin" aria-hidden="true"></i>';
const $ = id => document.getElementById(id);
/** The screen. `classes` is the game's class table, `skin` the marble's own striped picture, `changed` is called after every choice. */
export class Wardrobe {
  constructor({ save, store, classes, skin, changed, bought }) {
    Object.assign(this, { save, store, classes, skin, changed, bought, slot: 'hat', shop: false, tab: '', trying: null, shots: {}, yaw: .45, spin: 0 });
    loadEmblems(classes); $('sheetX').onclick = () => this.close(); $('sheetB').onclick = () => this.#press();
    const v = $('sheetV'); let from = null;                                                  // drag to turn the marble round
    v.addEventListener('pointerdown', e => { if (e.target.closest('button')) return; from = e.clientX; v.setPointerCapture(e.pointerId); });
    v.addEventListener('pointermove', e => { if (from === null) return; this.yaw += (e.clientX - from) * .012; from = e.clientX; this.held = 2; });
    for (const n of ['pointerup', 'pointercancel']) v.addEventListener(n, () => { from = null; });
  }
  open(shop = false) { this.shop = shop; this.trying = null; this.tab = ''; $('sheet').hidden = false; if (this.ren) return this.draw(); this.#light(); this.draw(); const go = t => { if ($('sheet').hidden) return; this.#turn(t); this.raf = requestAnimationFrame(go); }; this.raf = requestAnimationFrame(go); }
  close() {
    $('sheet').hidden = true; cancelAnimationFrame(this.raf); const r = this.ren; this.ren = null;
    if (r) { r.dispose(); r.forceContextLoss(); r.domElement.remove(); }                     // a phone only allows a few of these at once
  }
  /* A small stage of its own, lit like the class portraits. It exists only while the screen is open. */
  #light() {
    if (this.ren) return;
    try {
      const r = this.ren = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); r.domElement.setAttribute('aria-hidden', 'true'); $('sheetV').prepend(r.domElement);
    } catch (e) { this.ren = null; return; }                                                 // without it you can still choose by name
    if (this.scene) return;
    const s = this.scene = new THREE.Scene(), l = new THREE.DirectionalLight('#fff3d6', 2.6); l.position.set(-2, 4, 4); s.add(l, new THREE.HemisphereLight('#ffffff', '#a58be0', 2));
    this.cam = new THREE.PerspectiveCamera(26, 1, .1, 20); this.ball = new THREE.Mesh(new THREE.SphereGeometry(.6, 40, 28), new THREE.MeshStandardMaterial({ map: this.skin, roughness: .25, metalness: .1 }));
    this.hats = makeHats(); this.up = new THREE.Group(); for (const k in this.hats) { this.hats[k].position.y = .4; this.up.add(this.hats[k]); } s.add(this.ball, this.up); this.gear = new Gear(this.up, s, this.ball);
  }
  #pose(look, yaw, far, aim, { still = false, t = 0, dt = 0, wide = 1 } = {}) {
    this.gear.set(gearOf(look), this.save.cls, this.classes[this.save.cls].col); this.up.rotation.set(.1, yaw, 0, 'YXZ');
    const air = { v: .3, k: 1, floor: () => -9, wind: 26, trim: .55 }; if (still) for (let i = 0; i < 70; i++) this.gear.tick({ ...air, t: i / 60, dt: 1 / 60 }); else this.gear.tick({ ...air, t, dt });
    this.hats.tint(this.classes[this.save.cls].col); for (const k in this.hats) this.hats[k].visible = k === look.hat;
    this.ball.rotation.set(.25, .5 + yaw, .2); this.cam.aspect = wide; this.cam.updateProjectionMatrix(); this.cam.position.set(0, 1.5, far); this.cam.lookAt(0, aim, 0); this.ren.render(this.scene, this.cam);
  }
  /* A small picture of one item on your marble. Each is drawn once per class and kept. */
  shot(slot, id) {
    const key = [this.save.cls, slot, id].join(); if (this.shots[key]) return this.shots[key]; if (!this.ren) return '';
    this.ren.setPixelRatio(1); this.ren.setSize(176, 176, false); this.#pose({ [slot]: id }, FACE[slot] || .45, slot === 'back' ? 5.6 : slot === 'wrap' ? 5.4 : slot === 'inside' ? 3.7 : 4.7, slot === 'inside' ? 0 : .2, { still: true }); return this.shots[key] = this.ren.domElement.toDataURL();
  }
  look() { const o = {}; for (const s in SLOTS) o[s] = worn(this.save, s); if (this.shop && this.trying) o[ITEMS[this.trying].slot] = this.trying; return o; }      // trying on costs nothing
  #face(slot) { this.yaw = FACE[slot] || .45; this.held = 1.5; }
  #turn(t) {
    if (!this.ren) return; const dt = Math.min(.05, (t - (this.last || t)) / 1000); this.last = t; this.held = Math.max(0, (this.held || 0) - dt);
    if (!this.held && !matchMedia('(prefers-reduced-motion:reduce)').matches) this.yaw += dt * .5;
    const px = Math.min(2, devicePixelRatio || 1), w = $('sheetV').clientWidth, h = $('sheetV').clientHeight, look = this.look(), back = look.back || look.wrap ? 1 : 0; if (!h) return;
    this.far = (this.far || 0) + (back - (this.far || 0)) * Math.min(1, dt * 6); this.ren.setPixelRatio(px); this.ren.setSize(w, h, false); this.#pose(look, this.yaw, 5.1 + 1.2 * this.far, .16 + .14 * this.far, { t: t / 1000, dt, wide: w / h });      // step back for a cape or banner
  }
  /** Something won by playing. True the first time. */
  award(id) { if (owns(this.save, id)) return false; this.save.have.push(id); this.store(); return true; }
  wear(id) {
    const w = this.save.wear, slot = id === NONE ? this.slot : ITEMS[id].slot;
    if (id !== NONE && !owns(this.save, id)) return;
    if (slot === 'hat' ? id === this.save.cls : id === NONE) delete w[slot]; else w[slot] = id;             // the hat of your own class is "no choice made", so it follows the class
    this.store(); this.changed(); this.draw();
  }
  /* The big button: to the shop from the sheet; in the shop it buys what you are trying on, or puts it on if it is yours. */
  #press() {
    if (!this.shop) return this.open(true);
    const id = this.trying, it = ITEMS[id]; if (!it) return;
    if (!owns(this.save, id)) { if (!it.cost || this.save.gold < it.cost) return; this.save.gold -= it.cost; this.save.have.push(id); this.bought(id); }
    this.slot = it.slot; this.wear(id);
  }
  #shelf() {
    const { save, tab, trying } = this, now = this.look(), kinds = Object.keys(SLOTS).filter(s => Object.values(ITEMS).some(i => i.slot === s && !i.free)), it = ITEMS[trying], mine = trying && owns(save, trying), short = it ? it.cost - save.gold : 0;
    $('tabs').innerHTML = kinds.length < 2 ? '' : ['', ...kinds].map(s => `<button data-tab="${s}" aria-pressed="${s === tab}">${s ? SLOTS[s][1] : 'All'}</button>`).join('');
    $('items').innerHTML = Object.keys(ITEMS).filter(k => !ITEMS[k].free && (!tab || ITEMS[k].slot === tab)).map(k => { const on = now[ITEMS[k].slot] === k; return this.card(k, owns(save, k) ? (on && worn(save, ITEMS[k].slot) === k ? 'Wearing' : 'Yours') : ITEMS[k].earn ? 'Earned only' : COIN + ITEMS[k].cost.toLocaleString(), k === trying); }).join('');
    $('sheetC').textContent = it ? (mine ? it.name : it.earn ? `${it.name}: ${it.earn.toLowerCase()}` : `Trying on: ${it.name}`) : 'Tap anything to try it on';
    const b = $('sheetB'); b.disabled = !it || (!mine && (it.earn || short > 0)) || (mine && worn(save, it.slot) === trying);
    b.innerHTML = !it ? 'Choose something' : mine ? (worn(save, it.slot) === trying ? 'Wearing it' : 'Wear it') : it.earn ? 'Gold can\'t buy this' : short > 0 ? `${COIN}${short.toLocaleString()} more to go` : `Buy for ${COIN}${it.cost.toLocaleString()}`;
    for (const b of $('tabs').children) b.onclick = () => { this.tab = b.dataset.tab; this.draw(); };
    for (const b of $('items').children) b.onclick = () => { this.trying = b.dataset.item; this.#face(ITEMS[this.trying].slot); this.draw(); };
  }
  card(id, note, on) { const s = id === NONE ? this.slot : ITEMS[id].slot, pic = this.shot(s, id === NONE ? null : id); return `<button class="item" data-item="${id}" aria-pressed="${on}">${pic ? `<img src="${pic}" alt="">` : ''}<b>${id === NONE ? SLOTS[s][2] : ITEMS[id].name}</b><small>${note}</small></button>`; }
  draw() {
    const { save, slot } = this, now = this.look(), st = save.stats;
    $('sheetGold').textContent = save.gold.toLocaleString(); $('sheetH').textContent = this.shop ? 'Shop' : 'Your marble'; for (const n of ['slots', 'stats', 'sheetT']) $(n).hidden = this.shop; $('tabs').hidden = !this.shop;
    if (this.shop) return this.#shelf();
    $('sheetB').disabled = false; $('sheetB').textContent = 'Visit the shop'; $('sheetC').textContent = this.classes[save.cls].name;
    $('slots').innerHTML = Object.keys(SLOTS).map(s => { const pic = this.shot(s, now[s]); return `<button data-slot="${s}" aria-pressed="${s === slot}">${pic ? `<img src="${pic}" alt="">` : ''}${SLOTS[s][0]}</button>`; }).join('');
    $('sheetT').textContent = SLOTS[slot][1];
    $('items').innerHTML = [NONE, ...Object.keys(ITEMS).filter(k => ITEMS[k].slot === slot && owns(save, k))].map(k => { const on = (now[slot] || NONE) === k; return this.card(k, on ? 'Wearing' : k === NONE || ITEMS[k].free ? 'Stock' : 'Owned', on); }).join('');
    $('stats').innerHTML = [['Deepest floor', st.floor], ['Best combo', st.combo], ['Bosses beaten', st.bosses], ['Smashed', st.ko]].map(([n, v]) => `<div><b>${(v || 0).toLocaleString()}</b>${n}</div>`).join('');
    for (const b of $('slots').children) b.onclick = () => { this.slot = b.dataset.slot; this.#face(this.slot); this.draw(); };
    for (const b of $('items').children) b.onclick = () => this.wear(b.dataset.item);
  }
}
