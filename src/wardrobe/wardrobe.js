/** What the marble can wear, the character sheet where you choose, and the shop where you buy with gold you earned. Looks only: nothing here may change how the marble plays. */
import { ITEMS, SLOTS, FEATS } from './packs.js';
import { NONE, owns, worn } from './owning.js';
import { loadEmblems } from './gear.js';
import { MarbleStage } from './marble-stage.js';

const CLASS = 'class', FACE = { back: 2.6, wrap: 2.2 };                                                       // FACE: which way to turn the marble to show a slot off
const COIN = '<i class="coin" aria-hidden="true"></i>';
const $ = id => document.getElementById(id);
/** The screen. `closet` holds the packs, `classes` is the game's class table, `skin` the marble's own striped picture. It only reads `save`; `buy` and `choose` change it. */
export class Wardrobe {
  /** @type {import('./packs.js').Closet} */ closet;
  /** @type {typeof import('../save.js').save} */ save;
  /** @type {Record<string, any>} */ classes;
  /** @type {string} how to earn what you tapped, kept while pictures arrive and the screen is drawn again */ hint = '';
  /** @type {import('three').Texture} */ skin;
  /** @type {MarbleStage} */ stage;
  /** @type {Record<string, string>} pictures of items, by class, slot and id */ shots;
  /** @type {(id: string, cost: number) => void} */ buy;
  /** @type {(slot: string, id: string | null) => void} */ choose;
  constructor({ closet, save, classes, skin, buy, choose }) {
    Object.assign(this, { closet, save, classes, skin, buy, choose, slot: 'hat', shop: false, tab: '', trying: null, shots: {}, stage: new MarbleStage({ closet, skin }) });
    loadEmblems(classes); $('sheetX').onclick = () => this.close(); $('sheetB').onclick = () => this.#press();
    this.stage.listen($('sheetV'));
  }
  open(shop = false) { this.closet.load(Object.keys(ITEMS)).then(() => { if (!$('sheet').hidden) this.draw(); });                   // pictures appear as their meshes arrive
    this.shop = shop; this.trying = null; this.tab = ''; this.hint = ''; $('sheet').hidden = false; if (this.stage.isOpen) return this.draw(); this.stage.open($('sheetV')); this.draw(); const go = t => { if ($('sheet').hidden) return; this.#turn(t); this.raf = requestAnimationFrame(go); }; this.raf = requestAnimationFrame(go); }
  close() {
    $('sheet').hidden = true; cancelAnimationFrame(this.raf); this.stage.close();
  }
  get #who() { return { cls: this.save.cls, colour: this.classes[this.save.cls].col }; }
  /* A small picture of one item on your marble. Each is drawn once per class and kept. */
  shot(slot, id) {
    const key = [this.save.cls, slot, id].join(); if (this.shots[key]) return this.shots[key]; if (!this.stage.isOpen || id && !this.closet.ready(id)) return '';
    const isIn = slot === 'inside', far = slot === 'back' ? 5.6 : slot === 'wrap' ? 5.4 : isIn ? 3.7 : 4.7;
    return this.shots[key] = this.stage.picture(176, { [slot]: id }, this.#who, { yaw: FACE[slot] || .45, far, aim: isIn ? 0 : .2 });
  }
  look() { const o = {}; for (const s in SLOTS) o[s] = worn(this.save, s); if (this.shop && this.trying) o[ITEMS[this.trying].slot] = this.trying; return o; }      // trying on costs nothing
  #face(slot) { this.stage.face(FACE[slot]); }
  #turn(t) {
    const dt = Math.min(.05, (t - (this.last || t)) / 1000), look = this.look(), back = look.back || look.wrap ? 1 : 0; this.last = t;
    this.far = (this.far || 0) + (back - (this.far || 0)) * Math.min(1, dt * 6); this.stage.draw(t, look, this.#who, { far: 5.1 + 1.2 * this.far, aim: .16 + .14 * this.far });      // step back for a cape or banner
  }
  wear(id) {
    const slot = id === NONE || id === CLASS ? this.slot : ITEMS[id].slot;
    if (id !== NONE && id !== CLASS && !owns(this.save, id)) { this.hint = FEATS[ITEMS[id].earn] || ''; this.draw(); return; }          // not yours yet: say how to get it
    this.hint = ''; this.choose(slot, id === CLASS || (slot !== 'hat' && id === NONE) ? null : id);             // "Class hat" is no choice made, so it follows the class. Any hat you pick stays on
    this.draw();
  }
  /* The big button: to the shop from the sheet; in the shop it buys what you are trying on, or puts it on if it is yours. */
  #press() {
    if (!this.shop) return this.open(true);
    const id = this.trying, it = ITEMS[id]; if (!it) return;
    if (!owns(this.save, id)) { if (!it.cost || this.save.gold < it.cost) return; this.buy(id, it.cost); }
    this.slot = it.slot; this.wear(id);
  }
  #shelf() {
    const { save, tab, trying } = this, now = this.look(), kinds = Object.keys(SLOTS).filter(s => Object.values(ITEMS).some(i => i.slot === s && !i.free)), it = ITEMS[trying], mine = trying && owns(save, trying), short = it ? it.cost - save.gold : 0;
    $('tabs').innerHTML = kinds.length < 2 ? '' : ['', ...kinds].map(s => `<button data-tab="${s}" aria-pressed="${s === tab}">${s ? SLOTS[s][1] : 'All'}</button>`).join('');
    $('items').innerHTML = Object.keys(ITEMS).filter(k => !ITEMS[k].free && !this.classes[k] && (!ITEMS[k].secret || owns(save, k)) && (!tab || ITEMS[k].slot === tab)).map(k => { const on = now[ITEMS[k].slot] === k; return this.card(k, owns(save, k) ? (on && worn(save, ITEMS[k].slot) === k ? 'Wearing' : 'Yours') : ITEMS[k].earn ? 'Earned only' : COIN + ITEMS[k].cost.toLocaleString(), k === trying); }).join('');
    $('sheetC').textContent = it ? (mine ? it.name : it.earn ? `${it.name}: ${FEATS[it.earn].toLowerCase()}` : `Trying on: ${it.name}`) : 'Tap anything to try it on';
    const b = $('sheetB'); b.disabled = !it || (!mine && (it.earn || short > 0)) || (mine && worn(save, it.slot) === trying);
    b.innerHTML = !it ? 'Choose something' : mine ? (worn(save, it.slot) === trying ? 'Wearing it' : 'Wear it') : it.earn ? 'Gold can\'t buy this' : short > 0 ? `${COIN}${short.toLocaleString()} more to go` : `Buy for ${COIN}${it.cost.toLocaleString()}`;
    for (const tabGo of $('tabs').children) tabGo.onclick = () => { this.tab = tabGo.dataset.tab; this.draw(); };
    for (const item of $('items').children) item.onclick = () => { this.trying = item.dataset.item; this.#face(ITEMS[this.trying].slot); this.draw(); };
  }
  card(id, note, on, off = false) { const s = id === NONE || id === CLASS ? this.slot : ITEMS[id].slot, pic = this.shot(s, id === NONE ? null : id === CLASS ? this.save.cls : id); return `<button class="item${off ? ' off' : ''}" data-item="${id}" aria-pressed="${on}">${pic ? `<img src="${pic}" alt="">` : ''}<b>${id === NONE ? SLOTS[s][2] : id === CLASS ? 'Class hat' : ITEMS[id].name}</b><small>${note}</small></button>`; }
  /* An empty slot shows a faint example of what goes there. */
  draw() {
    const { save, slot } = this, now = this.look(), st = save.stats;
    $('sheetGold').textContent = save.gold.toLocaleString(); $('sheetH').textContent = this.shop ? 'Shop' : 'Your marble'; for (const n of ['slots', 'stats', 'sheetT']) $(n).hidden = this.shop; $('tabs').hidden = !this.shop;
    if (this.shop) return this.#shelf();
    $('sheetB').disabled = false; $('sheetB').textContent = 'Visit the shop'; $('sheetC').textContent = this.hint || this.classes[save.cls].name;
    $('slots').innerHTML = Object.keys(SLOTS).map(s => { const on = now[s], pic = this.shot(s, on || Object.keys(ITEMS).find(k => ITEMS[k].slot === s)); return `<button data-slot="${s}" aria-pressed="${s === slot}">${pic ? `<img src="${pic}" alt=""${on ? '' : ' class="none"'}>` : ''}${SLOTS[s][0]}</button>`; }).join('');
    $('sheetT').textContent = SLOTS[slot][1];
    $('items').innerHTML = [...(slot === 'hat' ? [CLASS] : []), NONE, ...Object.keys(ITEMS).filter(k => ITEMS[k].slot === slot && (owns(save, k) || this.classes[k]))].map(k => {
      const own = k === NONE || k === CLASS || owns(save, k), on = k === (slot === 'hat' && !(save.wear.hat === NONE || owns(save, save.wear.hat)) ? CLASS : now[slot] || NONE);
      return this.card(k, on ? 'Wearing' : !own ? `Do a run as ${this.classes[k].name}` : k === CLASS ? 'Follows your class' : k === NONE || ITEMS[k].free ? 'Stock' : 'Owned', on, !own);
    }).join('');
    $('stats').innerHTML = [['Deepest floor', st.floor], ['Best combo', st.combo], ['Bosses beaten', st.bosses], ['Smashed', st.ko]].map(([n, v]) => `<div><b>${(v || 0).toLocaleString()}</b>${n}</div>`).join('');
    for (const b of $('slots').children) b.onclick = () => { this.hint = ''; this.slot = b.dataset.slot; this.#face(this.slot); this.draw(); };
    for (const b of $('items').children) b.onclick = () => this.wear(b.dataset.item);
  }
}
