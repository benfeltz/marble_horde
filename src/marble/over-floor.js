// From the screen to the floor: the camera looks at it from 45 degrees.

/** @param {number} sx right @param {number} sy up */
export const overFloor = (sx, sy) => ({ x: (sx - sy) * Math.SQRT1_2, z: (-sx - sy) * Math.SQRT1_2 });
