// Colours of enemies, and the ones that say something happened to one, whatever kind it is.
import * as THREE from 'three';

export const HIT = new THREE.Color('#ffffff');
export const ICE = new THREE.Color('#9fd0ff');

/** By kind, by the body one of the crowd has, or by the trick an elite one has. */
export const TINT = {
  knight: new THREE.Color('#2f6fd0'),
  minotaur: new THREE.Color('#7a4326'),
  spider: new THREE.Color('#26345c'),
  mole: new THREE.Color('#f5b81f'),
  snake: new THREE.Color('#e9e6f2'),
  caller: new THREE.Color('#d81b7a'),
  gong: new THREE.Color('#d9a93a'),
  hookhand: new THREE.Color('#5b2a5c'),
  wheelback: new THREE.Color('#8a4b2c'),
  goblin: new THREE.Color('#e58a2e'),
  leech: new THREE.Color('#a63579'),
  plugfish: new THREE.Color('#f08a2c'),
  slime: new THREE.Color('#7f8232'),
  skull: new THREE.Color('#e8d3b0'),
  miner: new THREE.Color('#b98a5a'),
  toad: new THREE.Color('#0f9d8f'),
  turret: new THREE.Color('#4a4f9c'),
  quick: new THREE.Color('#19b5d8'),
  bomb: new THREE.Color('#ff9d00'),
  split: new THREE.Color('#ff8ad0'),
};

/** The ones without a tint of their own: grunts take turns. */
export const GRUNTS = ['#f0364f', '#ff6a4d', '#ff4f8b'].map(c => new THREE.Color(c));
export const BIG = new THREE.Color('#5a3aa8');
