/** The hats: one per class and more to buy, built from simple shapes. Each sits on a marble of radius .6 with its origin at the marble's centre. */
import * as THREE from 'three';

const lathe = (pts, n = 22) => new THREE.LatheGeometry(pts.map(a => new THREE.Vector2(...a)), n), dome = (r, sy = 1) => new THREE.SphereGeometry(r, 22, 9, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, sy, 1);
const horn = side => {
  const V = (x, y) => new THREE.Vector3(side * x, y, 0), c = new THREE.CatmullRomCurve3([V(.36, .14), V(.72, .2), V(.88, .46), V(.8, .76)]), g = new THREE.TubeGeometry(c, 10, .13, 8), P = g.attributes.position;
  for (let i = 0; i <= 10; i++) { const o = c.getPointAt(i / 10), k = 1 - i / 10 * .93; for (let j = 0; j <= 8; j++) { const n = i * 9 + j; P.setXYZ(n, o.x + (P.getX(n) - o.x) * k, o.y + (P.getY(n) - o.y) * k, P.getZ(n) * k); } }
  g.computeVertexNormals(); return g;
};
const CLASS = 'class';
const brim = () => { const s = new THREE.Shape(); s.absellipse(0, 0, .44, .5, 0, Math.PI); return new THREE.ExtrudeGeometry(s, { depth: .05, bevelEnabled: false, curveSegments: 20 }).rotateX(Math.PI / 2); };
// [geometry, colour, position, rotation]
const HATS = {
  cap: () => [[dome(.5, .84), CLASS], [new THREE.CylinderGeometry(.505, .505, .07, 28, 1, true), '#fff3d8', [0, .03, 0]], [new THREE.SphereGeometry(.06, 10, 8), '#ffc531', [0, .43, 0]], [brim(), '#ffc531', [0, .07, .36], [.16, 0, 0]]],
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
    for (const [geo, color, pos, rot] of HATS[k]()) { const h = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: color === CLASS ? '#fff' : color, roughness: .6, side: THREE.DoubleSide })); if (color === CLASS) dyed.push(h.material); h.castShadow = true; if (pos) h.position.set(...pos); if (rot) h.rotation.set(...rot); g.add(h); }
  }
  Object.defineProperty(all, 'tint', { value: c => { for (const m of dyed) m.color.set(c); } });       // not listed with the hats
  return all;
}
