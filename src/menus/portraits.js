// Pictures of the four classes for the opening page, drawn once with the real marble and hats.
import * as THREE from 'three';
import { CLS } from '../classes/table.js';
import { Rack, frame } from '../wardrobe/gear.js';

const SIZE = 192; // pixels
const LOOK_AT = 0.32; // metres above the marble's middle
const AWAY = 4.3; // metres

/** The marble under its lights. @param {THREE.Texture} skin @param {number} radius metres */
function setUp(skin, radius) {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(26, 1, 0.1, 20);
  const marble = new THREE.Mesh(
    new THREE.SphereGeometry(radius, 36, 24),
    new THREE.MeshStandardMaterial({ map: skin, roughness: 0.25, metalness: 0.1 }),
  );
  const sun = new THREE.DirectionalLight('#fff3d6', 2.6);
  sun.position.set(-2, 4, 4);
  scene.add(marble, sun, new THREE.HemisphereLight('#ffffff', '#a58be0', 2));
  marble.rotation.set(0.25, 0.5, 0.2);
  camera.position.set(0, 1.5, AWAY);
  camera.lookAt(0, LOOK_AT, 0);
  const head = new THREE.Group();
  head.position.y = 0.4;
  head.rotation.set(0.12, 0.45, 0, 'YXZ');
  scene.add(head);
  return { scene, camera, head };
}

/**
 * Hands each picture to `show`. `paint` colours the marble's skin. Throws if the phone has no second drawing surface to give.
 * @param {{closet: object, skin: THREE.Texture, radius: number, paint: (colour: string) => void, show: (cls: string, picture: HTMLImageElement) => void}} what
 */
export function drawPortraits({ closet, skin, radius, paint, show }) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  const { scene, camera, head } = setUp(skin, radius);
  const hat = new Rack(head, closet);
  renderer.setSize(SIZE, SIZE, false);
  for (const k in CLS) {
    paint(CLS[k].col);
    hat.set(k, k, CLS[k].col);
    const [back, middle] = frame(hat.top, AWAY, LOOK_AT);
    camera.position.z = back;
    camera.lookAt(0, middle, 0);
    renderer.render(scene, camera);
    const picture = new Image();
    picture.alt = '';
    picture.src = renderer.domElement.toDataURL();
    show(k, picture);
  }
  renderer.dispose();
  renderer.forceContextLoss();
}
