/** The hats: one per class and more to buy, built from simple shapes. Each sits on a marble of radius .6 with its origin at the marble's centre. */
import * as THREE from 'three';

const lathe = (pts, n = 22) => new THREE.LatheGeometry(pts.map(a => new THREE.Vector2(...a)), n), dome = (r, sy = 1) => new THREE.SphereGeometry(r, 22, 9, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, sy, 1);
const horn = side => {
  const V = (x, y) => new THREE.Vector3(side * x, y, 0), c = new THREE.CatmullRomCurve3([V(.36, .14), V(.72, .2), V(.88, .46), V(.8, .76)]), g = new THREE.TubeGeometry(c, 10, .13, 8), P = g.attributes.position;
  for (let i = 0; i <= 10; i++) { const o = c.getPointAt(i / 10), k = 1 - i / 10 * .93; for (let j = 0; j <= 8; j++) { const n = i * 9 + j; P.setXYZ(n, o.x + (P.getX(n) - o.x) * k, o.y + (P.getY(n) - o.y) * k, P.getZ(n) * k); } }
  g.computeVertexNormals(); return g;
};
const CLASS = 'class';
const tail = () => { // the floppy end of a Santa hat
  const V = (x, y, z) => new THREE.Vector3(x, y, z), c = new THREE.CatmullRomCurve3([V(0, .56, 0), V(.06, .76, -.04), V(.28, .8, -.12), V(.46, .58, -.18)]), g = new THREE.TubeGeometry(c, 14, .18, 10), P = g.attributes.position;
  for (let i = 0; i <= 14; i++) { const o = c.getPointAt(i / 14), k = 1 - i / 14 * .7; for (let j = 0; j <= 10; j++) { const n = i * 11 + j; P.setXYZ(n, o.x + (P.getX(n) - o.x) * k, o.y + (P.getY(n) - o.y) * k, o.z + (P.getZ(n) - o.z) * k); } }
  g.computeVertexNormals(); return g;
};
const cocked = () => { const s = new THREE.Shape(); s.moveTo(-.86, .06); s.quadraticCurveTo(-.5, .16, -.42, .46); s.quadraticCurveTo(0, .82, .42, .46); s.quadraticCurveTo(.5, .16, .86, .06); s.quadraticCurveTo(0, -.16, -.86, .06); return s; };
const plate = (d, k = 1) => new THREE.ExtrudeGeometry(cocked(), { depth: d, bevelEnabled: false, curveSegments: 14 }).scale(k, k, 1);
const brim = () => { const s = new THREE.Shape(); s.absellipse(0, 0, .44, .5, 0, Math.PI); return new THREE.ExtrudeGeometry(s, { depth: .05, bevelEnabled: false, curveSegments: 20 }).rotateX(Math.PI / 2); };
const points = () => { // the gold band of the crown, rising to six points
  const n = 48, P = [], I = [], g = new THREE.BufferGeometry(); for (let i = 0; i <= n; i++) { const a = i / n * Math.PI * 2, h = .2 + .3 * Math.abs((i / n * 6) % 1 - .5) * 2, q = i * 2; P.push(Math.sin(a) * .46, -.02, Math.cos(a) * .46, Math.sin(a) * .54, h, Math.cos(a) * .54); if (i < n) I.push(q, q + 2, q + 1, q + 1, q + 2, q + 3); }
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return g;
};
const GOLD = { metalness: .35, roughness: .3 };
// [geometry, colour, position, rotation, anything else for the material]
const HATS = {
  cap: () => [[dome(.5, .84), CLASS], [new THREE.CylinderGeometry(.505, .505, .07, 28, 1, true), '#fff3d8', [0, .03, 0]], [new THREE.SphereGeometry(.06, 10, 8), '#ffc531', [0, .43, 0]], [brim(), '#ffc531', [0, .07, .36], [.16, 0, 0]]],
  party: () => [...[0, 1, 2, 3, 4].map(i => [lathe([[.44 - i * .085, i * .19], [.44 - (i + 1) * .085, (i + 1) * .19]]), ['#ff5fa2', '#ffc531', '#3fc3ff', '#ffc531', '#ff5fa2'][i]]), [new THREE.IcosahedronGeometry(.13, 1), '#fff3d8', [0, .98, 0]]],
  santa: () => [[lathe([[.46, 0], [.4, .25], [.27, .5], [.17, .62]]), '#d8263c'], [tail(), '#d8263c'], [new THREE.TorusGeometry(.45, .1, 10, 30).rotateX(Math.PI / 2), '#ffffff', [0, .03, 0]], [new THREE.SphereGeometry(.12, 14, 10), '#ffffff', [.47, .5, -.18]]],
  pirate: () => [[dome(.47, .8), '#2a2440'], [plate(.05, 1.05), '#ffc531', [0, 0, .3], [-.16, 0, 0]], [plate(.05), '#2a2440', [0, 0, .34], [-.16, 0, 0]], [plate(.05, 1.05), '#ffc531', [0, 0, -.35], [.16, 0, 0]], [plate(.05), '#2a2440', [0, 0, -.39], [.16, 0, 0]],
    [new THREE.SphereGeometry(.14, 14, 10).scale(1, .95, .4), '#fff3d8', [0, .3, .37], [-.16, 0, 0]], [new THREE.BoxGeometry(.13, .09, .06), '#fff3d8', [0, .18, .4], [-.16, 0, 0]], ...[-1, 1].flatMap(s => [[new THREE.SphereGeometry(.036, 8, 6), '#2a2440', [s * .05, .3, .425]], [new THREE.CylinderGeometry(.025, .025, .48, 7), '#fff3d8', [0, .2, .385], [-.16, 0, s * 1.1]]])],
  crown: () => [[dome(.47, .6), '#a3203a'], [points(), '#ffc531', null, null, GOLD], [new THREE.TorusGeometry(.47, .045, 8, 32).rotateX(Math.PI / 2), '#ffc531', null, null, GOLD],
    ...[0, 1, 2, 3, 4, 5].flatMap(i => { const a = i * Math.PI / 3, b = a + Math.PI / 6; return [[new THREE.SphereGeometry(.055, 10, 8), '#fff3d8', [Math.sin(a) * .54, .53, Math.cos(a) * .54]], [new THREE.OctahedronGeometry(.07), i % 2 ? '#f0364f' : '#5b8cff', [Math.sin(b) * .49, .1, Math.cos(b) * .49], null, { roughness: .2 }]]; })],
  halo: () => [[new THREE.TorusGeometry(.4, .06, 10, 40).rotateX(Math.PI / 2), '#ffd84a', [0, .5, 0], [-.12, 0, 0]]],
  archer: () => [
    [lathe([[.45, 0], [.42, .16], [.3, .34], [0, .42]]).scale(1, 1, 1.12), '#22a565'], [new THREE.CylinderGeometry(.5, .45, .13, 22, 1, true).scale(1, 1, 1.12), '#0a5c39', [0, .06, 0]],
    [new THREE.ConeGeometry(.27, .72, 4).scale(1, 1, .3).rotateX(Math.PI / 2), '#0a5c39', [0, .05, .7]],
    [new THREE.SphereGeometry(.5, 10, 8).scale(.13, .95, .3), '#ff3d2e', [.4, .46, -.3], [-.75, 0, -.25]], [new THREE.CylinderGeometry(.025, .025, .9, 6), '#fff3d8', [.41, .4, -.26], [-.75, 0, -.25]]],
  mage: () => [
    [lathe([[.7, -.02], [.69, .04], [.42, .08], [.4, .14]]), '#7b2fd0'], [lathe([[.41, .06], [.3, .42], [.18, .78], [.1, .96]]), '#7b2fd0'], [new THREE.ConeGeometry(.11, .42, 10), '#7b2fd0', [0, 1.05, -.13], [-.9, 0, 0]], [lathe([[.44, .08], [.4, .21]]), '#ffc531'],
    ...[[.5, .44, .31], [-.6, .62, .25], [2.4, .5, .29], [1.5, .7, .22], [-2, .45, .3]].map(([a, y, r]) => [new THREE.OctahedronGeometry(.085), '#ffc531', [Math.sin(a) * r, y, Math.cos(a) * r]])],
  bruiser: () => [
    [dome(.46, .85), '#8b93a5'], [new THREE.TorusGeometry(.46, .075, 8, 26).rotateX(Math.PI / 2), '#b5742c', [0, .02, 0]], [new THREE.TorusGeometry(.445, .05, 6, 20, Math.PI).scale(1, .88, 1).rotateY(Math.PI / 2), '#b5742c'], [horn(-1), '#fff3d8'], [horn(1), '#fff3d8']],
  guardian: () => [
    [dome(.48, .98), '#c6cedd'], [new THREE.CylinderGeometry(.5, .5, .12, 24, 1, true), '#ffc531', [0, .03, 0]], [new THREE.BoxGeometry(.4, .08, .1), '#1f1a45', [0, .2, .44]],
    ...Array.from({ length: 7 }, (_, i) => { const a = -.55 + i * .33; return [new THREE.SphereGeometry(.17 - .009 * i, 9, 7), i % 2 ? '#e02f45' : '#f0364f', [0, .47 + .2 * Math.cos(a - .3), -.5 * Math.sin(a - .1)]]; })]
};
export function makeHats() {
  const all = {}, dyed = [];                                                                  // dyed: the parts that take the class colour
  for (const k in HATS) {
    const g = all[k] = new THREE.Group(); g.visible = false;
    for (const [geo, color, pos, rot, more] of HATS[k]()) { const h = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: color === CLASS ? '#fff' : color, roughness: .6, side: THREE.DoubleSide, ...more })); if (color === CLASS) dyed.push(h.material); h.castShadow = true; if (pos) h.position.set(...pos); if (rot) h.rotation.set(...rot); g.add(h); }
  }
  Object.defineProperty(all, 'tint', { value: c => { for (const m of dyed) m.color.set(c); } });       // not listed with the hats
  return all;
}
