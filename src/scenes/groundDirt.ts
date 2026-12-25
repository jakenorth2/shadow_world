import type { PathPoint } from '../levels/pathScenery';
import { random, randomFloat, randomInteger } from '../levels/random';
import {
  DIRT_PATCH_COLOR,
  DIRT_PATCH_INNER_COLOR,
  DIRT_SPECK_COLORS,
  type Color,
} from './palette';

/** An area on the map, in pixels. */
export interface PathArea {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

/** What the paths have to look out for. */
export interface PathObstacles {
  /** Pits, raised ground, and the places where scenery stands. No path ever touches them. */
  blocked: PathArea[];
  /** Pictures that would hide a path behind them, and would seem to stand on the path. */
  covered: PathArea[];
}

/** How many of each to scatter over the map. */
const SMALL_PATCHES = 85;
const LARGE_PATCHES = 15;
const LONG_PATHS = 2;
const SHORT_PATHS = 9;
/** Radius of the patches from left to right, in pixels. A large patch consists of a few ovals. */
const SMALL_RADIUS = { min: 9, max: 26 };
const LARGE_RADIUS = { min: 32, max: 72 };
/** Half the width of a path, in pixels. */
const PATH_RADIUS = { min: 8, max: 13 };
/** Everything on the ground looks flatter from this angle. */
const FLATNESS = 0.6;
/** Distance between the ends of a short path, in pixels. */
const SHORT_LENGTH = { min: 130, max: 380 };
/** The paths are planned on squares of this size, in pixels. */
const CELL = 8;
/** A path with fewer squares than this would only be a patch. */
const MIN_CELLS = 12;
/** Room between the average edge of a path and everything in the way, because the edge is uneven. */
const PATH_MARGIN = 13;
/** Cost of a way through hilly parts of a random landscape, which makes the paths wander. */
const WANDER = { size: 110, cost: 4 };
/** Extra cost of a way along the edge of the map, and how close that is, in pixels. */
const MAP_EDGE = { width: 56, cost: 6 };

/** How far the crumbs spill out of the edge: always a little, and far in a few places, in pixels. */
const SPILL = { min: 2, max: 20 };
/** Distance from the edge in which the rare light and dark specks lie, in pixels. */
const SPECK_BAND = { outside: 7, inside: 11 };
const SPECK_CHANCE = 0.011;
/** Shares of these places that get a bright or a dark speck. The rest stay plain. */
const SPECK_SHARE = { light: 0.12, dark: 0.55 };
/** Every pixel farther outside than this has no dirt, in pixels. */
const REACH = 24;

/** Repeating random numbers for places on the map, different for every map. */
function createNoise(seed: number) {
  const at = (x: number, y: number, layer = 0): number => {
    let value = Math.imul(x, 0x27d4eb2d) ^ Math.imul(y, 0x165667b1) ^ Math.imul(layer + seed, 0x9e3779b1);
    value = Math.imul(value ^ (value >>> 15), 0x85ebca6b);
    value = Math.imul(value ^ (value >>> 13), 0xc2b2ae35);
    return ((value ^ (value >>> 16)) >>> 0) / 2 ** 32;
  };
  // The four corners around the last place of each layer. The next place usually has the same ones.
  const corners: { column: number; row: number; values: [number, number, number, number] }[] = [];
  /** Soft hills from -1 to 1, with this distance from one to the next. */
  const soft = (x: number, y: number, size: number, layer: number): number => {
    const column = Math.floor(x / size);
    const row = Math.floor(y / size);
    let corner = corners[layer];
    if (!corner || corner.column !== column || corner.row !== row) {
      corner = {
        column,
        row,
        values: [
          at(column, row, layer),
          at(column + 1, row, layer),
          at(column, row + 1, layer),
          at(column + 1, row + 1, layer),
        ],
      };
      corners[layer] = corner;
    }
    const [topLeft, topRight, bottomLeft, bottomRight] = corner.values;
    let shareX = x / size - column;
    let shareY = y / size - row;
    shareX *= shareX * (3 - 2 * shareX);
    shareY *= shareY * (3 - 2 * shareY);
    const top = topLeft + (topRight - topLeft) * shareX;
    const bottom = bottomLeft + (bottomRight - bottomLeft) * shareX;
    return 2 * (top + (bottom - top) * shareY) - 1;
  };
  return { at, soft };
}

/**
 * Finds the cheapest way over a square of cells. The cost of a cell is Infinity where there is no
 * way. If the two ends are not connected, the way ends as close to the other end as possible.
 */
function findRoute(costs: Float32Array, cells: number, from: number, to: number): number[] {
  const start = nearestFree(costs, cells, from);
  const goal = nearestFree(costs, cells, to);
  if (start === undefined || goal === undefined) {
    return [];
  }
  const totals = new Float32Array(costs.length).fill(Infinity);
  const previous = new Int32Array(costs.length).fill(-1);
  // Cells with about the same total are in one bucket, which saves sorting.
  const buckets: number[][] = [[start]];
  totals[start] = 0;
  const distanceToGoal = (cell: number) =>
    Math.hypot((cell % cells) - (goal % cells), Math.floor(cell / cells) - Math.floor(goal / cells));
  let closest = start;
  const trace = (end: number): number[] => {
    const route = [end];
    while (previous[route[route.length - 1]] >= 0) {
      route.push(previous[route[route.length - 1]]);
    }
    return route.reverse();
  };
  for (let total = 0; total < buckets.length; total++) {
    const bucket = buckets[total] ?? [];
    for (let cell = bucket.pop(); cell !== undefined; cell = bucket.pop()) {
      if (Math.floor(totals[cell]) < total) {
        continue;
      }
      if (cell === goal) {
        return trace(goal);
      }
      if (distanceToGoal(cell) < distanceToGoal(closest)) {
        closest = cell;
      }
      const column = cell % cells;
      const row = Math.floor(cell / cells);
      for (let nextRow = Math.max(0, row - 1); nextRow <= Math.min(cells - 1, row + 1); nextRow++) {
        for (let next = Math.max(0, column - 1); next <= Math.min(cells - 1, column + 1); next++) {
          const neighbor = nextRow * cells + next;
          const isDiagonal = nextRow !== row && next !== column;
          const cost = totals[cell] + costs[neighbor] * (isDiagonal ? Math.SQRT2 : 1);
          if (cost < totals[neighbor]) {
            totals[neighbor] = cost;
            previous[neighbor] = cell;
            (buckets[Math.floor(cost)] ??= []).push(neighbor);
          }
        }
      }
    }
  }
  return trace(closest);
}

/** The closest cell that is not blocked. */
function nearestFree(costs: Float32Array, cells: number, cell: number): number | undefined {
  if (costs[cell] !== Infinity) {
    return cell;
  }
  let best: number | undefined;
  let bestDistance = Infinity;
  costs.forEach((cost, other) => {
    const distance = Math.hypot(
      (other % cells) - (cell % cells),
      Math.floor(other / cells) - Math.floor(cell / cells),
    );
    if (cost !== Infinity && distance < bestDistance) {
      best = other;
      bestDistance = distance;
    }
  });
  return best;
}

/** The dirt on the ground of the view from above. */
export class GroundDirt {
  /** How far every pixel is inside the dirt before the edge gets uneven. Below 0 is outside. */
  private readonly depths: Float32Array;
  private readonly noise = createNoise(randomInteger(0, 2 ** 30));
  /** The middle of every path, from one end to the other. */
  readonly paths: PathPoint[][] = [];

