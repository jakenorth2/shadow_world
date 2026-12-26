import { CREATURE_DEPTH, findCreature, type CreatureName, type CreaturePlacement } from './creatures';
import {
  GROUND_ROW,
  LEVEL_WIDTH,
  PLATFORM_TILES,
  SCENERY_FRAMES,
  type PlatformType,
  type SceneryName,
} from './level1';
import {
  OVAL_FLATNESS,
  findBases,
  type PlatformPlacement,
  type SceneryPlacement,
  type TerrainPlacement,
} from './scatter';
import { WORLD } from './worlds';

/** A map with this name, or with a name that starts like `debug-`, starts empty. */
const DEBUG_MAP = /^debug(-|$)/;
const STORAGE_KEY = 'shadow-world-debug-map/';
/** A message to the friend has to stay short. */
const MAX_ITEMS = 100;
/** Same limits as on the other maps: the player starts at the left end. */
const FLAT_START = 8;
const FLAT_END = 3;
const GAP = 10;
/** Tiles between two pits or mounds in the same lane. Their rough edges need this space. */
const TERRAIN_GAP = 2;
const PLATFORM_GAP = 1;

type ItemType =
  | { pit: number; isEmpty?: boolean }
  | { mound: { width: number; rows: number } }
  | { platform: PlatformType; rows: number }
  | { scenery: SceneryName }
  | { creature: CreatureName };

/** Heights of the floating platforms in tiles. On the other maps, the low ones only float in pits. */
const PLATFORM_ROWS = { low: 1, mid: 3, high: 5 };
const platformOptions = (platform: PlatformType) =>
  Object.entries(PLATFORM_ROWS).map(([label, rows]) => ({ label, type: { platform, rows } }));
const sceneryOptions = (names: Partial<Record<SceneryName, string>>) =>
  Object.entries(names).map(([name, label]) => ({ label, type: { scenery: name as SceneryName } }));
const creatureOptions = (names: Partial<Record<CreatureName, string>>) =>
  Object.entries(names).map(([name, label]) => ({
    label,
    type: { creature: name as CreatureName },
  }));

/** Everything that can be placed on a debug map, in the order of the menu. */
export const DEBUG_MENU: { title: string; options: { label: string; type: ItemType }[] }[] = [
  {
    title: 'Pit',
    options: [
      { label: 'small', type: { pit: 3 } },
      { label: 'medium', type: { pit: 4 } },
      { label: 'large', type: { pit: 6 } },
      { label: 'huge', type: { pit: 8 } },
      { label: 'large, empty', type: { pit: 6, isEmpty: true } },
      { label: 'huge, empty', type: { pit: 8, isEmpty: true } },
    ],
  },
  {
    title: 'Raised ground',
    options: [
      { label: 'low', type: { mound: { width: 12, rows: 1 } } },
      { label: 'mid', type: { mound: { width: 8, rows: 2 } } },
      { label: 'high', type: { mound: { width: 4, rows: 3 } } },
    ],
  },
  { title: 'Platform: boards', options: platformOptions('bridge') },
  { title: 'Platform: wide', options: platformOptions('wide') },
  { title: 'Platform: small', options: platformOptions('small') },
  { title: 'Platform: thick', options: platformOptions('deep') },
  {
    title: 'Trees',
    options: sceneryOptions({
      tree: 'tree',
      bigTree: 'big tree',
      pine: 'pine',
      crookedTree: 'leaning tree',
    }),
  },
  { title: 'Buildings', options: sceneryOptions({ house: 'house', repairedHouse: 'repaired house', arch: 'arch' }) },
  {
    title: 'Objects',
    options: sceneryOptions({
      fence: 'fence',
      cart: 'cart',
      graves: 'graves',
      signpost: 'signpost',
      bonfire: 'bonfire',
      tent: 'tent',
      cello: 'cello',
    }),
  },
  {
    title: 'Flying creatures',
    options: creatureOptions({
      bat: 'bat',
      giantBat: 'giant bat',
      spikeBat: 'spike ball bat',
      mosquito: 'mosquito',
      crow: 'crow',
    }),
  },
  {
    title: 'Beasts',
    options: creatureOptions({
      slime: 'slime',
      skullSlime: 'skull slime',
      lizard: 'spiny lizard',
      skullSpider: 'skull spider',
    }),
  },
  {
    title: 'Monsters',
    options: creatureOptions({
      goblin: 'goblin',
      ogre: 'ogre',
      minotaur: 'minotaur',
      ghoul: 'ghoul',
    }),
  },
  {
    title: 'Skeletons',
    options: creatureOptions({
      skeletonSwordsman: 'swordsman',
      skeletonSpearman: 'spearman',
      skeletonGiant: 'giant',
    }),
  },
  {
    title: 'Bandits',
    options: creatureOptions({ banditArcher: 'archer', banditSpearman: 'spearman' }),
  },
  { title: 'People', options: creatureOptions({ celia: 'Celia' }) },
];
/** The kind of an item is the title and the label from the menu. */
const ITEM_TYPES = new Map<string, ItemType>(
  DEBUG_MENU.flatMap(({ title, options }) =>
    options.map(({ label, type }) => [`${title}/${label}`, type] as const),
  ),
);

