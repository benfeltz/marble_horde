// Draws the platform of the duel: the disc, the stone rim that cracks and falls, and the four chains. It leans exactly as the floor under you does.
import * as THREE from 'three';
import * as chains from './chains.js';
import { PIECES, RADIUS, views as rimPieces } from './rim.js';

const TURN = Math.PI * 2;
const RIM = { wide: 0.85, high: 0.85 };
const LINKS = 22;
const FALLS = 1.3; // seconds until what broke is out of sight
const TILE = 8; // metres one copy of the stone's picture spans
const STONE = '#8d83b4';

const chainEnd = { out: 9, up: 15 }; // metres beyond the rim, and above it

/** One stretch of the rim, from angle 0 on. */
function pieceShape() {
  const step = TURN / PIECES;
  const arc = new THREE.Shape();
  arc.absarc(0, 0, RADIUS + RIM.wide, 0.008, step - 0.008, false);
  arc.absarc(0, 0, RADIUS, step - 0.008, 0.008, true);
  const bevel = { depth: RIM.high, bevelEnabled: true, bevelSize: 0.06, bevelThickness: 0.06, bevelSegments: 1, curveSegments: 6 }; // prettier-ignore
  return new THREE.ExtrudeGeometry(arc, bevel).rotateX(Math.PI / 2).translate(0, RIM.high, 0);
}

/** The top, with the stone's picture laid over it in metres. */
function topShape() {
  const top = new THREE.CircleGeometry(RADIUS + RIM.wide, 72).rotateX(-Math.PI / 2);
  const { position, uv } = top.attributes;
  for (let i = 0; i < position.count; i++) uv.setXY(i, position.getX(i) / TILE, position.getZ(i) / TILE);
  return top;
}

const lambert = (color, more = {}) => new THREE.MeshLambertMaterial({ color, ...more });

export class PlatformArt {
  #assets;
  #group = new THREE.Group();
  #top;
  #whole = lambert(STONE);
  #cracked = lambert('#5b4a6e', { emissive: '#c23a10', emissiveIntensity: 0.55 });
  /** @type {THREE.Mesh[]} */
  #rim;
  #links;
  #anchors;
  #at = new THREE.Object3D();

