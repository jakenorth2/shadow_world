/** Level layout. All positions are in 16x16 tiles, unless a comment says otherwise. */

export const LEVEL_WIDTH = 120;
export const LEVEL_HEIGHT = 14;
/**
 * The top-down map is divided into this many lanes of the same height, from north to south. The side
 * view shows everything in one lane, so players in the same lane see the same side view.
 */
export const LANE_COUNT = 8;

export const PLAYER_START = { x: 3, y: 9 };

/** A stretch of ground in the side view, in tiles. `top` is the first solid row. */
export interface GroundArea {
  x: number;
  width: number;
  top: number;
}

/** The ground is solid from this row to the bottom of the level. */
export const GROUND_ROW = 11;

/** How many raised areas of each width and height (in tiles) to scatter over the map. */
export const MOUND_COUNTS = [
  { width: 4, rows: 3, count: 4 },
  { width: 8, rows: 2, count: 4 },
  { width: 12, rows: 1, count: 2 },
];

/** How many pits of each width (in tiles) to scatter over the top-down map. */
export const PIT_COUNTS = [
  { width: 3, count: 8 },
  { width: 4, count: 7 },
  { width: 6, count: 4 },
  { width: 8, count: 3 },
];

/** Platforms that float in the middle of pits that are too wide to jump across. */
export const PIT_PLATFORMS: Record<number, { type: PlatformType; offset: number }> = {
  6: { type: 'wide', offset: 1 },
  8: { type: 'wide', offset: 2 },
};

/** Tile numbers in tileset.png for each platform type, row by row. */
export const PLATFORM_TILES = {
  small: [[217, 218]],
  wide: [[162, 163, 164, 165]],
  deep: [
    [166, 167],
    [193, 194],
  ],
  bridge: [[306, 307, 308]],
};

export type PlatformType = keyof typeof PLATFORM_TILES;

/**
 * Floating platforms to scatter over the map. A group stays together, and `offset` is the distance
 * from the left end of the group. The high platforms (row 6) are out of reach from the ground, so
 * each of them comes after a lower one.
 */
export const PLATFORM_GROUPS: {
  count: number;
  platforms: { type: PlatformType; offset: number; top: number }[];
}[] = [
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
];

/** Pixel areas of the scenery pieces in foreground.png (brown version). */
export const SCENERY_FRAMES = {
  cart: { x: 19, y: 16, width: 76, height: 32 },
  tree: { x: 181, y: 70, width: 51, height: 58 },
  bigTree: { x: 252, y: 50, width: 66, height: 94 },
  house: { x: 0, y: 144, width: 160, height: 80 },
  fence: { x: 241, y: 168, width: 62, height: 24 },
  pine: { x: 321, y: 136, width: 29, height: 88 },
  crookedTree: { x: 1, y: 259, width: 111, height: 93 },
  graves: { x: 176, y: 315, width: 48, height: 37 },
  signpost: { x: 231, y: 293, width: 36, height: 59 },
  arch: { x: 67, y: 356, width: 59, height: 60 },
  // Not in the artwork: the game draws the logs of the bonfire into this empty area.
  bonfire: { x: 372, y: 20, width: 36, height: 17 },
};

export type SceneryName = keyof typeof SCENERY_FRAMES;

/**
 * A few small marks in the bark of the trees, in pixels from the top left corner of the piece. Each
 * mark has the form [x, y, width, height].
 */
export const TREE_SPECKS: Partial<
  Record<SceneryName, Record<'bright' | 'dark', [number, number, number, number][]>>
> = {
  tree: {
    bright: [[29, 41, 1, 2]],
    dark: [[28, 33, 1, 2], [26, 45, 1, 3]],
  },
  bigTree: {
    bright: [[31, 66, 1, 2], [22, 77, 1, 2]],
    dark: [[26, 62, 2, 1], [29, 79, 1, 3]],
  },
  pine: {
    bright: [[15, 66, 1, 2]],
    dark: [[14, 60, 1, 2], [13, 75, 1, 3]],
  },
  crookedTree: {
    bright: [[76, 64, 2, 1], [87, 79, 1, 2]],
    dark: [[42, 28, 3, 1], [63, 54, 1, 2], [83, 71, 1, 3]],
  },
};

/**
 * Solid areas on the floor in the top-down view, in pixels. `x` is measured from the left edge of
 * the piece. `depth` is how far the area reaches back from the front of the piece.
 */
export const SCENERY_BASES: Record<SceneryName, { x: number; width: number; depth: number }[]> = {
  // Trees and posts: only the trunk, and a little depth.
  tree: [{ x: 18, width: 22, depth: 8 }],
  bigTree: [{ x: 15, width: 30, depth: 10 }],
  pine: [{ x: 8, width: 13, depth: 7 }],
  crookedTree: [{ x: 66, width: 40, depth: 10 }],
  signpost: [{ x: 9, width: 7, depth: 5 }],
  // Small objects.
  fence: [{ x: 2, width: 58, depth: 4 }],
  cart: [{ x: 0, width: 76, depth: 12 }],
  graves: [{ x: 3, width: 42, depth: 8 }],
  bonfire: [{ x: 1, width: 34, depth: 9 }],
  // Buildings. The house is as shallow as the trees. The arch has two pillars with a passage between them.
  house: [{ x: 3, width: 154, depth: 10 }],
  arch: [
    { x: 0, width: 16, depth: 8 },
    { x: 42, width: 17, depth: 8 },
  ],
};

/**
 * The top of the arch in the top-down view: solid, with room to walk below. In pixels: `bottom` and
 * `top` are heights above the ground, `x` and `width` are the opening between the pillars, and
 * `depth` is how far the top reaches back from the front of the arch.
 */
export const ARCH_TOP = { x: 16, width: 26, depth: 8, bottom: 44, top: 59 };

/**
 * Parts of the scenery that hang over the ground beside the base, and also cast a shadow, in pixels.
 * `x` is the middle, measured from the left edge of the piece, and `y` from the front of the piece.
 */
export const SCENERY_OVERHANGS: Partial<
  Record<SceneryName, { x: number; y: number; width: number; height: number }[]>
> = {
  // The leaning trunk, the big branch, and the thin branches at the end.
  crookedTree: [
    { x: 56, y: -3, width: 48, height: 16 },
    { x: 29, y: -5, width: 46, height: 19 },
    { x: 7, y: -2, width: 28, height: 10 },
  ],
};

/**
 * Pieces with a fixed place on the top-down map, in pixels. The bonfire burns in the flat area next
 * to the start, in the part of the map that the side view shows first.
 */
export const FIXED_SCENERY: { frame: SceneryName; x: number; floorY: number }[] = [
  { frame: 'bonfire', x: 84, floorY: 1073 },
];

/** How many of the other pieces to scatter over the top-down map. */
export const SCENERY_COUNTS: Record<Exclude<SceneryName, 'bonfire'>, number> = {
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
};