/** One choice from the menu, at a place on the map. */
export interface DebugItem {
  kind: string;
  /**
   * Left edge: in tiles for everything that belongs to the ground, and in pixels for scenery. For a
   * creature, the middle in pixels.
   */
  x: number;
  /** Middle of the oval, or where the scenery or the creature stands, in pixels. */
  y: number;
}

/** The items on a debug map. The players share the map with the highest revision. */
export interface DebugMap {
  revision: number;
  items: DebugItem[];
}

export interface MapSizes {
  mapSize: number;
  laneHeight: number;
  tileSize: number;
}

export const isDebugMap = (seed: string): boolean => DEBUG_MAP.test(seed);
/** Two items never have the same key, because they would overlap. */
export const debugItemKey = ({ kind, x, y }: DebugItem): string => `${kind}@${x},${y}`;

/** What one item puts on the map. A wide pit comes with its usual platform, unless the pit is empty. */
export function expandDebugItem({ kind, x, y }: DebugItem): {
  pits: TerrainPlacement[];
  mounds: TerrainPlacement[];
  platforms: PlatformPlacement[];
  scenery: SceneryPlacement[];
  creatures: CreaturePlacement[];
} {
  const parts = { pits: [], mounds: [], platforms: [], scenery: [], creatures: [] };
  const type = ITEM_TYPES.get(kind)!;
  if ('scenery' in type) {
    return { ...parts, scenery: [{ frame: type.scenery, x, floorY: y }] };
  }
  if ('creature' in type) {
    return { ...parts, creatures: [{ creature: type.creature, x, floorY: y }] };
  }
  const createPlatform = (platform: PlatformType, left: number, rows: number) => ({
    type: platform,
    x: left,
    width: PLATFORM_TILES[platform][0].length,
    top: GROUND_ROW - rows,
    mapY: y,
  });
  if ('platform' in type) {
    return { ...parts, platforms: [createPlatform(type.platform, x, type.rows)] };
  }
  if ('mound' in type) {
    const { width, rows } = type.mound;
    return { ...parts, mounds: [{ x, width, top: GROUND_ROW - rows, mapY: y }] };
  }
  const island = type.isEmpty ? undefined : WORLD.pitPlatforms[type.pit];
  return {
    ...parts,
    pits: [{ x, width: type.pit, top: GROUND_ROW, mapY: y }],
    platforms: island ? [createPlatform(island.type, x + island.offset, 1)] : [],
  };
}

