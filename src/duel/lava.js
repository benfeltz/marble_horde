// Draws the lava far below the platform, and the embers that rise from it. Deep red, slower than anything that matters, so it isn't mistaken for an attack.
import * as THREE from 'three';
import { LAVA_DEPTH } from './platform.js';

const WIDE = 150; // metres
const EMBERS = 70;

const vertex =
  'varying vec2 at;void main(){at=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';
/** Three layers of noise that slide over each other: dark crust, with the glow in its cracks. */
const fragment = `varying vec2 at;uniform float time;
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
float layers(vec2 p){return noise(p)*.55+noise(p*2.1+7.)*.3+noise(p*4.3+3.)*.15;}
void main(){
  vec2 p=at*.1;
  float bend=layers(p+time*.04);
  float crust=layers(p*1.3+bend*1.6-time*.03);
  float crack=1.-smoothstep(.0,.08,abs(crust-.5));
  vec3 colour=mix(vec3(.13,.015,.02),vec3(.34,.035,.02),smoothstep(.35,.7,crust));
  colour=mix(colour,vec3(.86,.25,.03),crack*(.35+.5*bend));
  gl_FragColor=vec4(colour*(1.-smoothstep(30.,72.,length(at))*.75),1.);
}`;

export class LavaArt {
  #time = { value: 0 };
  #embers;
  /** Where each ember rises, and when: x, z, how far it is on its way, how fast. */
  #paths = Array.from({ length: EMBERS }, () => [Math.random() * 50 - 25, Math.random() * 50 - 25, Math.random(), 0.1 + Math.random() * 0.15]); // prettier-ignore

  /** @param {THREE.Object3D} group */
  constructor(group) {
    const flat = new THREE.PlaneGeometry(WIDE, WIDE).rotateX(-Math.PI / 2);
    const look = { uniforms: { time: this.#time }, vertexShader: vertex, fragmentShader: fragment };
    const lake = new THREE.Mesh(flat, new THREE.ShaderMaterial(look));
    lake.position.y = -LAVA_DEPTH;
    lake.renderOrder = -4;
    const dots = new THREE.BufferGeometry();
    dots.setAttribute('position', new THREE.BufferAttribute(new Float32Array(EMBERS * 3), 3));
    const glow = { color: '#ff8a3c', size: 0.2, transparent: true, opacity: 0.8, depthWrite: false };
    this.#embers = new THREE.Points(dots, new THREE.PointsMaterial(glow));
    this.#embers.frustumCulled = false;
    group.add(lake, this.#embers);
  }

  /** @param {number} time seconds; the same every frame for people who want less motion */
  draw(time) {
    this.#time.value = time;
    const { position } = this.#embers.geometry.attributes;
    this.#paths.forEach(([x, z, start, pace], i) => {
      const up = (start + time * pace) % 1;
      position.setXYZ(i, x + Math.sin(time + i) * 0.6, -LAVA_DEPTH + up * 15, z + Math.cos(time * 0.8 + i) * 0.6);
    });
    position.needsUpdate = true;
  }
}