  constructor(
    private readonly size: number,
    obstacles: PathObstacles,
  ) {
    this.depths = new Float32Array(size * size).fill(-Infinity);
    for (let count = 0; count < SMALL_PATCHES; count++) {
      const radius = randomFloat(SMALL_RADIUS.min, SMALL_RADIUS.max);
      this.addOval(random() * size, random() * size, radius * randomFloat(1, 1.4), radius * FLATNESS);
    }
    for (let count = 0; count < LARGE_PATCHES; count++) {
      this.addLargePatch(random() * size, random() * size);
    }
    for (let index = 0; index < LONG_PATHS + SHORT_PATHS; index++) {
      this.addPath(index, obstacles);
    }
  }

  private addLargePatch(x: number, y: number): void {
    for (let count = randomInteger(3, 6); count > 0; count--) {
      const radius = randomFloat(LARGE_RADIUS.min, LARGE_RADIUS.max);
      const angle = random() * 2 * Math.PI;
      const distance = random() * LARGE_RADIUS.max;
      this.addOval(
        x + Math.cos(angle) * distance * 1.3,
        y + Math.sin(angle) * distance * FLATNESS,
        radius,
        radius * randomFloat(0.45, 0.75),
      );
    }
  }

  /**
   * Adds a path that finds its way around everything. The long paths cross the map from left to right
   * or from north to south. The short ones start and end anywhere.
   */
  private addPath(index: number, { blocked, covered }: PathObstacles): void {
    const { size, noise } = this;
    const isLong = index < LONG_PATHS;
    const radius = randomFloat(PATH_RADIUS.min, PATH_RADIUS.max) * (isLong ? 1 : 0.8);
    const layer = 20 + index;

    const cells = Math.floor(size / CELL);
    const costs = new Float32Array(cells * cells);
    for (let row = 0; row < cells; row++) {
      for (let column = 0; column < cells; column++) {
        const hill = noise.soft(column * CELL, row * CELL, WANDER.size, layer) + 1;
        const toEdge = Math.min(row, column, cells - 1 - row, cells - 1 - column) * CELL;
        const edgeCost = toEdge < MAP_EDGE.width ? MAP_EDGE.cost : 0;
        costs[row * cells + column] = 1 + WANDER.cost * hill + edgeCost;
      }
    }
    const block = (area: PathArea, margin: number) => {
      const first = (value: number) => Math.max(0, Math.floor((value - margin) / CELL));
      const last = (value: number) => Math.min(cells - 1, Math.floor((value + margin) / CELL));
      for (let row = first(area.top); row <= last(area.bottom); row++) {
        for (let column = first(area.left); column <= last(area.right); column++) {
          costs[row * cells + column] = Infinity;
        }
      }
    };
    covered.forEach((area) => block(area, 0.6 * radius));
    blocked.forEach((area) => block(area, radius + PATH_MARGIN));

    const cellAt = (x: number, y: number) => {
      const place = (value: number) => Math.min(cells - 1, Math.max(0, Math.floor(value / CELL)));
      return place(y) * cells + place(x);
    };
    let from: number;
    let to: number;
    if (isLong) {
      // The first path passes the start of the level.
      const start = index === 0 ? size / 2 + 140 : randomFloat(0.08, 0.92) * size;
      const end = randomFloat(0.08, 0.92) * size;
      const isAcross = index % 2 === 0;
      from = isAcross ? cellAt(0, start) : cellAt(start, 0);
      to = isAcross ? cellAt(size, end) : cellAt(end, size);
    } else {
      const x = random() * size;
      const y = random() * size;
      const angle = random() * 2 * Math.PI;
      const length = randomFloat(SHORT_LENGTH.min, SHORT_LENGTH.max);
      from = cellAt(x, y);
      to = cellAt(x + Math.cos(angle) * length, y + Math.sin(angle) * length);
    }
    const route = findRoute(costs, cells, from, to);
    if (route.length < MIN_CELLS) {
      return;
    }
    // Some of the long paths peter out before the other side of the map.
    const isWhole = isLong && random() < 0.6;
    const share = isLong && !isWhole ? randomFloat(0.45, 0.8) : 1;

    let points = route.slice(0, Math.ceil(route.length * share)).map((cell) => ({
      x: ((cell % cells) + 0.5) * CELL,
      y: (Math.floor(cell / cells) + 0.5) * CELL,
    }));
    // Round off the corners, without a point that would come too close to something.
    for (let round = 0; round < 8; round++) {
      points = points.map((point, place) => {
        const before = points[place - 1];
        const after = points[place + 1];
        if (!before || !after) {
          return point;
        }
        const x = (before.x + 2 * point.x + after.x) / 4;
        const y = (before.y + 2 * point.y + after.y) / 4;
        return costs[cellAt(x, y)] === Infinity ? point : { x, y };
      });
    }

    const path: PathPoint[] = [];
    this.paths.push(path);
    points.forEach(({ x, y }, place) => {
      // The path is narrower in some places, and ends in a point where the path peters out.
      const uneven = 1 + 0.3 * noise.soft(place, 0, 11, layer + 20);
      const starting = isLong ? 1 : Math.min(1, (place + 1) / 8);
      const ending = isWhole ? 1 : Math.min(1, (points.length - place) / (isLong ? 20 : 8));
      const width = radius * uneven * starting * ending;
      if (width > 2) {
        this.addOval(x, y, width, width * 0.8);
        path.push({ x, y, radius: width });
      }
    });
  }

