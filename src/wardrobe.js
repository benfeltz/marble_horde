/** What the marble can wear, and the character sheet where you choose. Looks only: nothing here may change how the marble plays. */
import * as THREE from 'three';
import { makeHats } from './hats.js';

/* Each slot, and what its default look is called. The default is always there, so you can always go back. */
export const SLOTS = { hat: ['Hat', 'Hats', 'No hat'] };
/* id: slot, name, price in gold. Ids are in people's saves, so never rename or reuse one. A class hat belongs to everybody. */
export const ITEMS = {
  archer: { slot: 'hat', name: 'Archer', free: true }, mage: { slot: 'hat', name: 'Mage', free: true }, bruiser: { slot: 'hat', name: 'Bruiser', free: true }, guardian: { slot: 'hat', name: 'Guardian', free: true },
  cap: { slot: 'hat', name: 'Cap', cost: 250 }
};
const NONE = 'none';
const owns = (save, id) => !!ITEMS[id] && (!!ITEMS[id].free || save.have.includes(id));
/** What is really on in a slot: an id, or null for nothing. With no choice made you wear the hat of your class, and it changes with the class. */
export function worn(save, slot) {
  const w = save.wear[slot];
  if (w && w !== NONE && owns(save, w) && ITEMS[w].slot === slot) return w;
  return slot === 'hat' && w !== NONE ? save.cls : null;
}
/** Old or damaged saves: make sure both lists are there and hold nothing odd. */
export function tidy(save) {
  if (!Array.isArray(save.have)) save.have = [];
  if (!save.wear || typeof save.wear !== 'object' || Array.isArray(save.wear)) save.wear = {};
  if (!save.stats || typeof save.stats !== 'object') save.stats = {};
}

const $ = id => document.getElementById(id);
/** The screen. `classes` is the game's class table, `skin` the marble's own striped picture, `changed` is called after every choice. */
export class Wardrobe {
  constructor({ save, store, classes, skin, changed }) {
    Object.assign(this, { save, store, classes, skin, changed, slot: 'hat', shots: {}, yaw: .45, spin: 0 });
    $('sheetX').onclick = () => this.close();
    const v = $('sheetV'); let from = null;                                                  // drag to turn the marble round
    v.addEventListener('pointerdown', e => { from = e.clientX; v.setPointerCapture(e.pointerId); });
    v.addEventListener('pointermove', e => { if (from === null) return; this.yaw += (e.clientX - from) * .012; from = e.clientX; this.held = 2; });
    for (const n of ['pointerup', 'pointercancel']) v.addEventListener(n, () => { from = null; });
  }
  open() { $('sheet').hidden = false; this.#light(); this.draw(); const go = t => { if ($('sheet').hidden) return; this.#turn(t); this.raf = requestAnimationFrame(go); }; this.raf = requestAnimationFrame(go); }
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
    this.hats = makeHats(); this.up = new THREE.Group(); for (const k in this.hats) { this.hats[k].position.y = .4; this.up.add(this.hats[k]); } s.add(this.ball, this.up);
  }
  #pose(look, yaw, far, aim) {
    this.hats.tint(this.classes[this.save.cls].col); for (const k in this.hats) this.hats[k].visible = k === look.hat;
    this.ball.rotation.set(.25, .5 + yaw, .2); this.up.rotation.set(.1, yaw, 0, 'YXZ'); this.cam.position.set(0, 1.5, far); this.cam.lookAt(0, aim, 0); this.ren.render(this.scene, this.cam);
  }
  /* A small picture of one item on your marble. Each is drawn once per class and kept. */
  shot(slot, id) {
    const key = [this.save.cls, slot, id].join(); if (this.shots[key]) return this.shots[key]; if (!this.ren) return '';
    this.ren.setPixelRatio(1); this.ren.setSize(176, 176, false); this.#pose({ [slot]: id }, .45, 4.7, .2); return this.shots[key] = this.ren.domElement.toDataURL();
  }
  look() { const o = {}; for (const s in SLOTS) o[s] = worn(this.save, s); return o; }
  #turn(t) {
    if (!this.ren) return; const dt = Math.min(.05, (t - (this.last || t)) / 1000); this.last = t; this.held = Math.max(0, (this.held || 0) - dt);
    if (!this.held && !matchMedia('(prefers-reduced-motion:reduce)').matches) this.yaw += dt * .5;
    const px = Math.min(2, devicePixelRatio || 1), w = $('sheetV').clientHeight; if (!w) return; this.ren.setPixelRatio(px); this.ren.setSize(w, w, false); this.#pose(this.look(), this.yaw, 5.1, .16);
  }
  wear(id) {
    const w = this.save.wear, slot = id === NONE ? this.slot : ITEMS[id].slot;
    if (id !== NONE && !owns(this.save, id)) return;
    if (slot === 'hat' ? id === this.save.cls : id === NONE) delete w[slot]; else w[slot] = id;             // the hat of your own class is "no choice made", so it follows the class
    this.store(); this.changed(); this.draw();
  }
  card(id, note, on) { const s = id === NONE ? this.slot : ITEMS[id].slot, pic = this.shot(s, id === NONE ? null : id); return `<button class="item" data-item="${id}" aria-pressed="${on}">${pic ? `<img src="${pic}" alt="">` : ''}<b>${id === NONE ? SLOTS[s][2] : ITEMS[id].name}</b><small>${note}</small></button>`; }
  draw() {
    const { save, slot } = this, now = this.look(), st = save.stats;
    $('sheetGold').textContent = save.gold.toLocaleString(); $('sheetC').textContent = this.classes[save.cls].name;
    $('slots').innerHTML = Object.keys(SLOTS).map(s => { const pic = this.shot(s, now[s]); return `<button data-slot="${s}" aria-pressed="${s === slot}">${pic ? `<img src="${pic}" alt="">` : ''}${SLOTS[s][0]}</button>`; }).join('');
    $('sheetT').textContent = SLOTS[slot][1];
    $('items').innerHTML = [NONE, ...Object.keys(ITEMS).filter(k => ITEMS[k].slot === slot && owns(save, k))].map(k => { const on = (now[slot] || NONE) === k; return this.card(k, on ? 'Wearing' : k === NONE || ITEMS[k].free ? 'Stock' : 'Owned', on); }).join('');
    $('stats').innerHTML = [['Deepest floor', st.floor], ['Best combo', st.combo], ['Bosses beaten', st.bosses], ['Smashed', st.ko]].map(([n, v]) => `<div><b>${(v || 0).toLocaleString()}</b>${n}</div>`).join('');
    for (const b of $('slots').children) b.onclick = () => { this.slot = b.dataset.slot; this.draw(); };
    for (const b of $('items').children) b.onclick = () => this.wear(b.dataset.item);
  }
}
