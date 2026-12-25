import {
  FENCE_SPACING,
  GROUND_ROW,
  LEVEL_WIDTH,
  PLATFORM_TILES,
  SCENERY_BASES,
  SCENERY_FRAMES,
  type GroundArea,
  type PlatformType,
  type SceneryName,
} from './level1';
import { createRandom, random, randomInteger } from './random';
import { FIXED_SCENERY, WORLD } from './worlds';

/** Space to keep between two pieces, in pixels. */
const GAP = 10;
const MAX_ATTEMPTS = 1000;
/** Share of the fences that become a row, and the largest number of fences in a row. */
const FENCE_ROW_CHANCE = 0.2;
const FENCE_ROW_LENGTH = 3;
/** Least distance from a single house to a neighborhood, in pixels. */
const HOUSE_GAP = 200;
/** Least distance between single pieces of the same kind, and to a group of that kind, in pixels. */
const LONE_GAPS: Partial<Record<SceneryName, number>> = { graves: 200, tent: 300 };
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

export interface Area {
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
  /** Whether the piece is mirrored, so that it faces the other way. */
  isFlipped?: boolean;
}

/** Mirrors the part of a piece of scenery from `x` on, in pixels, if the piece is flipped. */
export function flipPart<Part extends { x: number; width: number }>(
  { frame, isFlipped }: Pick<SceneryPlacement, 'frame' | 'isFlipped'>,
  part: Part,
): Part {
  return isFlipped ? { ...part, x: SCENERY_FRAMES[frame].width - part.x - part.width } : part;
}

/** The solid areas of a piece of scenery, measured from the left edge of the piece. */
export function findBases(piece: Pick<SceneryPlacement, 'frame' | 'isFlipped'>) {
  return SCENERY_BASES[piece.frame].map((base) => flipPart(piece, base));
}

