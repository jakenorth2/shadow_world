/** Room around the mound in the picture for the bumps and the outline, in pixels. */
const MARGIN = 4;
/** Room above the mound for the grass, in pixels. */
const GRASS_ROOM = 16;
/** Heights look shorter from above: their size there, compared to the side view. */
export const HEIGHT_FROM_ABOVE = 0.6;

type Color = readonly [number, number, number];
/** Color of the outline, and of all grass that grows on the black top-down ground. */
export const OUTLINE_COLOR: Color = [0xb4, 0x5f, 0x30];
/** Color of the dirt on the sides of the mounds, and inside the pits. */
export const WALL_COLOR: Color = [0x3a, 0x1e, 0x14];
const BLACK: Color = [0, 0, 0];

enum Part {
  Empty,
  Top,
  Wall,
  Grass,
  BrightGrass,
}

export interface MoundShape {
  /** Size of the mound in pixels: `length` is half the depth of the oval seen from above. */
  width: number;
  length: number;
  wall: number;
  /** How far the dirt sticks out, for each pixel along an edge. The pattern repeats. */
  bumps: number[];
  /** Whether the grass has a pixel at `x` along the mound and `y` pixels above its foot. */
  hasGrass: (x: number, y: number) => boolean;
  /** For each 16-pixel clump along the front edge of the top, whether the grass is missing. */
  frontGaps: boolean[];
}

/** Size of the picture that `drawMound` needs, and the row of the middle of the mound's base. */
export function measureMound({ width, length, wall }: MoundShape) {
  const baseY = GRASS_ROOM + wall + length + 1;
  return { width: width + 2 * MARGIN, height: baseY + length + MARGIN, baseY };
}

/**
 * Draws a raised area for a camera tilt from 0 to 1. At 0 the area is the black block with grass
 * from the side view. At 1 the area is an oval mound with a dirt wall, seen from above.
 */
export function drawMound(context: CanvasRenderingContext2D, shape: MoundShape, tilt: number): void {
  const { width: moundWidth, bumps, hasGrass, frontGaps } = shape;
  const { width, height, baseY } = measureMound(shape);
  const wall = Math.round(shape.wall * (1 - (1 - HEIGHT_FROM_ABOVE) * tilt));
  const length = shape.length * tilt;
  const topY = baseY - wall;
  const parts = new Uint8Array(width * height);

  const set = (x: number, y: number, part: Part) => {
    parts[y * width + x + MARGIN] = part;
  };

  for (let x = 0; x < moundWidth; x++) {
    const across = (x + 0.5) / (moundWidth / 2) - 1;
    const reach = Math.round(length * Math.sqrt(1 - across * across));
    const back = topY - reach;
    const front = topY + reach;

    for (let y = 0; y < GRASS_ROOM; y++) {
      if (hasGrass(x, y)) {
        set(x, back - 1 - y, Part.Grass);
      }
    }
    for (let y = back; y < front; y++) {
      set(x, y, Part.Top);
    }
    for (let y = front; y < baseY + reach + bumps[x % bumps.length]; y++) {
      set(x, y, Part.Wall);
    }

    // Grass along the front edge, and a few tufts spread over the top.
    const tuftColumn = Math.floor(x / 16);
    for (const [row, position] of [1, 0.45, -0.1, -0.6].entries()) {
      const isTuft = row === 0 ? !frontGaps[tuftColumn] : (tuftColumn + row * 2) % 3 === 0;
      if (!isTuft || (row > 0 && Math.hypot(across, position) > 0.85)) {
        continue;
      }
      const foot = row === 0 ? front : topY + Math.round(length * position);
      for (let y = 0; y < GRASS_ROOM; y++) {
        if (foot - 1 - y >= back && hasGrass(x + row * 5, y)) {
          set(x, foot - 1 - y, Part.BrightGrass);
        }
      }
    }
  }

  // Bumps on the left and right ends of the wall.
  for (let y = topY; y < baseY; y++) {
    const bump = Math.min(bumps[(y - topY) % bumps.length], MARGIN - 1);
    for (let x = 1; x <= bump; x++) {
      set(-x, y, Part.Wall);
      set(moundWidth - 1 + x, y, Part.Wall);
    }
  }

  const image = context.createImageData(width, height);
  const paint = (index: number, color: Color, brightness: number, alpha: number) => {
    image.data.set([...color.map((value) => value * brightness), alpha * 255], index * 4);
  };
  const isTop = (part: Part | undefined) =>
    part === Part.Top || part === Part.Grass || part === Part.BrightGrass;
  for (let index = 0; index < parts.length; index++) {
    const part: Part = parts[index];
    if (part === Part.Wall) {
      paint(index, WALL_COLOR, tilt, 1);
    } else if (part === Part.BrightGrass) {
      paint(index, OUTLINE_COLOR, tilt, 1);
    } else if (part !== Part.Empty) {
      paint(index, BLACK, 1, 1);
    } else {
      const x = index % width;
      // Only the top has an outline. The brown wall stands out from the ground without one.
      const touchesTop =
        (x > 0 && isTop(parts[index - 1])) ||
        (x < width - 1 && isTop(parts[index + 1])) ||
        isTop(parts[index - width]) ||
        isTop(parts[index + width]);
      if (touchesTop) {
        paint(index, OUTLINE_COLOR, 1, tilt);
      }
    }
  }
  context.putImageData(image, 0, 0);
}
