/**
 * Random numbers that repeat: the same seed always gives the same numbers, on every computer. The
 * whole map uses these numbers, so that players with the same seed get the same map.
 */
let generator = createRandom('');

/** Starts the numbers again from a seed, which can be any text. */
export function seedRandom(seed: string): void {
  generator = createRandom(seed);
}

/** A number from 0 up to, but not including, 1. */
export function random(): number {
  return generator();
}

/** Creates separate random numbers from 0 to 1, which leave the numbers of `random` as they are. */
export function createRandom(seed: string): () => number {
  // FNV-1a hash: turns the text into a whole number.
  let state = 0x811c9dc5;
  for (let index = 0; index < seed.length; index++) {
    state = Math.imul(state ^ seed.charCodeAt(index), 0x01000193);
  }
  return () => {
    // Mulberry32.
    state = (state + 0x6d2b79f5) | 0;
    let value = Math.imul(state ^ (state >>> 15), state | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 2 ** 32;
  };
}

/** A whole number from `min` to `max`, including both. */
export function randomInteger(min: number, max: number): number {
  return min + Math.floor(random() * (max - min + 1));
}

export function randomFloat(min: number, max: number): number {
  return min + random() * (max - min);
}

/** Either -1 or 1. */
export function randomSign(): number {
  return random() < 0.5 ? -1 : 1;
}