/** Scatters pits and mounds over a square map. `laneHeight` is the height of a lane. */
export function scatterTerrain(mapSize: number, laneHeight: number, tileSize: number) {
  const pits: TerrainPlacement[] = [];
  const mounds: TerrainPlacement[] = [];
  const kinds = [
    ...WORLD.pitCounts.map((kind) => ({ ...kind, rows: 0, list: pits })),
    ...WORLD.moundCounts.map((kind) => ({ ...kind, list: mounds })),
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
            Math.abs(other.mapY - mapY) > laneHeight ||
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

/** Scatters the floating platforms over a square map, and adds the ones in the middle of most wide pits. */
export function scatterPlatforms(
  mapSize: number,
  laneHeight: number,
  tileSize: number,
  pits: TerrainPlacement[],
  mounds: TerrainPlacement[],
): PlatformPlacement[] {
  const widthOf = (type: PlatformType) => PLATFORM_TILES[type][0].length;
  const placements: PlatformPlacement[] = [];
  for (const { count, platforms } of WORLD.platformGroups) {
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
            Math.abs(other.mapY - mapY) > laneHeight ||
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

  const emptyPits = { ...WORLD.emptyPitCounts };
  for (const { x, width, top, mapY } of pits) {
    if (emptyPits[width] > 0) {
      emptyPits[width]--;
    } else if (width in WORLD.pitPlatforms) {
      const { type, offset } = WORLD.pitPlatforms[width];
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

/** Scatters the scenery over a square map, clear of the terrain and of the groups, such as neighborhoods. */
export function scatterScenery(
  mapSize: number,
  tileSize: number,
  terrain: TerrainPlacement[],
  groups: SceneryPlacement[],
): SceneryPlacement[] {
  const placements: SceneryPlacement[] = [...FIXED_SCENERY];
  const occupied = [
    ...terrain.map((feature) => coverArea(feature, tileSize)),
    ...FIXED_SCENERY.map(coverPicture),
    ...groups.map(coverPicture),
  ];
  const homes = groups.filter(({ frame }) => frame === 'house').map(coverPicture);
  // Place the widest pieces first, while there is still plenty of room.
  const names = (Object.keys(WORLD.sceneryCounts) as SceneryName[]).sort(
    (a, b) => SCENERY_FRAMES[b].width - SCENERY_FRAMES[a].width,
  );

  for (const frame of names) {
    const { width, height } = SCENERY_FRAMES[frame];
    const loneGap = LONE_GAPS[frame];
    const sameKind = groups.filter((piece) => piece.frame === frame).map(coverPicture);
    const wanted = WORLD.sceneryCounts[frame]!;
    const total = typeof wanted === 'number' ? wanted : randomInteger(wanted.min, wanted.max);
    for (let count = 0; count < total; count++) {
      for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
        const x = randomInteger(0, mapSize - width);
        const floorY = randomInteger(height + GAP, mapSize - GAP);
        const area = coverPicture({ frame, x, floorY });
        if (
          hasGap(area, occupied) &&
          (frame !== 'house' || hasGap(area, homes, HOUSE_GAP)) &&
          (!loneGap || hasGap(area, sameKind, loneGap))
        ) {
          placements.push({ frame, x, floorY });
          occupied.push(area);
          sameKind.push(area);
          break;
        }
      }
    }
  }
  return placements;
}

/**
 * Mirrors about half of the pieces of every kind, so that pieces of the same kind face both ways. The
 * fixed pieces stay as they are.
 */
export function flipScenery(scenery: SceneryPlacement[], seed: string): SceneryPlacement[] {
  const random = createRandom(seed);
  const flipped = new Set<SceneryPlacement>();
  for (const frame of new Set(scenery.map((piece) => piece.frame))) {
    const pieces = scenery.filter(
      (piece) => piece.frame === frame && !FIXED_SCENERY.includes(piece),
    );
    // An odd number has one more on a random side, and a single piece faces a random way.
    const count = Math.floor(pieces.length / 2 + random());
    for (let index = 0; index < count; index++) {
      const [piece] = pieces.splice(Math.floor(random() * pieces.length), 1);
      flipped.add(piece);
    }
  }
  return scenery.map((piece) => (flipped.has(piece) ? { ...piece, isFlipped: true } : piece));
}

/**
 * Turns a few of the fences into a row of two or three. Returns only the new fences, so that everything
 * else stays in place.
 */
export function scatterFenceRows(
  mapSize: number,
  tileSize: number,
  terrain: TerrainPlacement[],
  scenery: SceneryPlacement[],
  groups: SceneryPlacement[],
): SceneryPlacement[] {
  const added: SceneryPlacement[] = [];
  const terrainAreas = terrain.map((feature) => coverArea(feature, tileSize));
  for (const first of scenery) {
    const spacing = FENCE_SPACING[first.frame];
    if (!spacing || random() >= FENCE_ROW_CHANCE) {
      continue;
    }
    const length = randomInteger(2, FENCE_ROW_LENGTH);
    const others = [...scenery, ...groups, ...added].filter((piece) => piece !== first);
    const occupied = [...terrainAreas, ...others.map(coverPicture)];
    const row = [first];
    // Go on at the other end of the row where something is in the way.
    for (const step of random() < 0.5 ? [spacing, -spacing] : [-spacing, spacing]) {
      for (let x = first.x + step; row.length < length; x += step) {
        const next = { ...first, x };
        const area = coverPicture(next);
        if (area.left < 0 || area.right > mapSize || !hasGap(area, occupied)) {
          break;
        }
        row.push(next);
      }
    }
    added.push(...row.slice(1));
  }
  return added;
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
      if (random() > GRASS_CHANCE) {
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
        const angle = random() * 2 * Math.PI;
        const distance = random() * radius;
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

/** Whether an area keeps its distance from all the others. */
export function hasGap(area: Area, others: Area[], gap = GAP): boolean {
  return others.every(
    (other) =>
      area.right + gap <= other.left ||
      other.right + gap <= area.left ||
      area.bottom + gap <= other.top ||
      other.bottom + gap <= area.top,
  );
}

/** The part of the top-down map that the picture of a piece of scenery covers, in pixels. */
export function coverPicture({ frame, x, floorY }: SceneryPlacement): Area {
  const { width, height } = SCENERY_FRAMES[frame];
  return { left: x, right: x + width, top: floorY - height, bottom: floorY };
}

/** The part of the top-down map that a pit, a mound or a platform covers, in pixels. */
export function coverArea({ x, width, top, mapY }: TerrainPlacement, tileSize: number): Area {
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
