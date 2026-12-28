// The stone everything stands on: one material for floor and walls, with the torchlight stored in it.
import * as THREE from 'three';

/** A light on the wall. `r`: how far it reaches, metres. `fire`: where its glow is drawn. `big`: a brazier. @typedef {{x: number, y: number, z: number, r: number, fire: THREE.Vector3, big?: boolean}} Lamp */

/** How much light a spot of stone gets from a lamp: less with distance, and less when it faces away. @param {{x: number, y: number, z: number}} spot @param {{x: number, y: number, z: number}} normal @param {{x: number, y: number, z: number, r: number}} lamp */
export function lightOn(spot, normal, lamp) {
  const dx = lamp.x - spot.x;
  const dz = lamp.z - spot.z;
  if (dx > lamp.r || dx < -lamp.r || dz > lamp.r || dz < -lamp.r) return 0;
  const dy = lamp.y - spot.y;
  const near = 1 - (dx * dx + dy * dy + dz * dz) / (lamp.r * lamp.r);
  if (near <= 0) return 0;
  const facing = Math.abs(normal.x * dx + normal.y * dy + normal.z * dz) / (Math.hypot(dx, dy, dz) || 1);
  return near * near * (0.45 + 0.55 * facing);
}

export class Stone {
  #flicker = { value: new THREE.Vector2(1, 1) };
  material = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });

  constructor() {
    this.material.onBeforeCompile = shader => {
      shader.uniforms.flick = this.#flicker;
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nattribute vec2 glow;varying vec2 vGlow;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlow=glow;');
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec2 vGlow;uniform vec2 flick;')
        .replace(
          '#include <opaque_fragment>',
          'outgoingLight+=diffuseColor.rgb*vec3(1.5,.86,.42)*min(dot(vGlow,flick),1.25);\n#include <opaque_fragment>',
        );
    };
  }

  /** The picture of this floor's stone. */
  wear(map) {
    if (this.material.map === map) return;
    this.material.map = map;
    this.material.needsUpdate = true;
  }

  /** Works out the torchlight once per floor, so it costs nothing while you play. @param {THREE.Mesh} mesh @param {Lamp[]} lamps */
  light(mesh, lamps) {
    const { position, normal } = mesh.geometry.attributes;
    const glow = new Float32Array(position.count * 2); // odd and even lamps apart, so neighbours don't flicker together
    const spot = new THREE.Vector3();
    const facing = new THREE.Vector3();
    for (let i = 0; i < position.count; i++) {
      spot.set(position.getX(i), position.getY(i), position.getZ(i));
      facing.set(normal.getX(i), normal.getY(i), normal.getZ(i));
      for (let k = 0; k < lamps.length; k++) glow[i * 2 + (k & 1)] += lightOn(spot, facing, lamps[k]);
    }
    mesh.geometry.setAttribute('glow', new THREE.BufferAttribute(glow, 2));
  }

  /** How bright the even and the odd lamps burn now, about 1. */
  flicker(even, odd) {
    this.#flicker.value.set(even, odd);
  }
}
