/**
 * AssetManager: one cached copy of everything, looked up by logical id ("enemy.grunt"), never by path.
 *
 * - assets/manifest.json maps ids to files. An id that is missing, or fails to load, returns null and the game draws its
 *   built-in primitive instead, so art can be replaced one piece at a time.
 * - Nothing here throws during play. Problems go to the console and to `assets.problems`.
 * - Enemies are drawn with InstancedMesh, so `geometry(id)` flattens a model to ONE geometry and ONE material. Cloning a
 *   cached model per enemy would share memory but still cost a draw call each, which is too slow for a horde.
 *   Use `model(id)` for one-off things (bosses, props) that keep their parts, skeleton and clips.
 */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';

const ROOT = new URL('../', import.meta.url).href; // works at /marble_horde/ on Pages and at capacitor://localhost/

export class AssetManager {
  constructor(renderer, base = ROOT + 'assets/') {
    this.base = base; this.renderer = renderer;
    this.manifest = { assets: {}, groups: {}, packs: [] };
    this.cache = new Map();   // id -> Promise of a loaded record, or null if it failed
    this.done = new Map();    // id -> loaded record, for synchronous lookups while playing
    this.flat = new Map();    // id -> { geometry, material } for instancing
    this.problems = []; this.ready = false;
  }

