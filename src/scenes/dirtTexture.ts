import { crumble } from './shadows';

/** Brightness of the dirt for each mark in a dirt texture: plain dirt, soft shade, and dark. */
export const DIRT_BRIGHTNESS = [1, 0.8, 0.55] as const;
const SHADE = 1;
const DARK = 2;

/** Area of dirt, in pixels, that has one of each on average. */
const AREA_PER_CRACK = 300;
const AREA_PER_STONE = 230;
const AREA_PER_SPECK = 80;

const between = (low: number, high: number) => low + Math.floor(Math.random() * (high - low + 1));

/**
 * Creates marks that make a flat area of dirt look rough: soft patches of shade, cracks, specks and
 * rubble. The result has an index into `DIRT_BRIGHTNESS` for every pixel, row by row.
 */
export function createDirtTexture(width: number, height: number): Uint8Array {
  const marks = new Uint8Array(width * height);
  const set = (x: number, y: number, mark: number) => {
    if (x >= 0 && x < width && y >= 0 && y < height) {
      marks[y * width + x] = Math.max(marks[y * width + x], mark);
    }
  };
  const scatter = (areaPerItem: number, draw: (x: number, y: number) => void) => {
    for (let count = Math.round((width * height) / areaPerItem); count > 0; count--) {
      draw(between(0, width - 1), between(0, height - 1));
    }
  };

  // Patches of shade that fall apart into crumbs at the edge.
  const [first, second, third] = [1, 2, 3].map(() => Math.random() * 2 * Math.PI);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const depth =
        Math.sin(x / 6.5 + first + 1.5 * Math.sin(y / 7)) +
        Math.sin(y / 4 + second + 1.3 * Math.sin(x / 11 + third));
      if (depth > 1.05 + 0.8 * crumble(x, y)) {
        set(x, y, SHADE);
      }
    }
  }

  // Cracks run down the slope, wander to the side, and sometimes split.
  const drawCrack = (startX: number, startY: number, length: number, canSplit: boolean) => {
    let x = startX;
    const lean = Math.random() < 0.5 ? -1 : 1;
    for (let step = 0; step < length; step++) {
      set(x, startY + step, DARK);
      if (Math.random() < 0.45) {
        x += Math.random() < 0.8 ? lean : -lean;
        set(x, startY + step, DARK);
      }
      if (canSplit && step > 2 && Math.random() < 0.12) {
        drawCrack(x - lean, startY + step + 1, between(2, 4), false);
      }
    }
  };
  scatter(AREA_PER_CRACK, (x, y) => drawCrack(x, y, between(4, 9), true));

  // Stones are only visible by the shadow below them and on the side away from the light.
  scatter(AREA_PER_STONE, (x, y) => {
    const size = between(2, 4);
    for (let column = 0; column < size; column++) {
      set(x + column, y, DARK);
    }
    set(x + size, y - 1, DARK);
    if (size > 2) {
      set(x + size, y - 2, SHADE);
    }
  });
  scatter(AREA_PER_SPECK, (x, y) => set(x, y, Math.random() < 0.5 ? DARK : SHADE));
  return marks;
}
