import { random } from '../levels/random';
import { BoardMark } from './createBoards';
import { DIRT_BRIGHTNESS } from './dirtTexture';
import {
  BRIGHT_COLOR,
  BRIGHT_GRASS_COLOR,
  DIRT_COLOR,
  FRINGE_COLOR,
  GROUND_COLOR,
  type Color,
} from './palette';
import type { MoundOutline } from './moundOutline';
import { SHADOW_ALPHA, crumble } from './shadows';

/** Room around the mound in the picture for the bumps and the outline, in pixels. */
const MARGIN = 4  ;
/** Room on both sides of the mound for the heaps of dirt, in pixels. */
const SIDE_ROOM = 50;
/** Room below the wall for the loose dirt and grass at its foot, in pixels. */
const FOOT_ROOM = 20;
/** How far the shadow of the wall, the dirt and the heaps reaches over the ground, in pixels. */
const FOOT_SHADOW = 7;
/** How much lighter the shadow gets for each side that touches the bare ground, from 0 to 1. */
const SHADOW_EDGE_FADE = 0.18;
/** Strength of the cracks, rubble and specks on the wall: 1 is as strong as around the scenery. */
const WALL_ROUGHNESS = 0.55;
/** Height of the part at the bottom of the wall that breaks up into the ground, in pixels. */
const WALL_TAPER = 9;
/** Brightness of the loose dirt around the foot of the wall, compared to the wall. */
const LOOSE_DIRT_BRIGHTNESS = 0.87;
/** Brightness of the lines between boards and of the damage to boards, compared to the boards. */
const SEAM_BRIGHTNESS = 0.72;
const DAMAGE_BRIGHTNESS = 0.58;
/** Width of a patch of grass on a platform, in pixels. */
export const GRASS_PATCH_WIDTH = 16;
/** Room above the mound for the grass, in pixels. */
const GRASS_ROOM = 16;
/** Heights look shorter from above: their size there, compared to the side view. */
export const HEIGHT_FROM_ABOVE = 0.6;

enum Part {
  Empty,
  Top,
  Wall,
  /** Bright mark on the wall. */
  Speck,
  Grass,
  Tuft,
  /** The ground between the crumbs at the bottom of the wall. */
  Gap,
  LooseDirt,
  /** Grass at the foot of the wall, which gets no outline. */
  FootGrass,
  /** Shadow on the ground around the foot of the wall. */
  Shadow,
  /** Line between two boards on the top of a platform, and damage to a board. */
  Seam,
  Damage,
  /** Opening between two boards in the front edge, which gets no outline. */
  Notch,
  /** Flat ground that shows through the crumbs at the foot of the wall, without any shadow. */
  Ground,
}

export interface MoundShape {
  /** Size of the mound in pixels: `length` is half the depth of the oval seen from above. */
  width: number;
  length: number;
  wall: number;
  /** The uneven edge of the top, seen from above. */
  outline: MoundOutline;
  /** How far the dirt sticks out, for each pixel along an edge. The pattern repeats. */
  bumps: number[];
  /** Whether the grass has a pixel at `x` along the mound and `y` pixels above its foot. */
  hasGrass: (x: number, y: number) => boolean;
  /** For each 16-pixel clump along the front edge of the top, whether the grass is missing. */
  frontGaps: boolean[];
  /**
   * Bright marks on the wall, one pixel wide. `position` is how far down the wall the mark starts,
   * from 0 at the top to 1 at the ground.
   */
  wallSpecks: { x: number; position: number; height: number }[];
  /** Clumps of dirt around the foot of the wall. `offset` is the distance in front of the wall. */
  footDirt: { x: number; offset: number; radius: number }[];
  /** Left edge of the grass clumps around the foot of the wall. */
  footGrass: { x: number; offset: number }[];
  /**
   * Heaps of dirt that lean against the wall, as seen from above. `offset` is the distance of the
   * middle of the heap in front of the wall. `peak` is where the highest point is, from -1 for the
   * left end to 1 for the right end.
   */
  heaps: { x: number; offset: number; radius: number; height: number; peak: number }[];
  /** Marks on the dirt for every pixel of the picture, from `createDirtTexture`. */
  dirtTexture: Uint8Array;
  /** How dark the foot of the wall is in every column of the picture, from 0 to 1. */
  footShade: number[];
}

