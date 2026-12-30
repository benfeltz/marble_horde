/**
 * Picture characters: flat cut-outs that face the camera, drawn as one InstancedMesh per sheet (one draw call for the horde).
 * A sheet is a grid of equal cells. Enemy rows hold four views, in this order: front, facing right, back, facing left.
 * Then the same four views again for each extra frame of movement, so a cell is view + 4 * frame.
 * The camera never turns, so four views are enough.
 */
import * as THREE from 'three';

const UP = new THREE.Vector3(0, 1, 0), m = new THREE.Matrix4(), p = new THREE.Vector3(), q = new THREE.Quaternion(), z = new THREE.Quaternion(), s = new THREE.Vector3(), Z = new THREE.Vector3(0, 0, 1);

export class SpriteSheet {
  constructor(texture, cols, rows, max) {
    const g = new THREE.PlaneGeometry(1, 1), mat = new THREE.MeshBasicMaterial({ map: texture, alphaTest: .35, side: THREE.DoubleSide });
    this.cell = new THREE.InstancedBufferAttribute(new Float32Array(max * 2), 2); this.fx = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4);
    g.setAttribute('cell', this.cell); g.setAttribute('fx', this.fx);
    mat.alphaToCoverage = true; mat.customProgramCacheKey = () => `sheet${cols}x${rows}`;
    mat.onBeforeCompile = sh => {
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 cell; attribute vec4 fx; varying vec4 vFx;')
        .replace('#include <uv_vertex>', `#include <uv_vertex>\nvMapUv = (vMapUv + cell) / vec2(${cols}.0, ${rows}.0); vFx = fx;`);
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vFx;')
        .replace('#include <map_fragment>', `#include <map_fragment>
          float lum = dot(diffuseColor.rgb, vec3(.3, .59, .11));
          diffuseColor.rgb = vFx.a > 2.5 ? vFx.rgb : vFx.a > 1.5 ? mix(diffuseColor.rgb, vec3(1.), .75) : mix(diffuseColor.rgb, vFx.rgb * min(2.2 * lum + .1, 1.4), vFx.a);`);
    };
    this.mesh = new THREE.InstancedMesh(g, mat, max); this.mesh.frustumCulled = false; this.mesh.count = 0; this.rows = rows; this.max = max; this.n = 0;
    this.light = 1; /* how bright the next ones are, 0 to 1 */ this.mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(max * 3).fill(1), 3);
  }
  begin() { this.n = 0; this.light = 1; }
  /** Stand a cut-out with its feet at x,y,z. `turn` tumbles it about its middle. `tint` recolours by `amount` (0..1); 2 means a white flash, 3 that colour all over. */
  add(col, row, x, y, zz, w, h, facing, turn = 0, tint = null, amount = 0) {
    if (this.n >= this.max) return; const n = this.n++;
    q.copy(facing); p.copy(UP).applyQuaternion(q).multiplyScalar(h / 2); p.x += x; p.y += y; p.z += zz; this.#set(n, col, row, w, h, turn, tint, amount);
  }
  /** The same, but placed by its middle. For things held or worn. */
  pin(col, row, at, w, h, facing, turn = 0, tint = null, amount = 0) { if (this.n >= this.max) return; q.copy(facing); p.copy(at); this.#set(this.n++, col, row, w, h, turn, tint, amount); }
  #set(n, col, row, w, h, turn, tint, amount) {
    if (turn) q.multiply(z.setFromAxisAngle(Z, turn));
    this.mesh.setMatrixAt(n, m.compose(p, q, s.set(w, h, 1)));
    this.cell.setXY(n, col, this.rows - 1 - row); this.fx.setXYZW(n, tint ? tint.r : 1, tint ? tint.g : 1, tint ? tint.b : 1, amount);
    this.mesh.instanceColor.setXYZ(n, this.light, this.light, this.light);
  }
  end() { this.mesh.count = this.n; this.mesh.instanceMatrix.needsUpdate = this.cell.needsUpdate = this.fx.needsUpdate = this.mesh.instanceColor.needsUpdate = true; }
}

/** Which of the four views to show. Sticks to the last one near the diagonals so it doesn't flicker. */
export function viewOf(face, last) {
  const a = (face - Math.PI / 4) / (Math.PI / 2);
  if (last !== undefined) { const d = ((a - last) % 4 + 6) % 4 - 2; if (Math.abs(d) < .62) return last; }
  return ((Math.round(a) % 4) + 4) % 4;
}

/**
 * Which frame of a walk to show, from ground covered rather than time, so feet don't slide.
 * Keeps its notes on the enemy: `wk` counts quarter cycles (step, pass, other step, pass), `still` is how long it has stood.
 * Returns 0 while standing.
 */
export function stride(e, dt, length) {
  const d = Math.hypot(e.x - (e.px ?? e.x), e.z - (e.pz ?? e.z)); e.px = e.x; e.pz = e.z;
  if (d > 1.5) return 0;                                                    // it was moved, not walking
  if (d > .15 * dt) { e.wk = (e.wk ?? e.ph ?? 0) + d / length * 4; e.still = 0; } else e.still = (e.still ?? 1) + dt;
  return e.still > .1 ? 0 : [1, 0, 2, 0][Math.floor(e.wk) & 3];
}

/** A toad's hop: gather, fly, land. Which frame to show and how many metres up, `cycle` being what `stride` counts. */
export function hop(cycle) {
  const part = (((cycle % 4) + 4) % 4) / 4;
  if (part < 0.22) return [1, 0];
  return part < 0.82 ? [2, Math.sin((Math.PI * (part - 0.22)) / 0.6) * 0.55] : [0, 0];
}
