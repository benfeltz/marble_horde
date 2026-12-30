// What lava looks like, and the embers that rise from it. Deep red, slower than anything that matters, so it isn't mistaken for an attack.
import * as THREE from 'three';

const vertex =
  'varying vec2 at;void main(){at=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';
/** Three layers of noise that slide over each other: dark crust, with the glow in its cracks. */
const fragment = `varying vec2 at;uniform float time;uniform vec2 ends;uniform float bright;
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
  gl_FragColor=vec4(colour*bright*(1.-smoothstep(ends.x,ends.y,length(at))*.75),1.);
}`;

/** A flat lake of it. `ends`: metres from its middle where it starts to darken, and where it is darkest. @param {number} wide metres @param {[number, number]} ends @param {{value: number}} time @param {number} [bright] */
export function lavaLake(wide, ends, time, bright = 1) {
  const flat = new THREE.PlaneGeometry(wide, wide).rotateX(-Math.PI / 2);
  const uniforms = { time, ends: { value: new THREE.Vector2(...ends) }, bright: { value: bright } };
  const lake = new THREE.Mesh(
    flat,
    new THREE.ShaderMaterial({ uniforms, vertexShader: vertex, fragmentShader: fragment }),
  );
  lake.renderOrder = -4;
  return lake;
}

export class Embers {
  #paths;
  #points;
  #rises;

  /** `wide`: metres across the square they rise from, `rises`: metres. @param {{count: number, wide: number, rises: number}} shape */
  constructor({ count, wide, rises }) {
    this.#rises = rises;
    /** Where each rises, and when: x, z, how far it is on its way, how fast. */
    this.#paths = Array.from({ length: count }, () => [(Math.random() - 0.5) * wide, (Math.random() - 0.5) * wide, Math.random(), 0.1 + Math.random() * 0.15]); // prettier-ignore
    const dots = new THREE.BufferGeometry();
    dots.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3));
    const glow = { color: '#ff8a3c', size: 0.2, transparent: true, opacity: 0.8, depthWrite: false };
    this.#points = new THREE.Points(dots, new THREE.PointsMaterial(glow));
    this.#points.frustumCulled = false;
  }

  get mesh() {
    return this.#points;
  }

  /** @param {number} time @param {number} from the height they rise from */
  draw(time, from) {
    const { position } = this.#points.geometry.attributes;
    this.#paths.forEach(([x, z, start, pace], i) => {
      const up = (start + time * pace) % 1;
      position.setXYZ(i, x + Math.sin(time + i) * 0.6, from + up * this.#rises, z + Math.cos(time * 0.8 + i) * 0.6);
    });
    position.needsUpdate = true;
  }
}