/** Creates an item with its middle at a point on the map, or as close as the edges of the map allow. */
export function createDebugItem(
  kind: string,
  pointX: number,
  pointY: number,
  { mapSize, tileSize }: MapSizes,
): DebugItem {
  const clamp = (value: number, min: number, max: number) =>
    Math.min(Math.max(Math.round(value), min), max);
  const { pits, mounds, platforms, scenery, creatures } = expandDebugItem({ kind, x: 0, y: 0 });
  if (creatures.length > 0) {
    const { width, height, hover = 0 } = findCreature(creatures[0].creature);
    const halfWidth = Math.ceil(width / 2);
    return {
      kind,
      x: clamp(pointX, halfWidth, mapSize - halfWidth),
      y: clamp(pointY, height + hover + GAP, mapSize - GAP),
    };
  }
  if (scenery.length > 0) {
    const { width, height } = SCENERY_FRAMES[scenery[0].frame];
    return {
      kind,
      x: clamp(pointX - width / 2, 0, mapSize - width),
      y: clamp(pointY, height + GAP, mapSize - GAP),
    };
  }
  const { width, top } = [...pits, ...mounds, ...platforms][0];
  const halfDepth = (width * tileSize * OVAL_FLATNESS) / 2;
  return {
    kind,
    x: clamp(pointX / tileSize - width / 2, FLAT_START, LEVEL_WIDTH - FLAT_END - width),
    y: clamp(
      pointY,
      halfDepth + (GROUND_ROW - top + 1) * tileSize + GAP,
      mapSize - halfDepth - GAP,
    ),
  };
}

/**
 * Whether there is room for an item. In the side view, everything from one lane stands next to each
 * other, so two pieces of ground cannot be north and south of each other in the same lane.
 */
export function hasRoomFor(item: DebugItem, others: DebugItem[], sizes: MapSizes): boolean {
  const { laneHeight, tileSize } = sizes;
  const laneOf = (y: number) => Math.floor(y / laneHeight);
  const coverGround = ({ x, width, mapY }: TerrainPlacement) => {
    const halfDepth = (width * tileSize * OVAL_FLATNESS) / 2;
    return {
      left: x * tileSize,
      right: (x + width) * tileSize,
      top: mapY - halfDepth,
      bottom: mapY + halfDepth,
    };
  };
  type Area = ReturnType<typeof coverGround>;
  const coverBases = ({ frame, isFlipped, x, floorY }: SceneryPlacement): Area[] =>
    findBases({ frame, isFlipped }).map((base) => ({
      left: x + base.x,
      right: x + base.x + base.width,
      top: floorY - base.depth,
      bottom: floorY,
    }));
  const coverCreature = ({ creature, x, floorY }: CreaturePlacement): Area => {
    const { width } = findCreature(creature);
    return {
      left: x - width / 2,
      right: x + width / 2,
      top: floorY - CREATURE_DEPTH,
      bottom: floorY,
    };
  };
  const overlap = (a: Area, b: Area) =>
    a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
  const collide = (a: TerrainPlacement, b: TerrainPlacement, gap: number) =>
    overlap(coverGround(a), coverGround(b)) ||
    (laneOf(a.mapY) === laneOf(b.mapY) && a.x < b.x + b.width + gap && b.x < a.x + a.width + gap);
  /** In the side view, a creature without wings would stand on air above any pit in the same lane. */
  const isOverPit = ({ creature, x, floorY }: CreaturePlacement, pit: TerrainPlacement) => {
    const { width, hover } = findCreature(creature);
    return (
      hover === undefined &&
      laneOf(floorY) === laneOf(pit.mapY) &&
      x - width / 2 < (pit.x + pit.width) * tileSize &&
      x + width / 2 > pit.x * tileSize
    );
  };
  type Parts = ReturnType<typeof expandDebugItem>;
  /** Whether a creature of one item is in the way of the other item. Creatures can fly over pits. */
  const blocks = ({ creatures }: Parts, { pits, mounds, scenery, creatures: others }: Parts) =>
    creatures.some(
      (creature) =>
        pits.some((pit) => isOverPit(creature, pit)) ||
        [
          ...mounds.map(coverGround),
          ...scenery.flatMap(coverBases),
          ...others.map(coverCreature),
        ].some((area) => overlap(coverCreature(creature), area)),
    );

  const own = expandDebugItem(item);
  return others.map(expandDebugItem).every((other) => {
    const ownTerrain = [...own.pits, ...own.mounds];
    const otherTerrain = [...other.pits, ...other.mounds];
    const ownBases = own.scenery.flatMap(coverBases);
    const otherBases = other.scenery.flatMap(coverBases);
    return !(
      blocks(own, other) ||
      blocks(other, own) ||
      ownTerrain.some((a) => otherTerrain.some((b) => collide(a, b, TERRAIN_GAP))) ||
      // A platform can float over a pit, but not over raised ground or another platform.
      own.platforms.some((a) =>
        [...other.mounds, ...other.platforms].some((b) => collide(a, b, PLATFORM_GAP)),
      ) ||
      own.mounds.some((a) => other.platforms.some((b) => collide(a, b, PLATFORM_GAP))) ||
      ownBases.some((a) =>
        [...otherBases, ...otherTerrain.map(coverGround)].some((b) => overlap(a, b)),
      ) ||
      otherBases.some((a) => ownTerrain.map(coverGround).some((b) => overlap(a, b)))
    );
  });
}

