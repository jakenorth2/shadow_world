import { random, randomFloat, randomSign } from '../levels/random';
import { DIRT_BRIGHTNESS, createDirtTexture } from './dirtTexture';
import { heapSlope } from './drawMound';
import { SCENERY_COLORS, toCss } from './palette';
import { crumble } from './shadows';

/** Room around a piece of scenery for the dirt at its foot, in pixels. */
export const FOOTING_ROOM = { side: 26, top: 24, bottom: 20 };
/** Size of all the dirt. At 1 the heaps are about as big as the ones next to the raised ground. */
const FOOTING_SIZE = 0.45;
/** Width of an object, in pixels, that gets heaps of the average size. */
const AVERAGE_WIDTH = 30;
/** Average distance between the low heaps in front of a wide object, in pixels. */
const HEAP_SPACING = 34;

/** A stretch of the bottom of the artwork that touches the ground, in pixels. */
export interface Contact {
  x: number;
  width: number;
}


/**
 * Draws dirt that has piled up against the foot of a piece of scenery, for the top-down view.
 * The dirt covers the flat bottom of the artwork. The ground line is `FOOTING_ROOM.top` pixels
 * below the top of the canvas. Every drawing is different.
 */
export function drawFooting(
  context: CanvasRenderingContext2D,
  contacts: Contact[],
  hasGrass: (x: number, y: number) => boolean,
): void {
  // The main brown of the artwork, so that the object and the dirt run into each other.
  context.fillStyle = toCss(SCENERY_COLORS[0].topDown);
  // `y` is measured down from the ground line.
  const set = (x: number, y: number) =>
    context.fillRect(x + FOOTING_ROOM.side, y + FOOTING_ROOM.top, 1, 1);
  /** Fills a column of dirt that falls apart into crumbs at the bottom. */
  const fill = (x: number, top: number, foot: number) => {
    for (let y = top; y < foot; y++) {
      if (crumble(x, foot - y) >= 0.8 * (1 - (foot - y) / 5)) {
        set(x, y);
      }
    }
  };

  for (const { x: left, width } of contacts) {
    const right = left + width;
    const size = FOOTING_SIZE * Math.min(1.15, Math.max(0.5, width / AVERAGE_WIDTH));

    // An uneven bank along the whole object, which runs out on both sides.
    const spread = { left: randomFloat(6, 13) * size, right: randomFloat(6, 13) * size };
    const waves = Array.from({ length: 5 }, () => randomFloat(0, 2 * Math.PI));
    for (let x = Math.floor(left - spread.left); x < right + spread.right; x++) {
      const outside = Math.max((left - x) / spread.left, (x - right + 1) / spread.right, 0);
      const share = (1 + Math.cos(Math.min(1, outside) * Math.PI)) / 2;
      const rise = 1 + (Math.sin(x / 7 + waves[0]) + Math.sin(x / 2.9 + waves[1])) / 2;
      const reach = 1 + (Math.sin(x / 9 + waves[2]) + Math.sin(x / 3.7 + waves[3])) / 2;
      // Long swells, so that the dirt in front of a wide object is not an even strip.
      const swell = 1 + Math.sin(x / 15 + waves[4] + 1.5 * Math.sin(x / 41 + waves[0]));
      fill(
        x,
        -Math.round((0.6 + 1.1 * rise * swell) * share + 1.4 * crumble(x, left)),
        Math.round((1.6 + 0.8 * reach + 3.6 * size * swell) * share),
      );
    }

    // A heap against each end, one clearly bigger than the other, and low heaps in between.
    const ends = [randomFloat(1.05, 1.35), randomFloat(0.5, 0.75)];
    if (random() < 0.5) {
      ends.reverse();
    }
    const heaps = ends.map((end, index) => ({
      x: index === 0 ? left + randomFloat(-3, 3) * size : right - randomFloat(-3, 3) * size,
      radius: 13 * size * end,
      height: 10 * size * end,
    }));
    for (let x = left + HEAP_SPACING * randomFloat(0.6, 1); x < right - HEAP_SPACING / 2; ) {
      heaps.push({ x, radius: randomFloat(9, 17) * size, height: randomFloat(4, 7) * size });
      x += HEAP_SPACING * randomFloat(0.7, 1.4);
    }
    for (const heap of heaps) {
      const middle = Math.round(heap.x);
      const radius = Math.round(heap.radius);
      const ground = randomFloat(2, 5) * size;
      const peak = randomSign() * randomFloat(0.25, 0.6);
      for (let dx = -radius; dx <= radius; dx++) {
        const across = dx / (radius + 1);
        const unevenness = Math.round(crumble(middle + dx, middle) * 1.4);
        fill(
          middle + dx,
          Math.round(ground - heap.height * heapSlope(across, peak)) + unevenness,
          Math.round(ground + radius * 0.3 * Math.sqrt(1 - across * across)),
        );
      }
    }

    // Loose clumps, smaller the farther away they lie, and a little grass.
    for (let count = Math.round(3 + width / 6); count > 0; count--) {
      const distance = random() ** 1.5;
      const radius = randomFloat(1, 2.2 - 1.2 * distance);
      const middleX = Math.round(randomFloat(left - 15 * size, right + 15 * size));
      const middleY = Math.round((4 + 9 * distance) * size + 2);
      for (let x = -Math.ceil(radius); x <= radius; x++) {
        for (let y = -Math.ceil(radius / 2); y <= radius / 2; y++) {
          if (Math.hypot(x, y * 2) <= radius) {
            set(middleX + x, middleY + y);
          }
        }
      }
    }
    for (let count = Math.round(width / 24 + random() * 0.8); count > 0; count--) {
      const tuftX = Math.round(randomFloat(left - 14, right - 2));
      const foot = Math.round(randomFloat(5, 10) * size);
      const column = Math.floor(random() * 8) * 16;
      for (let x = 0; x < 16; x++) {
        for (let y = 0; y < 16; y++) {
          if (hasGrass(column + x, y)) {
            set(tuftX + x, foot - 1 - y);
          }
        }
      }
    }
  }
  // Cracks, specks and rubble in the dirt.
  const { width, height } = context.canvas;
  const image = context.getImageData(0, 0, width, height);
  createDirtTexture(width, height).forEach((mark, index) => {
    for (let channel = 0; channel < 3; channel++) {
      image.data[index * 4 + channel] *= DIRT_BRIGHTNESS[mark];
    }
  });
  context.putImageData(image, 0, 0);
}
