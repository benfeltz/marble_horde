// Hot stone: roll fast enough to smash and the floor glows behind you, cracks hottest, then cools. Orange, never the red of an enemy's warning.
// A ring of strips laid on the ground: each is written once and the shader does the cooling. Only where the marble touches, so a jump leaves a gap.
import * as THREE from 'three';
import { ground, inPit, isFloor } from '../world/level.js';

const STRIPS = 128;
const ACROSS = 5; // points across one strip
const COOL = 1.1; // seconds
const APART = 0.3; // metres between strips
const COLD = -99; // laid so long ago that nothing shows

const VERTEX = `
  attribute vec3 hot;varying vec3 h;varying vec2 u; void main(){h=hot;u=position.xz/4.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;
// `n` makes some of the stone hold its heat longer; `crack` is where the picture is dark.
const FRAGMENT = `
  uniform float now;uniform mat3 uvT;uniform sampler2D map;varying vec3 h;varying vec2 u;void main(){
   float age=(now-h.x)/${COOL.toFixed(2)};if(age<0.||age>1.)discard;
   vec2 q=u*7.;float n=.5+.25*(sin(q.x*1.7+sin(q.y*1.3)*1.6)+sin(q.y*2.1+sin(q.x*1.9)*1.4));
   vec3 t=texture2D(map,(uvT*vec3(u,1.)).xy).rgb;float l=dot(t,vec3(.3,.6,.1)),crack=1.-smoothstep(.1,.36,l),w=abs(h.z)+(n-.5)*.35,k=clamp((1.-age)*1.15-(n-.5)*.3*age,0.,1.)*h.y,mid=k*clamp(1.-w*w,0.,1.);
   vec3 c=mix(vec3(.2,.012,.006),vec3(.8,.085,.008),mid)*(.3+l*1.7);c+=vec3(1.,.42,.06)*pow(mid,6.)*.6;c=mix(c,mix(vec3(1.,.28,.02),vec3(1.,.86,.42),k),crack*smoothstep(0.,.35,k));
   gl_FragColor=vec4(c,(1.-smoothstep(.55,1.,w))*smoothstep(0.,.5,k)*mix(.72,1.,crack));
   #include <colorspace_fragment>
  }`;

function newMesh() {
  const g = new THREE.BufferGeometry();
  const points = STRIPS * ACROSS;
  const threeEach = () => new THREE.BufferAttribute(new Float32Array(points * 3), 3);
  g.setAttribute('position', threeEach());
  g.setAttribute('hot', threeEach()); // when it was laid, how hot, how far across
  g.setIndex(new THREE.BufferAttribute(new Uint16Array(STRIPS * (ACROSS - 1) * 6), 1));
  const grey = new THREE.DataTexture(new Uint8Array([150, 150, 150, 255]), 1, 1);
  grey.needsUpdate = true;
  const material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -6,
    uniforms: { now: { value: 0 }, map: { value: grey }, uvT: { value: new THREE.Matrix3() } },
    vertexShader: VERTEX, fragmentShader: FRAGMENT,
  }); // prettier-ignore
  const mesh = new THREE.Mesh(g, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 0;
  return { mesh, grey };
}

export class HotStone {
  #mesh;
  #grey;
  #groundY;
  #next = 0; // the strip to write
  #run = 0; // strips since the marble last left the ground or slowed down
  #last = { x: 0, z: 0 };

  /** `groundY(x, z)` is the height to draw things at. @param {{scene: THREE.Scene, groundY: (x: number, z: number) => number}} shown */
  constructor({ scene, groundY }) {
    const { mesh, grey } = newMesh();
    this.#mesh = mesh;
    this.#grey = grey;
    this.#groundY = groundY;
    scene.add(mesh);
  }

  get mesh() {
    return this.#mesh;
  }

  /** Cold everywhere. */
  clear() {
    const { hot } = this.#mesh.geometry.attributes;
    hot.array.fill(COLD);
    hot.needsUpdate = true;
    this.#run = 0;
  }

  /** The marble rolled on. `isFast`: enough to smash. @param {{x: number, y: number, z: number, vx: number, vz: number}} marble @param {{radius: number, time: number, isFast: boolean}} now */
  lay(marble, { radius, time, isFast }) {
    const { x, y, z } = marble;
    const touches = isFast && isFloor(x, z) && !inPit(x, z) && y - radius - ground(x, z).h < 0.35;
    if (!touches) {
      this.#run = 0;
      return;
    }
    const far = Math.hypot(x - this.#last.x, z - this.#last.z);
    if (this.#run && far < APART) return;
    if (far > 3) this.#run = 0; // put somewhere else
    this.#write(marble, radius, time);
    this.#join();
    this.#next = (this.#next + 1) % STRIPS;
    this.#run++;
    this.#last = { x, z };
  }

  /** The points of one strip, across the way it rolls. */
  #write({ x, y, z, vx, vz }, radius, time) {
    const { position, hot } = this.#mesh.geometry.attributes;
    const v = Math.hypot(vx, vz) || 1;
    for (let i = 0; i < ACROSS; i++) {
      const side = (i / (ACROSS - 1)) * 2 - 1;
      const px = x + (-vz / v) * side * radius * 0.95;
      const pz = z + (vx / v) * side * radius * 0.95;
      const height = isFloor(px, pz) ? this.#groundY(px, pz) : y - radius;
      position.setXYZ(this.#next * ACROSS + i, px, height + 0.03, pz);
      hot.setXYZ(this.#next * ACROSS + i, time, Math.min(1, this.#run / 4), side);
    }
    position.needsUpdate = hot.needsUpdate = true;
  }

  /** Tie it to the one before, unless this starts a new trail, and cut the oldest loose. */
  #join() {
    const { index } = this.#mesh.geometry;
    const before = (this.#next + STRIPS - 1) % STRIPS;
    const each = (ACROSS - 1) * 6;
    for (let i = 0; i < ACROSS - 1; i++) {
      const [a, b] = [before * ACROSS + i, this.#next * ACROSS + i];
      index.array.set(this.#run ? [a, a + 1, b, a + 1, b + 1, b] : [0, 0, 0, 0, 0, 0], this.#next * each + i * 6);
    }
    const after = (this.#next + 1) % STRIPS;
    index.array.fill(0, after * each, (after + 1) * each);
    index.needsUpdate = true;
  }

  /** `stone`: the picture on the floor, so the glow follows its cracks. @param {number} time @param {THREE.Texture | null} stone */
  draw(time, stone) {
    const { now, map, uvT } = this.#mesh.material.uniforms;
    const picture = stone || this.#grey;
    picture.updateMatrix();
    now.value = time;
    map.value = picture;
    uvT.value.copy(picture.matrix);
  }
}
