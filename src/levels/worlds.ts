import type { PlatformType, SceneryName } from './level1';
import { readMapSeed } from './mapSeed';

/** Tile numbers of a pattern: the middle, and the tiles where the pattern runs out into the ground. */
export interface GroundPattern {
  middle: number;
  left: number;
  right: number;
  top: number;
}

export interface SnowSettings {
  /** Number of flakes in and around the window at the same time. More than a third are far away. */
  flakes: number;
  /**
   * Strength of the wind. At 0 the flakes sink to the ground in a slow zigzag. The stronger the wind,
   * the straighter and faster they fly: 0.3 is a breeze, and 1 is a storm. Below 0 the wind blows to
   * the left. Every few seconds, the wind changes to another strength between `calm` and `breeze`.
   */
  calm: number;
  breeze: number;
  /** Strength of the wind at the height of an average gust. */
  gust: number;
  /** Average time from one gust to the next, in seconds. The real time is random. */
  gustEvery: number;
  /** Average time that the snow falls before the snow stops, in seconds. */
  snowTime: number;
  /** Average time until the snow starts again, in seconds. */
  clearTime: number;
}

/** Times of the giant in the background, in seconds. The time stands still in the view from above. */
export interface GiantSettings {
  /** Time from the start of the game until the giant appears. */
  firstWait: number;
  /** Time that the giant takes to crawl from one side of the valley to the other. */
  crossingTime: number;
  /** Time between two crossings. */
  pause: number;
}

/** Everything that is different from one world to the next. The colors are in `palette.ts`. */
export interface World {
  name: 'country' | 'mountain';
  /** Folder with the four layers of the background. */
  backgroundFolder: string;
  /**
   * The sun in the farthest layer, in pixels, with the color of the artwork around it. The layer repeats,
   * and is narrower than the window, so the game takes the sun out of every second repetition.
   */
  sun?: { x: number; y: number; width: number; height: number; sky: string };
  /** Left edge of the version of the scenery in foreground.png with the colors of this world. */
  sceneryLeft: number;
  /** Tile numbers in tileset.png of the small things that grow or lie on the ground. */
  grassTiles: number[];
  /** Patterns that show in the ground of the side view: stones and masonry. */
  groundPatterns?: GroundPattern[];
  /** Falling snow, if any. */
  snow?: SnowSettings;
  /** A skeleton as large as a mountain that crawls through the background, if any. */
  giant?: GiantSettings;
  /** How many raised areas of each width and height (in tiles) to scatter over the map. */
  moundCounts: { width: number; rows: number; count: number }[];
  /** How many pits of each width (in tiles) to scatter over the top-down map. */
  pitCounts: { width: number; count: number }[];
  /** Platforms that float in the middle of pits that are too wide to jump across. */
  pitPlatforms: Record<number, { type: PlatformType; offset: number }>;
  /**
   * Floating platforms to scatter over the map. A group stays together, and `offset` is the distance
   * from the left end of the group. The high platforms (row 6) are out of reach from the ground, so
   * each of them comes after a lower one.
   */
  platformGroups: {
    count: number;
    platforms: { type: PlatformType; offset: number; top: number }[];
  }[];
  /** How many pieces of scenery to scatter over the top-down map. */
  sceneryCounts: Partial<Record<SceneryName, number>>;
}

/**
 * Pieces with a fixed place on the top-down map of every world, in pixels. The bonfire burns in the
 * flat area next to the start, in the part of the map that the side view shows first.
 */
export const FIXED_SCENERY: { frame: SceneryName; x: number; floorY: number }[] = [
  { frame: 'bonfire', x: 84, floorY: 1073 },
];