  async init() {
    try {
      // always ask for the newest list: an old one kept by the browser would hide art added since
      const r = await fetch(this.base + 'manifest.json', { cache: 'no-cache' }); if (!r.ok) throw new Error('HTTP ' + r.status);
      const m = await r.json(); this.manifest = { assets: m.assets || {}, groups: m.groups || {}, packs: m.packs || [] };
    } catch (e) { this.#warn('manifest.json', e); }
    return this;
  }

  /** Ids in a group; unknown groups are empty. */
  group(name) { return this.manifest.groups[name] || []; }

  /** Load ids (or do nothing for ones already loaded). Always resolves. onProgress gets 0..1. */
  /** @param {string[]} ids @param {(share: number) => void} [onProgress] */
  async preload(ids, onProgress = () => {}) {
    let n = 0; const list = [...new Set(ids)]; if (!list.length) onProgress(1);
    await Promise.all(list.map(id => this.load(id).then(() => onProgress(++n / list.length))));
  }

  load(id) {
    if (this.cache.has(id)) return this.cache.get(id);
    const a = this.manifest.assets[id];
    const p = !a ? Promise.resolve(null) : this.#read(id, a).then(rec => { this.done.set(id, rec); return rec; }).catch(e => { this.#warn(id, e); return null; });
    this.cache.set(id, p); return p;
  }

  has(id) { return this.done.has(id); }
  texture(id) { return this.done.get(id)?.texture ?? null; }
  sound(id) { return this.done.get(id)?.data ?? null; } // raw bytes; decode once the AudioContext exists
  clips(id) { return this.done.get(id)?.clips ?? []; }

  /** A fresh copy that shares cached geometry and materials. */
  model(id) {
    const r = this.done.get(id); if (!r?.scene) return null;
    return r.skinned ? cloneSkinned(r.scene) : r.scene.clone();
  }

  /** The whole model as one geometry and one material, for InstancedMesh. Null if it can't be flattened. */
  geometry(id) {
    if (this.flat.has(id)) return this.flat.get(id);
    const r = this.done.get(id); if (!r) return null; // not loaded (yet), so don't remember a miss
    let out = null; if (r.scene) try { out = flatten(r.scene); } catch (e) { this.#warn(id, e); }
    this.flat.set(id, out); return out;
  }

  /** Free GPU memory for ids no longer needed. They can be loaded again later. */
  release(ids) {
    for (const id of ids) {
      const r = this.done.get(id);
      r?.texture?.dispose(); r?.scene?.traverse(o => { if (o.isMesh) { o.geometry.dispose(); for (const m of [o.material].flat()) { m.map?.dispose(); m.dispose(); } } });
      const f = this.flat.get(id); f?.geometry.dispose(); f?.material.dispose();
      this.done.delete(id); this.flat.delete(id); this.cache.delete(id);
    }
  }

  async #read(id, a) {
    const url = this.base + a.src, kind = a.type || guess(a.src);
    if (kind === 'model') {
      const g = await this.#gltf().loadAsync(url); let skinned = false;
      g.scene.traverse(o => { if (o.isMesh) { o.castShadow = true; skinned ||= !!o.isSkinnedMesh; } });
      return { scene: normalize(g.scene, a), clips: g.animations, skinned };
    }
    if (kind === 'texture') {
      const t = a.src.endsWith('.ktx2') ? await this.#ktx2().loadAsync(url) : await new THREE.TextureLoader().loadAsync(url);
      t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = Math.min(4, this.renderer.capabilities.getMaxAnisotropy());
      if (a.tile) t.repeat.setScalar(4 / a.tile); // floor UVs repeat every 4 world units
      if (a.color !== false) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return { texture: t };
    }
    if (kind === 'sound') { const r = await fetch(url), data = await r.arrayBuffer();
      if (!(r.ok || r.status === 0) || !data.byteLength) throw new Error('HTTP ' + r.status); return { data }; // inside the iPhone app, Capacitor serves media with no status at all
    }
    throw new Error('unknown asset type ' + kind);
  }

  // Decoders are created on first use. Draco and KTX2 only fetch their .wasm when a file actually needs it.
  #ktx2() { return this.k ??= new KTX2Loader().setTranscoderPath(ROOT + 'vendor/basis/').detectSupport(this.renderer); }
  #gltf() { return this.g ??= new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).setDRACOLoader(new DRACOLoader().setDecoderPath(ROOT + 'vendor/draco/')).setKTX2Loader(this.#ktx2()); }
  #warn(id, e) { this.problems.push(id); console.warn(`[assets] ${id}: ${e?.message || e}. Using the built-in shape.`); }
}

const GET = ['getX', 'getY', 'getZ'];
const guess = s => /\.(glb|gltf)$/.test(s) ? 'model' : /\.(ktx2|webp|png|jpe?g)$/.test(s) ? 'texture' : /\.(m4a|mp3|ogg|wav)$/.test(s) ? 'sound' : '?';

/**
 * Turn (`yaw`, degrees), scale to `height` world units, stand it on y=0 and centre it.
 * `scale` instead of `height` skips the measuring, for models whose horns or weapons would throw it off.
 * `pivot: "keep"` leaves the author's origin alone.
 */
export function normalize(scene, a = {}) {
  const inner = new THREE.Group(), outer = new THREE.Group(); inner.add(scene); outer.add(inner);
  inner.rotation.y = (a.yaw || 0) * Math.PI / 180; outer.updateMatrixWorld(true);
  const b = new THREE.Box3().setFromObject(outer, true), h = b.max.y - b.min.y;
  if (!(h > 0) || !isFinite(h)) throw new Error('the model is empty');
  const k = a.scale ?? (a.height ? a.height / h : 1); inner.scale.setScalar(k);
  if (a.pivot !== 'keep') inner.position.set(-(b.min.x + b.max.x) / 2 * k, -b.min.y * k, -(b.min.z + b.max.z) / 2 * k);
  outer.updateMatrixWorld(true); return outer;
}

/** Bake every part into one geometry. Material colours become vertex colours; one shared texture atlas is kept. */
function flatten(scene) {
  const parts = []; let map = null; scene.updateMatrixWorld(true);
  scene.traverse(o => {
    if (!o.isMesh) return; if (Array.isArray(o.material)) throw new Error('multi-material mesh');
    const m = o.material; if (m.map) { if (map && map.source !== m.map.source) throw new Error('more than one texture; use a single atlas for horde models'); map = m.map; }
    const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    const n = g.attributes.position.count, out = new THREE.BufferGeometry(), src = g.attributes.color, c = new Float32Array(n * 3);
    // read through the accessors: Meshopt files store small integers that must be unpacked
    const read = (at, size) => { const f = new Float32Array(n * size); for (let i = 0; i < n; i++) for (let j = 0; j < size; j++) f[i * size + j] = at[GET[j]](i); return new THREE.BufferAttribute(f, size); };
    for (let i = 0; i < n; i++) { c[i * 3] = m.color.r * (src ? src.getX(i) : 1); c[i * 3 + 1] = m.color.g * (src ? src.getY(i) : 1); c[i * 3 + 2] = m.color.b * (src ? src.getZ(i) : 1); }
    out.setAttribute('position', read(g.attributes.position, 3)); if (!g.attributes.normal) g.computeVertexNormals(); out.setAttribute('normal', read(g.attributes.normal, 3));
    out.setAttribute('color', new THREE.BufferAttribute(c, 3)); out.setAttribute('uv', g.attributes.uv ? read(g.attributes.uv, 2) : new THREE.BufferAttribute(new Float32Array(n * 2), 2));
    parts.push(out.applyMatrix4(o.matrixWorld));
  });
  if (!parts.length) throw new Error('no meshes'); const geometry = mergeGeometries(parts); if (!geometry) throw new Error('parts could not be merged');
  return { geometry, material: new THREE.MeshLambertMaterial({ vertexColors: true, map, side: THREE.DoubleSide }) };
}