  /** @param {THREE.Object3D} group @param {any} assets */
  constructor(group, assets) {
    this.#assets = assets;
    this.#group.matrixAutoUpdate = false;
    this.#top = new THREE.Mesh(topShape(), lambert(STONE));
    this.#top.receiveShadow = true;
    const inlay = new THREE.Mesh(new THREE.RingGeometry(3.4, 3.7, 48).rotateX(-Math.PI / 2), lambert('#4b3f73'));
    inlay.position.y = 0.02;
    const outside = RADIUS + RIM.wide;
    const side = new THREE.Mesh(new THREE.CylinderGeometry(outside, outside - 0.8, 1.3, 72, 1, true), lambert('#4a3a63', { emissive: '#5a1408' })); // prettier-ignore
    side.position.y = -0.66;
    const rock = new THREE.Mesh(new THREE.ConeGeometry(outside - 0.8, 5, 18, 3).rotateX(Math.PI), lambert('#2c2140', { emissive: '#6a1a08', flatShading: true })); // prettier-ignore
    rock.position.y = -3.8;
    this.#group.add(this.#top, inlay, side, rock);
    this.#rim = this.#makeRim();
    [this.#links, this.#anchors] = this.#makeChains();
    group.add(this.#group);
  }

  #makeRim() {
    const shape = pieceShape();
    return Array.from({ length: PIECES }, () => {
      const piece = new THREE.Mesh(shape, this.#whole);
      piece.castShadow = piece.receiveShadow = true;
      this.#group.add(piece);
      return piece;
    });
  }

  /** @returns {[THREE.InstancedMesh, THREE.Mesh[]]} */
  #makeChains() {
    const iron = new THREE.MeshStandardMaterial({ color: '#6b6f86', roughness: 0.45, metalness: 0.6 });
    const links = new THREE.InstancedMesh(
      new THREE.TorusGeometry(0.42, 0.13, 7, 14).scale(1, 1.45, 1),
      iron,
      LINKS * 4,
    );
    links.frustumCulled = false;
    links.castShadow = true;
    const anchors = Array.from({ length: 4 }, () => {
      const look = { color: '#5a5f78', roughness: 0.5, metalness: 0.5, emissive: '#ff4a12', emissiveIntensity: 0 };
      const anchor = new THREE.Mesh(
        new THREE.CylinderGeometry(0.75, 0.95, 1.5, 8),
        new THREE.MeshStandardMaterial(look),
      );
      anchor.castShadow = true;
      this.#group.add(anchor);
      return anchor;
    });
    this.#group.add(links);
    return [links, anchors];
  }

  /** @param {number} time the run's clock @param {{x: number, z: number}} lean */
  draw(time, lean) {
    const picture = this.#assets.texture('floor.flagstone') || this.#assets.texture('floor.tile');
    if (picture && this.#top.material.map !== picture) Object.assign(this.#top.material, { map: picture, needsUpdate: true }); // prettier-ignore
    this.#group.matrix.set(1, 0, 0, 0, lean.x, 1, lean.z, 0, 0, 0, 1, 0, 0, 0, 0, 1);
    this.#group.matrixWorldNeedsUpdate = true;
    rimPieces().forEach((piece, i) => this.#drawPiece(this.#rim[i], piece, i, time));
    this.#drawChains(time);
  }

  /** @param {THREE.Mesh} mesh @param {Readonly<import('../../types/duel').Piece>} piece @param {number} i @param {number} time */
  #drawPiece(mesh, { strength, fell }, i, time) {
    const isGone = strength <= 0;
    const since = isGone ? time - fell : 0;
    mesh.visible = since < FALLS;
    mesh.material = strength > 1 ? this.#whole : this.#cracked;
    const middle = ((i + 0.5) / PIECES) * TURN;
    const out = since * 2.5 + (strength === 1 ? 0.07 : 0);
    mesh.position.set(Math.cos(middle) * out, -13 * since * since, Math.sin(middle) * out);
    mesh.rotation.y = (-i / PIECES) * TURN;
  }

  /** @param {number} time */
  #drawChains(time) {
    const states = chains.views();
    let n = 0;
    for (let c = 0; c < 4; c++) {
      const state = states[c];
      const angle = (c / 4) * TURN;
      const since = state && state.strength <= 0 ? time - state.fell : 0;
      const [ux, uz] = [Math.cos(angle), Math.sin(angle)];
      const drop = -11 * since * since;
      this.#anchors[c].visible = since < FALLS;
      this.#anchors[c].position.set(ux * (RADIUS + 0.75), 0.7 + drop, uz * (RADIUS + 0.75));
      /** @type {THREE.MeshStandardMaterial} */ (this.#anchors[c].material).emissiveIntensity = state ? (2 - state.strength) * 0.9 : 0; // prettier-ignore
      for (let k = 0; k < LINKS; k++) this.#link(n++, { ux, uz, angle, k, drop: since < FALLS ? drop : -99, since });
    }
    this.#links.instanceMatrix.needsUpdate = true;
  }

  /** @param {number} n @param {{ux: number, uz: number, angle: number, k: number, drop: number, since: number}} where */
  #link(n, { ux, uz, angle, k, drop, since }) {
    const u = (k + 0.5) / LINKS;
    const out = RADIUS + 0.8 + chainEnd.out * u + since * 3 * (1 - u);
    this.#at.position.set(ux * out, 1.4 + chainEnd.up * u + drop, uz * out);
    this.#at.rotation.set(0, -angle, -Math.atan2(chainEnd.out, chainEnd.up), 'YXZ');
    this.#at.rotateY((k % 2) * (Math.PI / 2));
    this.#at.updateMatrix();
    this.#links.setMatrixAt(n, this.#at.matrix);
  }
}
