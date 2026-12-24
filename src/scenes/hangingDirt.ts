import type { Contact } from './drawFooting';
import { DIRT_COLOR, SPECK_COLORS, toCss } from './palette';

/** Share of the dirt pixels that are light specks, from 0 (none) to 1 (all). */
const LIGHT_SPECKS = 0.02;
/** Share of the dirt pixels that are dark specks, from 0 (none) to 1 (all). */
const DARK_SPECKS = 0.1;

/** Room around the bottom edge of a piece of scenery for the dirt, in pixels. */
export const HANGING_ROOM = { side: 12, top: 3, bottom: 12 };
/** How far the dirt reaches past the part that stands on the ground, in pixels. */
const SPREAD = 7;
/** Distance from the ends over which the dirt gets thicker, in pixels. */
const TAPER = 10;

/** A fixed random number from 0 to 1 for a place, so that the dirt always looks the same. */
function noise(x: number, y: number, seed: number): number {
  let value = Math.imul(x + 1, 0x27d4eb2d) ^ Math.imul(y + 1, 0x165667b1) ^ Math.imul(seed, 0x9e3779b1);
  value = Math.imul(value ^ (value >>> 15), 0x85ebca6b);
  value = Math.imul(value ^ (value >>> 13), 0xc2b2ae35);
  return ((value ^ (value >>> 16)) >>> 0) / 2 ** 32;
}

/** Random numbers that change smoothly from left to right, with one lump for every `size` pixels. */
function lumps(x: number, size: number, row: number, seed: number): number {
  const index = Math.floor(x / size);
  const share = x / size - index;
  const from = noise(index, row, seed);
  return from + (noise(index + 1, row, seed) - from) * share * share * (3 - 2 * share);
}

/**
 * Draws a lump of crumbling dirt under every part of a piece of scenery that stands on the ground,
 * for a piece over a pit in the side view.
 */
export function drawHangingDirt(
  context: CanvasRenderingContext2D,
  contacts: Contact[],
  seed: number,
): void {
  const { side, top, bottom } = HANGING_ROOM;
  const dot = (x: number, y: number) => {
    const shade = noise(x, y, seed + 1);
    const color =
      shade < LIGHT_SPECKS
        ? SPECK_COLORS.bright
        : shade >= 1 - DARK_SPECKS
          ? SPECK_COLORS.dark
          : DIRT_COLOR;
    context.fillStyle = toCss(color);
    context.fillRect(x, y + top, 1, 1);
  };

  for (let x = 0; x < context.canvas.width; x++) {
    // Distance from the nearest end of the dirt, or 0 outside the dirt.
    const inside = Math.max(
      0,
      ...contacts.map((contact) => {
        const left = side + contact.x - SPREAD;
        const right = side + contact.x + contact.width + SPREAD;
        return Math.min(x + 1 - left, right - x);
      }),
    );
    if (inside === 0) {
      continue;
    }
    const thickness = Math.min(1, inside / TAPER) ** 0.7;
    // A few long lumps, small lumps on top, and single pixels that stick out.
    const depth =
      thickness * (2 + 4 * lumps(x, 9, 0, seed) + 1.5 * lumps(x, 3, 1, seed)) +
      0.75 * noise(x, 2, seed);
    const rise = Math.round(Math.min(inside / 3, top * lumps(x, 5, 3, seed)));
    for (let y = -rise; y < depth; y++) {
      dot(x, y);
    }
    // Loose crumbs get rarer farther down.
    for (let y = Math.ceil(depth) + 1; y < bottom; y++) {
      const nearness = 1 - (y - depth) / (bottom - depth);
      if (noise(x, y, seed + 2) < 0.16 * nearness ** 1.5) {
        dot(x, y);
        // Some crumbs are larger than one pixel.
        if (noise(x, y, seed + 3) < 0.5) {
          dot(x + 1, y);
        }
      }
    }
  }
}
