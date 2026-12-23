import {
  GROUND,
  PIT_COUNTS,
  SCENERY_BASES,
  SCENERY_COUNTS,
  SCENERY_FRAMES,
  type GroundArea,
  type SceneryName,
} from './level1';

/** Space to keep between two pieces, in pixels. */
const GAP = 10;
/** Farthest a piece may slide sideways to find solid ground in the side view, in pixels. */
const MAX_SIDE_SLIDE = 48;
const MAX_ATTEMPTS = 200;
/** Height of the oval pits on the top-down map, compared to their width. */
export const PIT_FLATNESS = 0.5;
/** Tiles at the left edge of the level that stay free of pits, because the player starts there. */
const SAFE_START = 8;
/** Solid tiles to keep between a pit and a step, so that the player has room to jump. */
const PIT_TO_STEP = 3;
/** Solid tiles to keep between two pits that can be in the side view together. */
const PIT_TO_PIT = 5;

export interface PitPlacement extends GroundArea {
  /** Middle of the pit on the top-down map, in pixels. The other values are in tiles. */
  mapY: number;
}

interface Area {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

export interface SceneryPlacement {
  frame: SceneryName;
  /** Left edge on the top-down map. */
  x: number;
  /** Where the piece stands on the top-down map. */
  floorY: number;
}

/** Scatters a few pits over a square map. `bandHeight` is the height of the side view. */
export function scatterPits(mapSize: number, bandHeight: number, tileSize: number): PitPlacement[] {
  const pits: PitPlacement[] = [];
  // Place the widest pits first, while there is still plenty of room.
  for (const { width, count } of [...PIT_COUNTS].sort((a, b) => b.width - a.width)) {
    const spots = GROUND.flatMap((area) => {
      const first = Math.max(SAFE_START, area.x + PIT_TO_STEP);
      const last = area.x + area.width - PIT_TO_STEP - width;
      return Array.from({ length: Math.max(0, last - first + 1) }, (_, index) => ({
        x: first + index,
        top: area.top,
      }));
    });
    const halfHeight = (width * tileSize * PIT_FLATNESS) / 2;

    for (let placed = 0; placed < count; placed++) {
      for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
        const { x, top } = spots[randomInteger(0, spots.length - 1)];
        const mapY = randomInteger(halfHeight + GAP, mapSize - halfHeight - GAP);
        const hasRoom = pits.every(
          (other) =>
            Math.abs(other.mapY - mapY) > bandHeight ||
            x >= other.x + other.width + PIT_TO_PIT ||
            other.x >= x + width + PIT_TO_PIT,
        );
        if (hasRoom) {
          pits.push({ x, width, top, mapY });
          break;
        }
      }
    }
  }
  return pits;
}

/** The ground of the level with holes for the given pits. */
export function cutPits(pits: PitPlacement[]): GroundArea[] {
  return GROUND.flatMap(({ x, width, top }) => {
    const areas: GroundArea[] = [];
    let start = x;
    const holes = pits.filter((pit) => pit.x >= x && pit.x < x + width).sort((a, b) => a.x - b.x);
    for (const hole of holes) {
      areas.push({ x: start, width: hole.x - start, top });
      start = hole.x + hole.width;
    }
    areas.push({ x: start, width: x + width - start, top });
    return areas;
  });
}

/** Scatters the scenery over a square map, clear of the pits. */
export function scatterScenery(
  mapSize: number,
  tileSize: number,
  pits: PitPlacement[],
): SceneryPlacement[] {
  const placements: SceneryPlacement[] = [];
  const occupied: Area[] = pits.map(({ x, width, mapY }) => {
    const halfHeight = (width * tileSize * PIT_FLATNESS) / 2;
    return {
      left: x * tileSize,
      right: (x + width) * tileSize,
      top: mapY - halfHeight,
      bottom: mapY + halfHeight,
    };
  });
  // Place the widest pieces first, while there is still plenty of room.
  const names = (Object.keys(SCENERY_COUNTS) as SceneryName[]).sort(
    (a, b) => SCENERY_FRAMES[b].width - SCENERY_FRAMES[a].width,
  );

  for (const frame of names) {
    const { width, height } = SCENERY_FRAMES[frame];
    for (let count = 0; count < SCENERY_COUNTS[frame]; count++) {
      for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
        const x = randomInteger(0, mapSize - width);
        const floorY = randomInteger(height + GAP, mapSize - GAP);
        const side = findSideSpot(frame, x, GROUND, tileSize);
        const area = { left: x, right: x + width, top: floorY - height, bottom: floorY };
        const hasRoom = occupied.every(
          (other) =>
            area.right + GAP <= other.left ||
            other.right + GAP <= area.left ||
            area.bottom + GAP <= other.top ||
            other.bottom + GAP <= area.top,
        );
        if (Math.abs(side.sideX - x) <= MAX_SIDE_SLIDE && hasRoom) {
          placements.push({ frame, x, floorY });
          occupied.push(area);
          break;
        }
      }
    }
  }
  return placements;
}

/** Finds the nearest place where the whole base of a piece stands on one area of the ground. */
export function findSideSpot(
  frame: SceneryName,
  x: number,
  areas: GroundArea[],
  tileSize: number,
): { sideX: number; ground: number } {
  const bases = SCENERY_BASES[frame];
  const baseLeft = Math.min(...bases.map((base) => base.x));
  const baseRight = Math.max(...bases.map((base) => base.x + base.width));
  const levelRight = Math.max(...areas.map((area) => area.x + area.width)) * tileSize;

  let best = { sideX: Infinity, ground: 0 };
  for (const area of areas) {
    const min = Math.max(0, area.x * tileSize - baseLeft);
    const max = Math.min(
      levelRight - SCENERY_FRAMES[frame].width,
      (area.x + area.width) * tileSize - baseRight,
    );
    if (min > max) {
      continue;
    }
    const sideX = Math.min(Math.max(x, min), max);
    if (Math.abs(sideX - x) < Math.abs(best.sideX - x)) {
      best = { sideX, ground: area.top };
    }
  }
  // If the pits leave no stretch that is wide enough, let the piece reach over a pit.
  return best.sideX === Infinity ? findSideSpot(frame, x, GROUND, tileSize) : best;
}

function randomInteger(min: number, max: number): number {
  return min + Math.floor(Math.random() * (max - min + 1));
}