/** Fields, farms and dead trees at sunset. */
const COUNTRY: World = {
  name: 'country',
  backgroundFolder: 'Contry',
  sceneryLeft: 0,
  grassTiles: [28, 29, 30, 28, 31, 29, 30, 32],
  moundCounts: [
    { width: 4, rows: 3, count: 4 },
    { width: 8, rows: 2, count: 4 },
    { width: 12, rows: 1, count: 2 },
  ],
  pitCounts: [
    { width: 3, count: 8 },
    { width: 4, count: 7 },
    { width: 6, count: 4 },
    { width: 8, count: 3 },
  ],
  pitPlatforms: {
    6: { type: 'wide', offset: 1 },
    8: { type: 'wide', offset: 2 },
  },
  platformGroups: [
    {
      count: 5,
      platforms: [
        { type: 'bridge', offset: 0, top: 8 },
        { type: 'deep', offset: 5, top: 6 },
      ],
    },
    {
      count: 4,
      platforms: [
        { type: 'bridge', offset: 0, top: 8 },
        { type: 'small', offset: 5, top: 6 },
      ],
    },
    {
      count: 4,
      platforms: [
        { type: 'wide', offset: 0, top: 8 },
        { type: 'deep', offset: 6, top: 6 },
      ],
    },
    { count: 5, platforms: [{ type: 'wide', offset: 0, top: 8 }] },
    { count: 4, platforms: [{ type: 'bridge', offset: 0, top: 8 }] },
  ],
  sceneryCounts: {
    tree: 22,
    pine: 22,
    bigTree: 14,
    graves: 14,
    fence: 12,
    crookedTree: 8,
    signpost: 8,
    cart: 8,
    house: 7,
    arch: 5,
  },
};

/** The weather in the mountains. Change these numbers for more snow or a stronger wind. */
const MOUNTAIN_SNOW: SnowSettings = {
  flakes: 140,
  calm: 0.03,
  breeze: 0.3,
  gust: 1.3,
  gustEvery: 10,
  snowTime: 35,
  clearTime: 60,
};

/** The giant skeleton behind the mountains. A longer crossing makes the giant slower. */
const MOUNTAIN_GIANT: GiantSettings = {
  firstWait: 20,
  crossingTime: 100,
  pause: 90,
};

/** Castle ruins, boulders and the bones of dragons in front of the mountains. */
const MOUNTAIN: World = {
  name: 'mountain',
  backgroundFolder: 'Mountain',
  sun: { x: 100, y: 12, width: 18, height: 17, sky: '#edd493' },
  sceneryLeft: 864,
  // Pebbles, low plants and a few boulders.
  grassTiles: [28, 6, 31, 1, 29, 7, 30, 4],
  groundPatterns: [
    { middle: 118, left: 119, right: 117, top: 145 },
    { middle: 122, left: 123, right: 121, top: 149 },
  ],
  snow: MOUNTAIN_SNOW,
  giant: MOUNTAIN_GIANT,
  // More raised ground and fewer pits than in the country.
  moundCounts: [
    { width: 5, rows: 3, count: 7 },
    { width: 9, rows: 2, count: 5 },
    { width: 14, rows: 1, count: 2 },
  ],
  pitCounts: [
    { width: 3, count: 4 },
    { width: 4, count: 4 },
    { width: 6, count: 4 },
    { width: 8, count: 3 },
  ],
  pitPlatforms: {
    6: { type: 'vault', offset: 1 },
    8: { type: 'trestle', offset: 1 },
  },
  // The vaults (row 9) stand on the ground.
  platformGroups: [
    {
      count: 4,
      platforms: [
        { type: 'ledge', offset: 0, top: 8 },
        { type: 'trestle', offset: 4, top: 6 },
      ],
    },
    {
      count: 5,
      platforms: [
        { type: 'vault', offset: 0, top: 9 },
        { type: 'skulls', offset: 6, top: 6 },
      ],
    },
    {
      count: 4,
      platforms: [
        { type: 'ledge', offset: 0, top: 8 },
        { type: 'skulls', offset: 4, top: 6 },
      ],
    },
    { count: 4, platforms: [{ type: 'spine', offset: 0, top: 8 }] },
    { count: 3, platforms: [{ type: 'vault', offset: 0, top: 9 }] },
  ],
  sceneryCounts: {
    rock: 14,
    rocks: 12,
    smallRock: 12,
    smallPine: 12,
    pillar: 8,
    ruin: 7,
    brokenWall: 7,
    rubble: 6,
    shortPillar: 6,
    stump: 6,
    hangingTree: 6,
    tower: 5,
    arch: 5,
    ribs: 5,
    dragonSkull: 5,
    leaningTower: 4,
    beastSkull: 4,
    hornedSkull: 4,
    skeleton: 4,
    sword: 4,
    stoneFence: 4,
  },
};

/** The mountain maps are at `?map=mountain`, and at every name that starts with `mountain-`. */
const MOUNTAIN_MAP = /^mountain(-|$)/;

/** The world of the map in the address. Every other name belongs to the country. */
export const WORLD: World = MOUNTAIN_MAP.test(readMapSeed()) ? MOUNTAIN : COUNTRY;
