// The lava far below the duel's platform, and the embers that rise from it.
import { Embers, lavaLake } from '../scenery/lava.js';
import { LAVA_DEPTH } from './platform.js';

export class LavaArt {
  #time = { value: 0 };
  #embers = new Embers({ count: 70, wide: 50, rises: 15 });

  /** @param {import('three').Object3D} group */
  constructor(group) {
    const lake = lavaLake(150, [30, 72], this.#time); // metres
    lake.position.y = -LAVA_DEPTH;
    group.add(lake, this.#embers.mesh);
  }

  /** @param {number} time seconds; the same every frame for people who want less motion */
  draw(time) {
    this.#time.value = time;
    this.#embers.draw(time, -LAVA_DEPTH);
  }
}
