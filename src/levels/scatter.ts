import {
  FIXED_SCENERY,
  GROUND_ROW,
  LEVEL_WIDTH,
  MOUND_COUNTS,
  PIT_COUNTS,
  PIT_PLATFORMS,
  PLATFORM_GROUPS,
  PLATFORM_TILES,
  SCENERY_BASES,
  SCENERY_COUNTS,
  SCENERY_FRAMES,
  type GroundArea,
  type PlatformType,
  type SceneryName,
} from './level1';

/** Space to keep between two pieces, in pixels. */
const GAP = 10;
const MAX_ATTEMPTS = 1000;
/** Depth of the oval pits and mounds on the top-down map, compared to their width. */
export const OVAL_FLATNESS = 0.5;
/** Tiles at both ends of the level that stay flat. The player starts at the left end. */
const FLAT_START = 8;
const FLAT_END = 3;
/** Flat tiles between two pits or mounds that can be in the side view together. */
const FLAT_BETWEEN = 5;
/** Tiles between a group of platforms and anything else that can be in the side view together. */
const PLATFORM_GAP = 1;

/** A pit, a mound or a floating platform. All values are in tiles, except `mapY`. */
export interface TerrainPlacement extends GroundArea {
  /** Middle of the oval on the top-down map, in pixels. */
  mapY: number;
}

export interface PlatformPlacement extends TerrainPlacement {
  type: PlatformType;
}

/** The map has one possible grass patch in every cell of this size, in pixels. */
const GRASS_CELL = { width: 64, height: 44 };
/** Share of the cells that have a grass patch. */
const GRASS_CHANCE = 0.6;
/** Largest number of tufts next to each other in one patch. */
const GRASS_PATCH_TUFTS = 1.5;
/**
 * Clusters of extra grass: dense in the middle, and thinner the farther they spread out. Grass is
 * dark brown, except in a few small orange clusters.
 */
const GRASS_CLUSTERS = [
  { isBright: false, count: 16, minTufts: 16, maxTufts: 34, minRadius: 90, maxRadius: 190 },
  { isBright: true, count: 32, minTufts: 1, maxTufts: 9, minRadius: 25, maxRadius: 100 },
];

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

/** Scatters pits and mounds over a square map. `bandHeight` is the height of the side view. */
export function scatterTerrain(mapSize: number, bandHeight: number, tileSize: number) {
  const pits: TerrainPlacement[] = [];
  const mounds: TerrainPlacement[] = [];
  const kinds = [
    ...PIT_COUNTS.map((kind) => ({ ...kind, rows: 0, list: pits })),
    ...MOUND_COUNTS.map((kind) => ({ ...kind, list: mounds })),
  ];
  // Place the widest ones first, while there is still plenty of room.
  for (const { width, rows, count, list } of kinds.sort((a, b) => b.width - a.width)) {
    const halfDepth = (width * tileSize * OVAL_FLATNESS) / 2;
    for (let placed = 0; placed < count; placed++) {
      for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
        const x = randomInteger(FLAT_START, LEVEL_WIDTH - FLAT_END - width);
        const mapY = randomInteger(
          halfDepth + (rows + 1) * tileSize + GAP,
          mapSize - halfDepth - GAP,
        );
        const hasRoom = [...pits, ...mounds].every(
          (other) =>
            Math.abs(other.mapY - mapY) > bandHeight ||
            x >= other.x + other.width + FLAT_BETWEEN ||
            other.x >= x + width + FLAT_BETWEEN,
        );
        if (hasRoom) {
          list.push({ x, width, top: GROUND_ROW - rows, mapY });
          break;
        }
      }
    }
  }
  return { pits, mounds };
}

/** Scatters the floating platforms over a square map, and adds the ones in the middle of wide pits. */
export function scatterPlatforms(
  mapSize: number,
  bandHeight: number,
  tileSize: number,
  pits: TerrainPlacement[],
  mounds: TerrainPlacement[],
): PlatformPlacement[] {
  const widthOf = (type: PlatformType) => PLATFORM_TILES[type][0].length;
  const placements: PlatformPlacement[] = [];
  for (const { count, platforms } of PLATFORM_GROUPS) {
    const groupWidth = Math.max(...platforms.map(({ type, offset }) => offset + widthOf(type)));
    const halfDepth = Math.max(
      ...platforms.map(({ type }) => (widthOf(type) * tileSize * OVAL_FLATNESS) / 2),
    );
    const rows = GROUND_ROW - Math.min(...platforms.map(({ top }) => top));
    for (let placed = 0; placed < count; placed++) {
      for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
        const x = randomInteger(FLAT_START, LEVEL_WIDTH - FLAT_END - groupWidth);
        const mapY = randomInteger(halfDepth + rows * tileSize + GAP, mapSize - halfDepth - GAP);
        const hasRoom = [...pits, ...mounds, ...placements].every(
          (other) =>
            Math.abs(other.mapY - mapY) > bandHeight ||
            x >= other.x + other.width + PLATFORM_GAP ||
            other.x >= x + groupWidth + PLATFORM_GAP,
        );
        if (hasRoom) {
          for (const { type, offset, top } of platforms) {
            placements.push({ type, x: x + offset, width: widthOf(type), top, mapY });
          }
          break;
        }
      }
    }
  }

  for (const { x, width, top, mapY } of pits) {
    if (width in PIT_PLATFORMS) {
      const { type, offset } = PIT_PLATFORMS[width];
      placements.push({ type, x: x + offset, width: widthOf(type), top: top - 1, mapY });
    }
  }
  return placements;
}

