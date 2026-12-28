// Colours of enemies, and the ones that say something happened to one, whatever kind it is.
import * as THREE from 'three';

export const HIT = new THREE.Color('#ffffff');
export const ICE = new THREE.Color('#9fd0ff');

/** By kind, or by what makes an elite one special. */
export const TINT = {
  knight: new THREE.Color('#2f6fd0'),
  ram: new THREE.Color('#ff7a1a'),
  spider: new THREE.Color('#26345c'),
  mole: new THREE.Color('#f5b81f'),
  snake: new THREE.Color('#e9e6f2'),
  caller: new THREE.Color('#d81b7a'),
  spit: new THREE.Color('#0f9d8f'),
  turret: new THREE.Color('#4a4f9c'),
  quick: new THREE.Color('#19b5d8'),
  bomb: new THREE.Color('#ff9d00'),
  split: new THREE.Color('#ff8ad0'),
};

/** The ones without a tint of their own: grunts take turns. */
export const GRUNTS = ['#f0364f', '#ff6a4d', '#ff4f8b'].map(c => new THREE.Color(c));
export const BIG = new THREE.Color('#5a3aa8');