/**
 * Height of a heap of dirt from 0 to 1. `across` goes from -1 at the left end to 1 at the right end,
 * and `peak` is where the highest point is. The slope is steep halfway up, and runs out flat at the
 * top and at the ground.
 */
export function heapSlope(across: number, peak: number): number {
  const fromPeak = across - peak;
  const slopeWidth = fromPeak < 0 ? 1 + peak : 1 - peak;
  return (1 + Math.cos((fromPeak / slopeWidth) * Math.PI)) / 2;
}

/**
 * Spreads the dark spots along the foot of a wall unevenly. The left and right ends are in shadow.
 * Along the front the spots come in patches, with only a few around the middle.
 */
export function createFootShade(moundWidth: number): number[] {
  const [first, second] = [1, 2].map(() => random() * 2 * Math.PI);
  return Array.from({ length: moundWidth + 2 * SIDE_ROOM }, (_, column) => {
    const across = Math.min(1, Math.abs((column - SIDE_ROOM) / (moundWidth / 2) - 1));
    const patch = (2 + Math.sin(column / 7 + first) + Math.sin(column / 17 + second)) / 4;
    const spots = (0.15 + 0.6 * across ** 1.5) * Math.min(1, 1.8 * patch ** 1.5);
    // The left and right ends stand in a fuller shadow, which fades out towards the front.
    const side = Math.min(1, Math.max(0, (across - 0.6) / 0.3));
    return Math.max(spots, side * (0.7 + 0.3 * patch));
  });
}

/** Size of the picture that `drawMound` needs, and the row of the middle of the mound's base. */
export function measureMound({ width, length, wall }: Pick<MoundShape, 'width' | 'length' | 'wall'>) {
  const baseY = GRASS_ROOM + wall + length + 1;
  return { width: width + 2 * SIDE_ROOM, height: baseY + length + MARGIN + FOOT_ROOM, baseY };
}

/**
 * Draws a raised area for a camera tilt from 0 to 1. At 0 the area is the black block with grass
 * from the side view. At 1 the area is a mound with an uneven edge and a dirt wall, seen from above.
 */