  private addOval(middleX: number, middleY: number, radiusX: number, radiusY: number): void {
    const { size, depths } = this;
    // About the distance to the edge, in pixels.
    const scale = (radiusX + radiusY) / 2;
    const reach = 1 + REACH / scale;
    const top = Math.max(0, Math.floor(middleY - radiusY * reach));
    const bottom = Math.min(size - 1, Math.ceil(middleY + radiusY * reach));
    const left = Math.max(0, Math.floor(middleX - radiusX * reach));
    const right = Math.min(size - 1, Math.ceil(middleX + radiusX * reach));
    for (let y = top; y <= bottom; y++) {
      const dy = (y + 0.5 - middleY) / radiusY;
      for (let x = left; x <= right; x++) {
        const dx = (x + 0.5 - middleX) / radiusX;
        const depth = (1 - Math.sqrt(dx * dx + dy * dy)) * scale;
        const index = y * size + x;
        if (depth > depths[index]) {
          depths[index] = depth;
        }
      }
    }
  }

  /** How far a place is inside the dirt, with the uneven edge. */
  private depthAt(x: number, y: number): number {
    const depth = this.depths[y * this.size + x];
    if (depth < -REACH) {
      return -Infinity;
    }
    // Large bays and small dents. The dents are flatter than wide, like everything on the ground.
    const withBays = depth + 6.5 * this.noise.soft(x, y / FLATNESS, 26, 1);
    if (withBays > 18) {
      // The dents only matter near the edge.
      return withBays;
    }
    return (
      withBays +
      3.5 * this.noise.soft(x, y / FLATNESS, 9, 2) +
      1.5 * this.noise.soft(x, y, 3, 3)
    );
  }

