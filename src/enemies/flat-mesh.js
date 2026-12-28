// Many flat shapes on the floor in one draw call, drawn over everything so a warning is never hidden.
import * as THREE from 'three';

/** `max`: how many there is room for. */
export function flatMesh(scene, geometry, { color, opacity, max }) {
  const look = { color, transparent: true, opacity, depthTest: false, depthWrite: false, side: THREE.DoubleSide };
  const mesh = new THREE.InstancedMesh(geometry, new THREE.MeshBasicMaterial(look), max);
  mesh.frustumCulled = false;
  mesh.renderOrder = 1;
  mesh.count = 0;
  scene.add(mesh);
  return mesh;
}