export function drawMound(context: CanvasRenderingContext2D, shape: MoundShape, tilt: number): void {
  const { width: moundWidth, bumps, hasGrass, frontGaps } = shape;
  const { width, height, baseY } = measureMound(shape);
  const wall = Math.round(shape.wall * (1 - (1 - HEIGHT_FROM_ABOVE) * tilt));
  const length = shape.length * tilt;
  const topY = baseY - wall;
  const parts = new Uint8Array(width * height);

  const set = (x: number, y: number, part: Part) => {
    parts[y * width + x + SIDE_ROOM] = part;
  };

  /** How far the front edge of the top is below the middle, or above the middle if negative. */
  const frontAt = (x: number) => Math.round(shape.outline.frontAt(x) * tilt);

  for (let x = 0; x < moundWidth; x++) {
    const reach = frontAt(x);
    const back = topY + Math.round(shape.outline.backAt(x) * tilt);
    const front = topY + reach;

    for (let y = 0; y < GRASS_ROOM; y++) {
      if (hasGrass(x, y)) {
        set(x, back - 1 - y, Part.Grass);
      }
    }
    for (let y = back; y < front; y++) {
      set(x, y, Part.Top);
    }
    const foot = baseY + reach + bumps[x % bumps.length];
    for (let y = front; y < foot; y++) {
      // The wall gets more and more gaps towards the ground.
      const gapChance = 0.85 * tilt * (1 - (foot - y) / Math.min(WALL_TAPER, wall));
      set(x, y, crumble(x, foot - y) < gapChance ? Part.Gap : Part.Wall);
    }

    // Grass along the front edge, and a few tufts spread over the top.
    const tuftColumn = Math.floor(x / 16);
    for (const [row, position] of [1, 0.45, -0.1, -0.6].entries()) {
      const isTuft = row === 0 ? !frontGaps[tuftColumn] : (tuftColumn + row * 2) % 3 === 0;
      const across = (x + 0.5) / (moundWidth / 2) - 1;
      if (!isTuft || (row > 0 && shape.outline.distance(across, position) > 0.85)) {
        continue;
      }
      const tuftFoot = row === 0 ? front : topY + Math.round(length * position);
      for (let y = 0; y < GRASS_ROOM; y++) {
        if (tuftFoot - 1 - y >= back && hasGrass(x + row * 5, y)) {
          set(x, tuftFoot - 1 - y, Part.Tuft);
        }
      }
    }
  }

  for (const { x, position, height: markHeight } of shape.wallSpecks) {
    const markY = topY + frontAt(x) + Math.round(wall * position);
    for (let y = markY; y < markY + markHeight; y++) {
      if (parts[y * width + x + SIDE_ROOM] === Part.Wall) {
        set(x, y, Part.Speck);
      }
    }
  }

  // Loose dirt and grass around the foot of the wall, where the wall runs out into the ground.
  const setLoose = (x: number, y: number, part: Part) => {
    const isInside = x >= -SIDE_ROOM && x < moundWidth + SIDE_ROOM && y >= topY && y < height;
    const current = isInside ? parts[y * width + x + SIDE_ROOM] : Part.Wall;
    if (current === Part.Empty || current === Part.Gap || current === Part.LooseDirt) {
      set(x, y, part);
    }
  };
  for (const { x: middle, offset, radius } of shape.footDirt) {
    const middleY = baseY + frontAt(middle) + Math.round(offset * tilt);
    for (let x = -Math.ceil(radius); x <= radius; x++) {
      for (let y = -Math.ceil(radius / 2); y <= radius / 2; y++) {
        if (Math.hypot(x, y * 2) <= radius) {
          setLoose(middle + x, middleY + y, Part.LooseDirt);
        }
      }
    }
  }
  for (const { x: left, offset } of shape.footGrass) {
    const tuftFoot = baseY + frontAt(left + 8) + Math.round(offset * tilt);
    for (let x = 0; x < 16; x++) {
      for (let y = 0; y < GRASS_ROOM; y++) {
        if (hasGrass(left + x, y)) {
          setLoose(left + x, tuftFoot - 1 - y, Part.FootGrass);
        }
      }
    }
  }

  // Bumps on the left and right ends of the wall.
  for (let row = 0; row < wall; row++) {
    const bump = Math.min(bumps[row % bumps.length], MARGIN - 1);
    for (let x = 1; x <= bump; x++) {
      set(-x, topY + frontAt(0) + row, Part.Wall);
      set(moundWidth - 1 + x, topY + frontAt(moundWidth - 1) + row, Part.Wall);
    }
  }

  // Heaps of dirt against the wall, from back to front. The heaps are the same in both views.
  const heaps = shape.heaps
    .map((heap) => ({ ...heap, foot: baseY + frontAt(heap.x) + heap.offset * tilt }))
    .sort((a, b) => a.foot - b.foot);
  for (const heap of heaps) {
    const { radius } = heap;
    for (let dx = -radius; dx <= radius; dx++) {
      const x = heap.x + dx;
      if (x < -SIDE_ROOM || x >= moundWidth + SIDE_ROOM) {
        continue;
      }
      const across = dx / (radius + 1);
      const slope = heapSlope(across, heap.peak);
      const unevenness = Math.round(crumble(x, heap.x) * 1.4);
      const top = Math.round(heap.foot - heap.height * slope) + unevenness;
      const foot = Math.round(heap.foot + radius * 0.3 * Math.sqrt(1 - across * across));
      for (let y = top; y < Math.min(foot, height); y++) {
        const isGap = crumble(x, foot - y) < 0.8 * tilt * (1 - (foot - y) / 5);
        if (!isGap) {
          set(x, y, Part.Wall);
        } else if (parts[y * width + x + SIDE_ROOM] !== Part.Empty) {
          set(x, y, Part.Gap);
        }
      }
    }
  }

  // Shadow below everything that touches the ground, with more and more gaps farther away.
  for (let column = 0; column < width; column++) {
    let distance = Infinity;
    for (let y = topY; y < height; y++) {
      const index = y * width + column;
      if (parts[index] === Part.Empty) {
        distance++;
        const share = shape.footShade[column] * (1 - distance / FOOT_SHADOW);
        if (share > 0 && crumble(column, y) < share) {
          parts[index] = Part.Shadow;
        }
      } else {
        distance = 0;
        if (parts[index] === Part.Gap && crumble(column, y) > shape.footShade[column]) {
          parts[index] = Part.Ground;
        }
      }
    }
  }

  smoothFoot(parts, width, height, topY);
  paintParts(context, parts, width, height, tilt, FRINGE_COLOR, shape.dirtTexture);
}