/** Adds an item, unless there is no room. */
export function addDebugItem(
  items: DebugItem[],
  item: DebugItem,
  sizes: MapSizes,
): DebugItem[] | undefined {
  return items.length < MAX_ITEMS && hasRoomFor(item, items, sizes) ? [...items, item] : undefined;
}

/** Checks a map from the friend or from the memory of the browser, which could contain anything. */
export function parseDebugMap(data: unknown, sizes: MapSizes): DebugMap | undefined {
  const { revision, items } = (data ?? {}) as Record<keyof DebugMap, unknown>;
  if (!Number.isSafeInteger(revision) || !Array.isArray(items)) {
    return undefined;
  }
  let checked: DebugItem[] = [];
  for (const entry of items.slice(0, MAX_ITEMS)) {
    const { kind: savedKind, x, y } = (entry ?? {}) as Record<keyof DebugItem, unknown>;
    // Maps from before Celia had a name.
    const kind = savedKind === 'People/girl' ? 'People/Celia' : savedKind;
    if (typeof kind !== 'string' || !ITEM_TYPES.has(kind)) {
      continue;
    }
    if (!Number.isInteger(x) || !Number.isInteger(y)) {
      continue;
    }
    // Go through the middle of the item, so that the item gets the same limits as a new one.
    const { scenery, creatures, ...ground } = expandDebugItem({ kind, x: x as number, y: 0 });
    let middle = x as number;
    if (scenery.length > 0) {
      middle += SCENERY_FRAMES[scenery[0].frame].width / 2;
    } else if (creatures.length === 0) {
      const { width } = [...ground.pits, ...ground.mounds, ...ground.platforms][0];
      middle = (middle + width / 2) * sizes.tileSize;
    }
    const item = createDebugItem(kind, middle, y as number, sizes);
    checked = addDebugItem(checked, item, sizes) ?? checked;
  }
  return { revision: revision as number, items: checked };
}

/** Whether a map replaces another one. Both players come to the same answer. */
export function isNewer(map: DebugMap, than: DebugMap): boolean {
  if (map.revision !== than.revision) {
    return map.revision > than.revision;
  }
  return JSON.stringify(map.items) > JSON.stringify(than.items);
}

/** The map from the last visit, or an empty map. */
export function loadDebugMap(seed: string, sizes: MapSizes): DebugMap {
  const empty = { revision: 0, items: [] };
  try {
    return parseDebugMap(JSON.parse(localStorage.getItem(STORAGE_KEY + seed) ?? ''), sizes) ?? empty;
  } catch {
    return empty;
  }
}

export function saveDebugMap(seed: string, map: DebugMap): void {
  try {
    localStorage.setItem(STORAGE_KEY + seed, JSON.stringify(map));
  } catch {
    // Without storage, the map only lasts until the page closes.
  }
}