  /** Whether a place is well inside the dirt, where only a little grass grows. */
  isBare(x: number, y: number): boolean {
    const isOnMap = x >= 0 && y >= 0 && x < this.size && y < this.size;
    return isOnMap && this.depthAt(Math.floor(x), Math.floor(y)) > 3;
  }

  draw(context: CanvasRenderingContext2D): void {
    const { size, noise } = this;
    const picture = context.createImageData(size, size);
    const pixels = new Uint32Array(picture.data.buffer);
    const pack = ([red, green, blue]: Color) =>
      ((255 << 24) | (blue << 16) | (green << 8) | red) >>> 0;
    const plain = pack(DIRT_PATCH_COLOR);
    const inner = pack(DIRT_PATCH_INNER_COLOR);
    const light = pack(DIRT_SPECK_COLORS.light);
    const dark = pack(DIRT_SPECK_COLORS.dark);
    const specks: { x: number; y: number }[] = [];

    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const index = y * size + x;
        if (this.depths[index] < -REACH) {
          continue;
        }
        const depth = this.depthAt(x, y);
        if (depth <= -SPILL.max) {
          continue;
        }
        if (depth > 30) {
          pixels[index] = inner;
          continue;
        }
        // Crumbs of one or two pixels.
        const isFine = noise.at(x >> 3, y >> 3, 4) < 0.4;
        const crumb = isFine ? noise.at(x, y, 5) : noise.at(x >> 1, y, 6);
        if (depth > 0) {
          // Little holes along the edge, and a lighter middle with a ragged edge.
          if (depth > 3 || crumb > 0.3 * (1 - depth / 3)) {
            const isInner = depth + 9 * noise.soft(x, y / FLATNESS, 17, 7) + 5 * (crumb - 0.5) > 15;
            pixels[index] = isInner ? inner : plain;
          }
        } else {
          // Most of the edge only crumbles a little. Here and there, the dirt spills out farther.
          const strength = Math.max(0, noise.soft(x, y, 34, 8) - 0.15) / 0.85;
          const spill = SPILL.min + (SPILL.max - SPILL.min) * strength;
          const share = 1 + depth / spill;
          if (share > 0 && crumb < 0.55 * share * share) {
            pixels[index] = plain;
          }
        }
        if (
          depth > -SPECK_BAND.outside &&
          depth < SPECK_BAND.inside &&
          noise.at(x, y, 9) < SPECK_CHANCE
        ) {
          specks.push({ x, y });
        }
      }
    }
    for (const { x, y } of specks) {
      const kind = noise.at(x, y, 10);
      if (kind >= SPECK_SHARE.light && kind < 1 - SPECK_SHARE.dark) {
        continue;
      }
      const color = kind < SPECK_SHARE.light ? light : dark;
      const shape = noise.at(x, y, 11);
      pixels[y * size + x] = color;
      if (shape > 0.45 && x + 1 < size) {
        pixels[y * size + x + 1] = color;
      }
      if (shape > 0.85 && y + 1 < size) {
        pixels[(y + 1) * size + x] = color;
      }
    }
    context.putImageData(picture, 0, 0);
  }
}
