// Builds the starter models from code. They are placeholders with some character: replace any .glb, keep its id in the manifest.
// Horde models are tinted in game (red imps, purple brutes...), so bodies are near-white and only dark or pale details stand out.
import * as THREE from 'three';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { writeFileSync } from 'node:fs';
globalThis.FileReader = class { readAsArrayBuffer(b) { b.arrayBuffer().then(r => { this.result = r; this.onloadend(); }); } };
const PI = Math.PI, V = (x, y) => new THREE.Vector2(x, y);
const paint = (g, c) => { g = g.index ? g.toNonIndexed() : g; g.deleteAttribute('uv'); const k = new THREE.Color(c), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) k.toArray(a, i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };
const lathe = (p, n = 11) => new THREE.LatheGeometry(p.map(q => V(...q)), n), ball = (r, a = 8, b = 5) => new THREE.SphereGeometry(r, a, b), cone = (r, h, n = 7) => new THREE.ConeGeometry(r, h, n), box = (...a) => new THREE.BoxGeometry(...a), tube = (a, b, h, n = 8, open) => new THREE.CylinderGeometry(a, b, h, n, 1, open);
const both = f => [-1, 1].flatMap(f), skin = '#f4f4f4', shade = '#c9c9c9', dark = '#101010', bone = '#ffffff';
const save = async (name, parts) => {
  const m = new THREE.Mesh(mergeGeometries(parts), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .8 })); m.name = name;
  const out = await new GLTFExporter().parseAsync(m, { binary: true }); writeFileSync(`assets/models/${name}.glb`, Buffer.from(out)); console.log(name, m.geometry.attributes.position.count / 3 | 0, 'triangles');
};
await save('imp', [
  paint(lathe([[0, .06], [.36, .06], [.46, .2], [.44, .42], [.36, .62], [.22, .78], [0, .84]]), skin),
  paint(ball(.3).scale(1, .8, .5).translate(0, .3, .27), shade),
  ...both(s => [paint(cone(.07, .3).rotateZ(-s * .55).translate(s * .27, .88, .02), bone), paint(cone(.1, .4, 5).scale(1, 1, .4).rotateZ(-s * 1.75).translate(s * .5, .6, 0), skin),
    paint(ball(.095).scale(1, 1.25, .6).translate(s * .155, .56, .36), dark), paint(box(.24, .06, .07).rotateZ(s * .5).translate(s * .16, .69, .36), dark),
    paint(cone(.035, .11, 5).translate(s * .09, .4, .43), bone), paint(ball(.15).scale(1, .55, 1.4).translate(s * .2, .07, .1), shade), paint(ball(.1).translate(s * .47, .3, .14), shade)]),
  paint(box(.26, .035, .05).translate(0, .37, .43), dark), paint(tube(.03, .06, .4, 6).rotateX(-1).translate(0, .24, -.55), skin), paint(cone(.09, .18, 4).rotateX(-1).translate(0, .37, -.77), dark)]);
await save('toad', [
  paint(lathe([[0, 0], [.4, 0], [.52, .16], [.5, .38], [.36, .56], [0, .62]]), skin), paint(ball(.34).scale(1, .75, .5).translate(0, .24, .3), shade),
  paint(tube(.2, .29, .3, 12, true).rotateX(.5).translate(0, .68, .14), shade), paint(tube(.19, .19, .02, 12).rotateX(.5).translate(0, .78, .19), dark),
  ...both(s => [paint(ball(.14).translate(s * .33, .62, .14), skin), paint(ball(.075).translate(s * .35, .65, .25), dark), paint(ball(.17).scale(.8, .6, 1.5).translate(s * .42, .1, .22), shade), paint(ball(.07).translate(s * .25, .5, -.3), shade), paint(ball(.05).translate(s * .4, .38, -.2), shade)])]);
await save('gargoyle', [
  paint(tube(.5, .6, .16, 8).translate(0, .08, 0), shade), paint(tube(.38, .46, .16, 8).translate(0, .24, 0), skin),
  paint(ball(.36, 12, 9).scale(1, 1.05, 1).translate(0, .66, 0), skin), paint(box(.42, .2, .3).translate(0, .42, .16), skin),
  paint(tube(.13, .16, .34, 10).rotateX(PI / 2).translate(0, .5, .46), dark), paint(tube(.17, .17, .06, 10).rotateX(PI / 2).translate(0, .5, .6), shade),
  ...both(s => [paint(ball(.1).translate(s * .15, .73, .3), dark), paint(cone(.09, .34, 6).rotateZ(-s * .8).translate(s * .33, .98, 0), bone), paint(cone(.3, .55, 3).scale(1, 1, .15).rotateZ(-s * 1.1).translate(s * .52, .62, -.2), shade), paint(box(.05, .09, .05).translate(s * .12, .62, .36), bone)])]);
const stone = '#8d86a8', iron = '#2b2748';
await save('brazier', [
  paint(box(1.5, .5, 1.5).translate(0, .25, 0), stone), paint(tube(.45, .55, 5.6, 8).translate(0, 3.2, 0), stone), paint(box(1.25, .35, 1.25).translate(0, 6.1, 0), stone),
  paint(lathe([[.2, 6.25], [.62, 6.55], [.8, 7], [.68, 7], [.5, 6.7], [0, 6.6]], 10), iron), paint(cone(.5, 1.5, 7).translate(0, 7.4, 0), '#ff7a1a'), paint(cone(.28, 1, 6).translate(.12, 7.35, .3), '#ffd23a'), paint(cone(.24, .9, 6).translate(-.22, 7.3, .2), '#ffb020')]);