/** Removes single specks around the foot of the wall, and closes small holes in the shadow. */
function smoothFoot(parts: Uint8Array, width: number, height: number, top: number): void {
  const before = parts.slice();
  const isDark = (part: Part) => part === Part.Shadow || part === Part.Gap;
  const isFlat = (part: Part) => part === Part.Empty || part === Part.Ground;
  for (let y = Math.max(top, 1); y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const index = y * width + x;
      const part: Part = before[index];
      if (!isDark(part) && !isFlat(part) && part !== Part.LooseDirt) {
        continue;
      }
      let dark = 0;
      let flat = 0;
      for (const row of [-width, 0, width]) {
        for (let column = -1; column <= 1; column++) {
          const neighbor: Part = before[index + row + column];
          dark += Number(isDark(neighbor));
          flat += Number(isFlat(neighbor));
        }
      }
      // The counts include the pixel itself.
      if (part === Part.LooseDirt) {
        parts[index] = flat >= 7 ? Part.Empty : part;
      } else if (isDark(part) && dark <= 3) {
        parts[index] = part === Part.Gap ? Part.Ground : Part.Empty;
      } else if (isFlat(part) && dark >= 5) {
        parts[index] = part === Part.Ground ? Part.Gap : Part.Shadow;
      }
    }
  }
}

export interface PlatformShape {
  /** Size of the top in pixels: `length` is half the depth of the oval seen from above. */
  width: number;
  length: number;
  /** Height of the artwork from the side view, which hangs from the front edge of the top. */
  drop: number;
  /** Whether the artwork has a pixel at `x` along the platform and `y` pixels below its top. */
  hasDirt: (x: number, y: number) => boolean;
  /** Marks on a top that is made of boards: `2 * length` rows of `width` pixels. */
  boards?: Uint8Array;
  /**
   * Patches of grass on the top. `x` is the left edge, and `position` is where the foot is, from -1
   * at the back edge to 1 at the front edge.
   */
  grass?: { x: number; position: number }[];
  /** Whether the grass has a pixel at `x` along a row of patches and `y` pixels above its foot. */
  hasGrass: (x: number, y: number) => boolean;
}

/** Size of the picture that `drawPlatform` needs, and the row of the middle of the top. */
export function measurePlatform({ width, length, drop }: PlatformShape) {
  const topY = length + 1;
  return { width: width + 2 * MARGIN, height: topY + length + drop + 1, topY };
}

/**
 * Draws a floating platform for a camera tilt from 0 to 1. At 0 the platform is the black artwork
 * from the side view. At 1 the platform has an oval top, with the artwork below the front edge.
 */
export function drawPlatform(
  context: CanvasRenderingContext2D,
  shape: PlatformShape,
  tilt: number,
): void {
  const { width, height, topY } = measurePlatform(shape);
  const parts = new Uint8Array(width * height);
  const shorten = 1 - (1 - HEIGHT_FROM_ABOVE) * tilt;
  const length = shape.length * tilt;

  for (let x = 0; x < shape.width; x++) {
    const across = (x + 0.5) / (shape.width / 2) - 1;
    const reach = Math.round(length * Math.sqrt(1 - across * across));
    const set = (y: number, part: Part) => {
      parts[y * width + x + MARGIN] = part;
    };
    for (let y = topY - reach; y < topY + reach; y++) {
      // The marks are squeezed together while the top is still partly closed.
      const row = Math.floor((y - topY) / tilt + shape.length);
      const mark = shape.boards?.[row * shape.width + x];
      set(y, mark === BoardMark.Seam ? Part.Seam : mark === BoardMark.Damage ? Part.Damage : Part.Top);
    }
    for (let y = 0; y < Math.round(shape.drop * shorten); y++) {
      if (shape.hasDirt(x, Math.floor(y / shorten))) {
        set(topY + reach + y, Part.Wall);
      } else if (y === 0) {
        set(topY + reach, Part.Notch);
      }
    }
    for (const [index, patch] of (shape.grass ?? []).entries()) {
      const foot = topY + Math.round(length * patch.position);
      if (x < patch.x || x >= patch.x + GRASS_PATCH_WIDTH || foot > topY + reach) {
        continue;
      }
      for (let y = 0; y < GRASS_ROOM && foot - 1 - y >= topY - reach; y++) {
        if (shape.hasGrass(index * GRASS_PATCH_WIDTH + x - patch.x, y)) {
          set(foot - 1 - y, Part.Tuft);
        }
      }
    }
  }
  paintParts(context, parts, width, height, tilt, BRIGHT_COLOR);
}