/** The ground in the side view from left to right, with the given pits and mounds. */
export function layGround(pits: TerrainPlacement[], mounds: TerrainPlacement[]): GroundArea[] {
  const areas: GroundArea[] = [];
  let start = 0;
  for (const feature of [...pits, ...mounds].sort((a, b) => a.x - b.x)) {
    areas.push({ x: start, width: feature.x - start, top: GROUND_ROW });
    if (feature.top < GROUND_ROW) {
      areas.push({ x: feature.x, width: feature.width, top: feature.top });
    }
    start = feature.x + feature.width;
  }
  areas.push({ x: start, width: LEVEL_WIDTH - start, top: GROUND_ROW });
  return areas;
}

/** Scatters the scenery over a square map, clear of the pits, mounds and platforms. */
export function scatterScenery(
  mapSize: number,
  tileSize: number,
  terrain: TerrainPlacement[],
): SceneryPlacement[] {
  const placements: SceneryPlacement[] = [...FIXED_SCENERY];
  const occupied = [
    ...terrain.map((feature) => coverArea(feature, tileSize)),
    ...FIXED_SCENERY.map(({ frame, x, floorY }) => {
      const { width, height } = SCENERY_FRAMES[frame];
      return { left: x, right: x + width, top: floorY - height, bottom: floorY };
    }),
  ];
  // Place the widest pieces first, while there is still plenty of room.
  const names = (Object.keys(SCENERY_COUNTS) as (keyof typeof SCENERY_COUNTS)[]).sort(
    (a, b) => SCENERY_FRAMES[b].width - SCENERY_FRAMES[a].width,
  );

  for (const frame of names) {
    const { width, height } = SCENERY_FRAMES[frame];
    for (let count = 0; count < SCENERY_COUNTS[frame]; count++) {
      for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
        const x = randomInteger(0, mapSize - width);
        const floorY = randomInteger(height + GAP, mapSize - GAP);
        const area = { left: x, right: x + width, top: floorY - height, bottom: floorY };
        const hasRoom = occupied.every(
          (other) =>
            area.right + GAP <= other.left ||
            other.right + GAP <= area.left ||
            area.bottom + GAP <= other.top ||
            other.bottom + GAP <= area.top,
        );
        if (hasRoom) {
          placements.push({ frame, x, floorY });
          occupied.push(area);
          break;
        }
      }
    }
  }
  return placements;
}

export interface GrassTuft {
  x: number;
  footY: number;
  isBright: boolean;
}

/** Scatters grass tufts over a square map, clear of the pits and mounds. */
export function scatterGrass(
  mapSize: number,
  tileSize: number,
  terrain: TerrainPlacement[],
): GrassTuft[] {
  const occupied = terrain.map((feature) => coverArea(feature, tileSize));
  const isFree = (left: number, footY: number, width: number) =>
    occupied.every(
      (area) =>
        left + width <= area.left ||
        left >= area.right ||
        footY <= area.top ||
        footY - tileSize >= area.bottom,
    );
  const tufts: GrassTuft[] = [];

  for (let cellY = 0; cellY + GRASS_CELL.height <= mapSize; cellY += GRASS_CELL.height) {
    for (let cellX = 0; cellX + GRASS_CELL.width <= mapSize; cellX += GRASS_CELL.width) {
      if (Math.random() > GRASS_CHANCE) {
        continue;
      }
      const count = randomInteger(1, GRASS_PATCH_TUFTS);
      const left = cellX + randomInteger(0, GRASS_CELL.width - count * tileSize);
      const footY = cellY + randomInteger(tileSize, GRASS_CELL.height);
      if (!isFree(left, footY, count * tileSize)) {
        continue;
      }
      for (let index = 0; index < count; index++) {
        tufts.push({ x: left + index * tileSize, footY, isBright: false });
      }
    }
  }

  for (const { isBright, count, ...size } of GRASS_CLUSTERS) {
    for (let cluster = 0; cluster < count; cluster++) {
      const x = randomInteger(0, mapSize);
      const y = randomInteger(0, mapSize);
      const radius = randomInteger(size.minRadius, size.maxRadius);
      const tuftCount = randomInteger(size.minTufts, size.maxTufts);
      for (let index = 0; index < tuftCount; index++) {
        const angle = Math.random() * 2 * Math.PI;
        const distance = Math.random() * radius;
        const left = Math.round(x + Math.cos(angle) * distance);
        const footY = Math.round(y + Math.sin(angle) * distance * OVAL_FLATNESS);
        const isOnMap =
          left >= 0 && left + tileSize <= mapSize && footY >= tileSize && footY <= mapSize;
        if (isOnMap && isFree(left, footY, tileSize)) {
          tufts.push({ x: left, footY, isBright });
        }
      }
    }
  }
  return tufts;
}

/** The part of the top-down map that a pit, a mound or a platform covers, in pixels. */
function coverArea({ x, width, top, mapY }: TerrainPlacement, tileSize: number): Area {
  const halfDepth = (width * tileSize * OVAL_FLATNESS) / 2;
  // Something raised also covers some of the map behind it.
  const height = (GROUND_ROW - top) * tileSize;
  return {
    left: x * tileSize,
    right: (x + width) * tileSize,
    top: mapY - halfDepth - height,
    bottom: mapY + halfDepth,
  };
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
  // If no stretch is wide enough, let the piece reach over a pit.
  return best.sideX === Infinity ? { sideX: x, ground: GROUND_ROW } : best;
}

function randomInteger(min: number, max: number): number {
  return min + Math.floor(Math.random() * (max - min + 1));
}
