import { ARCH_TOP, FENCE_SPACING, SCENERY_FRAMES, type SceneryName } from './level1';
import { createRandom } from './random';
import { coverPicture, flipPart, hasGap, type Area, type SceneryPlacement } from './scatter';
import { WORLD } from './worlds';

/** A place in the middle of a path. `radius` is half the width of the path there. All in pixels. */
export interface PathPoint {
  x: number;
  y: number;
  radius: number;
}

/** Largest number of arches over the paths of one map. Most maps have room for fewer. */
const MAX_ARCHES = 3;
/** Least distance between two of these arches, in pixels. */
const ARCH_DISTANCE = 350;
/** Half the width of the widest path that leads through an arch, in pixels. */
const MAX_RADIUS = ARCH_TOP.width / 2;
/**
 * The path runs north to south for this long behind and in front of the arch, and strays this far to
 * the side at most, in pixels.
 */
const STRAIGHT = { before: 32, after: 18, drift: 8 };
/** Distance from the middle of the path at which the ground has no dirt any more, in pixels. */
const CLEAR_SIDE = 24;

/**
 * Fences beside paths that run from east to west: the largest number on a map, the least distance
 * between two of them in pixels, and the share that has two sections.
 */
const PATH_FENCES = { max: 4, distance: 300, doubleChance: 0.5 };
/** Room between the average edge of the path and the fence, in pixels. */
const FENCE_MARGIN = 7;
/** How far the path may stray to the north or south beside a fence, in pixels. */
const FENCE_DRIFT = 7;

/** What the scenery at the paths has to look out for. */
interface Surroundings {
  /** Whether there is bare dirt at a place. */
  isBare: (x: number, y: number) => boolean;
  /** Areas to stay clear of. */
  occupied: Area[];
  mapSize: number;
  seed: string;
}

/**
 * The part of a path from `before` to `after` pixels around one of its points, if the path runs almost
 * straight along the axis there.
 */
function findStraight(
  path: PathPoint[],
  index: number,
  axis: 'x' | 'y',
  { before, after, drift }: { before: number; after: number; drift: number },
): PathPoint[] | undefined {
  const start = path[index];
  const across = axis === 'x' ? 'y' : 'x';
  const stretch = [start];
  const reaches = [-1, 1].map((step) => {
    for (let other = index + step; path[other]; other += step) {
      if (Math.abs(path[other][across] - start[across]) > drift) {
        return 0;
      }
      stretch.push(path[other]);
      const reach = path[other][axis] - start[axis];
      if (reach <= -before || reach >= after) {
        return reach;
      }
    }
    return 0;
  });
  const isLongEnough = Math.min(...reaches) <= -before && Math.max(...reaches) >= after;
  return isLongEnough ? stretch : undefined;
}

/** Places a few arches over narrow paths that run from north to south, in the worlds that have arches. */
export function placePathArches(
  paths: PathPoint[][],
  { isBare, occupied, mapSize, seed }: Surroundings,
): SceneryPlacement[] {
  if (!WORLD.sceneryCounts.arch) {
    return [];
  }
  const random = createRandom(seed);
  const { width, height } = SCENERY_FRAMES.arch;
  const spots = paths.flatMap((path) =>
    path.filter(
      ({ x, y, radius }, index) =>
        radius <= MAX_RADIUS &&
        findStraight(path, index, 'y', STRAIGHT) &&
        // Not where the path crosses a patch of dirt or another path.
        isBare(x, y) &&
        [-CLEAR_SIDE, CLEAR_SIDE].every((side) => !isBare(x + side, y)),
    ),
  );
  const arches: SceneryPlacement[] = [];
  while (spots.length > 0 && arches.length < MAX_ARCHES) {
    const [spot] = spots.splice(Math.floor(random() * spots.length), 1);
    const kind = { frame: 'arch', isFlipped: random() < 0.5 } as const;
    // The path leads through the middle of the opening.
    const opening = flipPart(kind, ARCH_TOP);
    const arch: SceneryPlacement = {
      ...kind,
      x: Math.round(spot.x - opening.x - opening.width / 2),
      floorY: Math.round(spot.y + ARCH_TOP.depth / 2),
    };
    const isOnMap = arch.x >= 0 && arch.x + width <= mapSize && arch.floorY >= height;
    const isFarAway = arches.every(
      ({ x, floorY }) => Math.hypot(x - arch.x, floorY - arch.floorY) >= ARCH_DISTANCE,
    );
    if (isOnMap && isFarAway && hasGap(coverPicture(arch), occupied)) {
      arches.push(arch);
    }
  }
  return arches;
}

/** Places a few fences of one or two sections just to the north or south of paths that run from east to west. */
export function placePathFences(
  paths: PathPoint[][],
  { isBare, occupied, mapSize, seed }: Surroundings,
): SceneryPlacement[] {
  const kinds = (Object.keys(FENCE_SPACING) as SceneryName[]).filter(
    (name) => WORLD.sceneryCounts[name],
  );
  if (kinds.length === 0) {
    return [];
  }
  const random = createRandom(seed);
  const spots = paths.flatMap((path) => path.map((_, index) => ({ path, index })));
  const fences: SceneryPlacement[][] = [];
  while (spots.length > 0 && fences.length < PATH_FENCES.max) {
    const [{ path, index }] = spots.splice(Math.floor(random() * spots.length), 1);
    const frame = kinds[Math.floor(random() * kinds.length)];
    const sections = random() < PATH_FENCES.doubleChance ? 2 : 1;
    const isFlipped = random() < 0.5;
    const isNorth = random() < 0.5;

    const { width, height } = SCENERY_FRAMES[frame];
    const spacing = FENCE_SPACING[frame]!;
    const length = width + (sections - 1) * spacing;
    const reach = { before: length / 2, after: length / 2, drift: FENCE_DRIFT };
    const stretch = findStraight(path, index, 'x', reach);
    if (!stretch) {
      continue;
    }
    // The whole picture of a fence in the south lies below the path, so that the path stays in sight.
    const floorY = Math.round(
      isNorth
        ? Math.min(...stretch.map(({ y, radius }) => y - 0.8 * radius)) - FENCE_MARGIN
        : Math.max(...stretch.map(({ y, radius }) => y + 0.8 * radius)) + FENCE_MARGIN + height,
    );
    const left = Math.round(path[index].x - length / 2);
    const fence = Array.from({ length: sections }, (_, section) => ({
      frame,
      x: left + section * spacing,
      floorY,
      isFlipped,
    }));
    const isOnMap = left >= 0 && left + length <= mapSize && floorY >= height && floorY <= mapSize;
    const isFarAway = fences.every(
      ([{ x, floorY: otherY }]) => Math.hypot(x - left, otherY - floorY) >= PATH_FENCES.distance,
    );
    // No other dirt behind, below or in front of the fence. The path itself is on one of the sides.
    const rows = isNorth
      ? [floorY - height - 6, floorY - height / 2, floorY - 2]
      : [floorY - height / 2, floorY - 2, floorY + 10];
    const columns = Array.from({ length: Math.ceil(length / 8) + 1 }, (_, step) => left + 8 * step);
    const isOnGrass = () => rows.every((y) => columns.every((x) => !isBare(x, y)));
    const hasRoom = fence.every((section) => hasGap(coverPicture(section), occupied));
    if (isOnMap && isFarAway && hasRoom && isOnGrass()) {
      fences.push(fence);
    }
  }
  return fences.flat();
}