/** Paints the dirt and the grass brighter, and the outline stronger, the more the camera tilts. */
function paintParts(
  context: CanvasRenderingContext2D,
  parts: Uint8Array,
  width: number,
  height: number,
  tilt: number,
  outline: Color,
  dirtTexture?: Uint8Array,
): void {
  const image = context.createImageData(width, height);
  const paint = (index: number, color: Color, brightness: number, alpha: number) => {
    const start = index * 4;
    image.data[start] = color[0] * brightness;
    image.data[start + 1] = color[1] * brightness;
    image.data[start + 2] = color[2] * brightness;
    image.data[start + 3] = alpha * 255;
  };
  const isTop = (part: Part | undefined) =>
    part === Part.Top ||
    part === Part.Grass ||
    part === Part.Tuft ||
    part === Part.Seam ||
    part === Part.Damage;
  for (let index = 0; index < parts.length; index++) {
    const part: Part = parts[index];
    const roughness = dirtTexture ? 1 - (1 - DIRT_BRIGHTNESS[dirtTexture[index]]) * WALL_ROUGHNESS : 1;
    if (part === Part.Wall) {
      paint(index, DIRT_COLOR, tilt * roughness, 1);
    } else if (part === Part.Speck) {
      paint(index, BRIGHT_GRASS_COLOR, tilt, 1);
    } else if (part === Part.FootGrass || part === Part.Tuft) {
      paint(index, DIRT_COLOR, tilt, 1);
    } else if (part === Part.LooseDirt) {
      paint(index, DIRT_COLOR, tilt * LOOSE_DIRT_BRIGHTNESS * roughness, 1);
    } else if (part === Part.Seam) {
      paint(index, GROUND_COLOR, tilt * SEAM_BRIGHTNESS, 1);
    } else if (part === Part.Notch) {
      // The notch is open in the side view, and closes while the camera tilts.
      paint(index, GROUND_COLOR, SEAM_BRIGHTNESS, tilt);
    } else if (part === Part.Damage) {
      paint(index, GROUND_COLOR, tilt * DAMAGE_BRIGHTNESS, 1);
    } else if (part === Part.Shadow) {
      // The shadow gets lighter where the shadow meets the bare ground.
      const bareSides = [index - 1, index + 1, index - width, index + width].filter(
        (neighbor) => parts[neighbor] === Part.Empty,
      ).length;
      paint(index, GROUND_COLOR, 0, tilt * SHADOW_ALPHA * (1 - SHADOW_EDGE_FADE * bareSides));
    } else if (part !== Part.Empty) {
      // Specks of shadow between the crumbs of the wall, and at the foot of the grass on the top.
      const isUnderTuft =
        part === Part.Top &&
        (parts[index - width] === Part.Tuft || parts[index - 2 * width] === Part.Tuft);
      const isSpeck =
        part === Part.Gap || (isUnderTuft && crumble(index % width, index / width) < 0.6);
      paint(index, GROUND_COLOR, isSpeck ? tilt * (1 - SHADOW_ALPHA) : tilt, 1);
    } else {
      const x = index % width;
      // Only the top has an outline. The brown wall stands out from the ground without one.
      const touchesTop =
        (x > 0 && isTop(parts[index - 1])) ||
        (x < width - 1 && isTop(parts[index + 1])) ||
        isTop(parts[index - width]) ||
        isTop(parts[index + width]);
      if (touchesTop) {
        paint(index, outline, 1, tilt);
      }
    }
  }
  context.putImageData(image, 0, 0);
}
