import { ARCH_TOP, SCENERY_FRAMES } from './level1';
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
/** The path runs north to south for this long behind and in front of the arch, in pixels. */
const STRAIGHT = { behind: 32, front: 18 };
/** How far the path may stray to the side in that stretch, in pixels. */
const MAX_DRIFT = 8;
/** Distance from the middle of the path at which the ground has no dirt any more, in pixels. */
const CLEAR_SIDE = 24;

/** Whether a path runs almost straight from north to south through one of its points. */
function isStraight(path: PathPoint[], index: number): boolean {
  const { x, y } = path[index];
  const reaches = [-1, 1].map((step) => {
    let reach = 0;
    for (let other = index + step; path[other]; other += step) {
      reach = path[other].y - y;
      if (Math.abs(path[other].x - x) > MAX_DRIFT) {
        return 0;
      }
      if (reach <= -STRAIGHT.behind || reach >= STRAIGHT.front) {
        return reach;
      }
    }
    return 0;
  });
  return Math.min(...reaches) <= -STRAIGHT.behind && Math.max(...reaches) >= STRAIGHT.front;
}

/**
 * Places a few arches over narrow paths that run from north to south, in the worlds that have arches.
 * `isBare` tells where the dirt is, and `occupied` are the areas that the arches stay clear of.
 */
export function placePathArches(
  paths: PathPoint[][],
  isBare: (x: number, y: number) => boolean,
  occupied: Area[],
  mapSize: number,
  seed: string,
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
        isStraight(path, index) &&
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
