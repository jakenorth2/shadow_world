import { FENCE_SPACING, SCENERY_FRAMES } from './level1';
import { createRandom } from './random';
import { coverArea, coverPicture, hasGap, type SceneryPlacement, type TerrainPlacement } from './scatter';
import { FIXED_SCENERY, WORLD } from './worlds';

const HOUSE = SCENERY_FRAMES.house;
const FENCE = SCENERY_FRAMES.fence;
const FENCE_STEP = FENCE_SPACING.fence!;

/** Room between two houses next to each other without a fence, in pixels. */
const ALLEY = { min: 18, max: 60 };
/** How far a house stands in front of or behind the house next to it, at most, in pixels. */
const STAGGER = 14;
/** From the front of a house to the front of a house in the next row, in pixels. */
const ROW_DISTANCE = { min: 108, max: 145 };
/** How far a house is shifted to the side, compared to the house in the next row, at most. */
const ROW_SHIFT = 110;
/** Farthest distance from the first house of a neighborhood to the others, in pixels. */
const REACH = { x: 420, y: 260 };
/** Least distance between the first houses of two neighborhoods, in pixels. */
const APART = 850;
/** Share of the houses next to each other with a fence in between. */
const FENCE_BETWEEN_CHANCE = 0.6;
/** Chance of a fence at each side of a house that is still free. */
const FENCE_BESIDE_CHANCE = 0.35;
/** How far the fence stands behind the front of the house, in pixels. */
const FENCE_SETBACK = 3;
const START_ATTEMPTS = 300;
const GROW_ATTEMPTS = 60;

/**
 * Repairs one of the three or four houses in every neighborhood. Only the picture changes, so everything
 * keeps its place. Returns all the pieces of the groups.
 */
export function repairHouses(groups: SceneryPlacement[][], seed: string): SceneryPlacement[] {
  const random = createRandom(seed);
  return groups.flatMap((group) => {
    const houses = group.filter(({ frame }) => frame === 'house');
    const repaired = houses[Math.floor(random() * houses.length)];
    return group.map((piece) =>
      piece === repaired ? { ...piece, frame: 'repairedHouse' as const } : piece,
    );
  });
}

/**
 * Places the neighborhoods of the map: groups of houses close together, with fences next to the houses
 * and between the houses. Every neighborhood is a list of pieces, which starts with the houses.
 */
export function placeNeighborhoods(
  mapSize: number,
  tileSize: number,
  terrain: TerrainPlacement[],
  camp: SceneryPlacement[],
  seed: string,
): SceneryPlacement[][] {
  if (!WORLD.neighborhoods) {
    return [];
  }
  const { count, houses } = WORLD.neighborhoods;
  // Separate random numbers, so that the neighborhoods do not depend on the rest of the scenery.
  const random = createRandom(seed);
  const between = (min: number, max: number) => min + Math.floor(random() * (max - min + 1));
  const obstacles = [
    ...terrain.map((feature) => coverArea(feature, tileSize)),
    ...[...FIXED_SCENERY, ...camp].map(coverPicture),
  ];

  /** Whether a piece is on the map, and has room beside everything except the pieces it touches. */
  const isFree = (piece: SceneryPlacement, pieces: SceneryPlacement[]) => {
    const area = coverPicture(piece);
    return (
      area.left >= 0 &&
      area.right <= mapSize &&
      area.top >= 0 &&
      area.bottom <= mapSize &&
      hasGap(area, obstacles) &&
      hasGap(area, pieces.map(coverPicture))
    );
  };

  /** A row of fences that starts at the right side of a house, or ends at the left side. */
  const placeFences = (house: SceneryPlacement, side: number, length: number) => {
    const isFlipped = random() < 0.5;
    return Array.from({ length }, (_, index): SceneryPlacement => ({
      frame: 'fence',
      x: house.x + (side > 0 ? HOUSE.width + index * FENCE_STEP : -FENCE.width - index * FENCE_STEP),
      floorY: house.floorY - FENCE_SETBACK,
      isFlipped,
    }));
  };

  /** Adds a house beside, behind or in front of one of the houses, if there is room. */
  const addHouse = (group: SceneryPlacement[], fences: SceneryPlacement[]) => {
    const near = group[Math.floor(random() * group.length)];
    const side = random() < 0.5 ? -1 : 1;
    const house: SceneryPlacement = { ...near, isFlipped: random() < 0.5 };
    let newFences: SceneryPlacement[] = [];
    if (random() < 0.6) {
      if (random() < FENCE_BETWEEN_CHANCE) {
        newFences = placeFences(near, side, between(1, 2));
        house.x += side * (HOUSE.width + FENCE.width + (newFences.length - 1) * FENCE_STEP);
        house.floorY += between(-FENCE_SETBACK, FENCE_SETBACK);
      } else {
        house.x += side * (HOUSE.width + between(ALLEY.min, ALLEY.max));
        house.floorY += between(-STAGGER, STAGGER);
      }
    } else {
      house.x += between(-ROW_SHIFT, ROW_SHIFT);
      house.floorY += side * between(ROW_DISTANCE.min, ROW_DISTANCE.max);
    }
    const [first] = group;
    const isNear =
      Math.abs(house.x - first.x) <= REACH.x && Math.abs(house.floorY - first.floorY) <= REACH.y;
    const others = [...group.filter((other) => other !== near), ...fences];
    if (
      isNear &&
      isFree(house, [...group, ...fences]) &&
      newFences.every((fence) => isFree(fence, others))
    ) {
      group.push(house);
      fences.push(...newFences);
    }
  };

  const neighborhoods: SceneryPlacement[][] = [];
  const total = between(count.min, count.max);
  for (let placed = 0; placed < total; placed++) {
    const wanted = between(houses.min, houses.max);
    let best: { group: SceneryPlacement[]; fences: SceneryPlacement[] } | undefined;
    for (let start = 0; start < START_ATTEMPTS && (best?.group.length ?? 0) < wanted; start++) {
      const first: SceneryPlacement = {
        frame: 'house',
        x: between(0, mapSize - HOUSE.width),
        floorY: between(HOUSE.height, mapSize),
        isFlipped: random() < 0.5,
      };
      const isApart = neighborhoods.every(
        ([other]) => Math.hypot(other.x - first.x, other.floorY - first.floorY) >= APART,
      );
      if (!isApart || !isFree(first, [])) {
        continue;
      }
      const group = [first];
      const fences: SceneryPlacement[] = [];
      for (let grow = 0; grow < GROW_ATTEMPTS && group.length < wanted; grow++) {
        addHouse(group, fences);
      }
      if (group.length > (best?.group.length ?? 0)) {
        best = { group, fences };
      }
    }
    if (!best || best.group.length < houses.min) {
      continue;
    }
    const { group, fences } = best;
    // A few more fences at the outer sides. The first one is certain if there is no fence yet.
    for (const house of group) {
      for (const side of [-1, 1]) {
        if (fences.length === 0 || random() < FENCE_BESIDE_CHANCE) {
          const row = placeFences(house, side, between(1, 2));
          const others = [...group.filter((other) => other !== house), ...fences];
          if (row.every((fence) => isFree(fence, others))) {
            fences.push(...row);
          }
        }
      }
    }
    neighborhoods.push([...group, ...fences]);
  }
  return neighborhoods;
}
