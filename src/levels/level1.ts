/**
 * What every world has in common: the size of the level, and the platforms and scenery to choose
 * from. All positions are in 16x16 tiles, unless a comment says otherwise. `worlds.ts` says which of
 * the platforms and the scenery each world uses.
 */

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

/** Tile numbers in tileset.png for each platform type, row by row. */
export const PLATFORM_TILES = {
  small: [[217, 218]],
  wide: [[162, 163, 164, 165]],
  deep: [
    [166, 167],
    [193, 194],
  ],
  bridge: [[306, 307, 308]],
  // From here on: stone, bones and beams for the mountains.
  ledge: [[298, 299]],
  vault: [
    [301, 302, 303, 304],
    [328, 329, 330, 331],
  ],
  trestle: [
    [314, 315, 316, 317, 318, 319],
    [341, 342, 343, 344, 345, 346],
  ],
  skulls: [[523, 524]],
  spine: [[256, 257, 258, 259, 260, 261, 262]],
  // From here on: dead wood for the swamp.
  log: [[310, 311, 312]],
  walkway: [[406, 407, 407, 408]],
};

export type PlatformType = keyof typeof PLATFORM_TILES;

/**
 * What the top of a platform is made of, as seen from above. The other platforms have boards if the
 * artwork shows boards, and otherwise take turns between grass and boards.
 */
export const PLATFORM_TOPS: Partial<Record<PlatformType, 'stone' | 'boards'>> = {
  ledge: 'stone',
  vault: 'stone',
  trestle: 'boards',
  skulls: 'stone',
  spine: 'stone',
  log: 'boards',
  walkway: 'boards',
};

/**
 * Pixel areas of the scenery pieces in foreground.png. The picture has three versions of all pieces
 * next to each other, in different colors. The areas are measured from the left edge of a version.
 */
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
  // Not in the artwork either: the game draws the tent.
  tent: { x: 319, y: 4, width: 47, height: 28 },
  // And the cello, with the bow on the ground.
  cello: { x: 324, y: 48, width: 22, height: 24 },
  // A picture of its own, which the game adds below the artwork.
  repairedHouse: { x: 0, y: 528, width: 160, height: 80 },
  // From here on: ruins, bones and rocks for the mountains.
  ruin: { x: 177, y: 199, width: 59, height: 25 },
  brokenWall: { x: 241, y: 193, width: 62, height: 31 },
  rubble: { x: 177, y: 249, width: 61, height: 23 },
  tower: { x: 278, y: 240, width: 68, height: 64 },
  leaningTower: { x: 354, y: 241, width: 77, height: 63 },
  hangingTree: { x: 114, y: 289, width: 62, height: 63 },
  stump: { x: 18, y: 89, width: 42, height: 39 },
  smallPine: { x: 355, y: 146, width: 24, height: 78 },
  stoneFence: { x: 352, y: 336, width: 64, height: 16 },
  pillar: { x: 152, y: 372, width: 16, height: 44 },
  shortPillar: { x: 184, y: 387, width: 16, height: 29 },
  beastSkull: { x: 274, y: 368, width: 56, height: 48 },
  dragonSkull: { x: 162, y: 474, width: 45, height: 38 },
  hornedSkull: { x: 210, y: 481, width: 29, height: 31 },
  ribs: { x: 167, y: 433, width: 35, height: 31 },
  sword: { x: 35, y: 469, width: 28, height: 43 },
  skeleton: { x: 70, y: 481, width: 41, height: 31 },
  smallRock: { x: 241, y: 437, width: 14, height: 11 },
  rock: { x: 257, y: 432, width: 30, height: 16 },
  rocks: { x: 289, y: 424, width: 46, height: 24 },
  // From here on: dead wood, mushrooms and traces of people for the swamp.
  hollowStump: { x: 69, y: 90, width: 38, height: 38 },
  fallenBranch: { x: 122, y: 109, width: 48, height: 19 },
  mushrooms: { x: 240, y: 390, width: 31, height: 26 },
  waterWheel: { x: 0, y: 377, width: 64, height: 39 },
  brokenFence: { x: 114, y: 27, width: 61, height: 21 },
  spikes: { x: 226, y: 19, width: 93, height: 29 },
  thorns: { x: 33, y: 449, width: 38, height: 15 },
  clawBones: { x: 110, y: 489, width: 44, height: 23 },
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
  tent: [{ x: 1, width: 45, depth: 9 }],
  // The player can walk over the bow.
  cello: [{ x: 1, width: 10, depth: 4 }],
  // Buildings. The house is as shallow as the trees. The arch has two pillars with a passage between them.
  house: [{ x: 3, width: 154, depth: 10 }],
  repairedHouse: [{ x: 3, width: 154, depth: 10 }],
  arch: [
    { x: 0, width: 16, depth: 8 },
    { x: 42, width: 17, depth: 8 },
  ],
  // Ruins, bones and rocks.
  ruin: [{ x: 1, width: 57, depth: 8 }],
  brokenWall: [{ x: 1, width: 60, depth: 8 }],
  rubble: [{ x: 0, width: 61, depth: 8 }],
  tower: [{ x: 2, width: 64, depth: 12 }],
  leaningTower: [{ x: 0, width: 61, depth: 12 }],
  hangingTree: [{ x: 8, width: 20, depth: 9 }],
  stump: [{ x: 9, width: 24, depth: 8 }],
  smallPine: [{ x: 8, width: 12, depth: 6 }],
  stoneFence: [{ x: 0, width: 64, depth: 5 }],
  pillar: [{ x: 0, width: 16, depth: 7 }],
  shortPillar: [{ x: 0, width: 16, depth: 7 }],
  beastSkull: [{ x: 1, width: 50, depth: 10 }],
  dragonSkull: [{ x: 15, width: 30, depth: 9 }],
  hornedSkull: [{ x: 5, width: 22, depth: 8 }],
  ribs: [{ x: 3, width: 26, depth: 7 }],
  sword: [{ x: 3, width: 24, depth: 7 }],
  skeleton: [{ x: 2, width: 39, depth: 6 }],
  smallRock: [{ x: 0, width: 14, depth: 6 }],
  rock: [{ x: 0, width: 30, depth: 8 }],
  rocks: [{ x: 0, width: 46, depth: 10 }],
  // Dead wood, mushrooms and traces of people.
  hollowStump: [{ x: 5, width: 28, depth: 8 }],
  fallenBranch: [{ x: 2, width: 44, depth: 6 }],
  mushrooms: [{ x: 2, width: 25, depth: 5 }],
  waterWheel: [{ x: 4, width: 56, depth: 8 }],
  brokenFence: [{ x: 0, width: 61, depth: 4 }],
  spikes: [{ x: 1, width: 91, depth: 5 }],
  thorns: [{ x: 3, width: 34, depth: 6 }],
  clawBones: [{ x: 1, width: 42, depth: 6 }],
};

/**
 * Fences that can stand in a row, with the distance from one fence to the next, in pixels. The rails
 * of two wooden fences meet, and two stone fences share a pillar.
 */
export const FENCE_SPACING: Partial<Record<SceneryName, number>> = {
  fence: 58,
  stoneFence: 48,
  brokenFence: 61,
};

/**
 * The top of the arch in the top-down view: solid, with room to walk below. In pixels: `bottom` and
 * `top` are heights above the ground, `x` and `width` are the opening between the pillars, and
 * `depth` is how far the top reaches back from the front of the arch.
 */
export const ARCH_TOP = { x: 16, width: 26, depth: 8, bottom: 44, top: 59 };

/**
 * Pieces with a smaller shadow than the shadow that belongs to their base, as ovals in pixels. `x` is the
 * middle, measured from the left edge of the piece, and `y` is measured from the front of the piece.
 */
export const SCENERY_SHADOWS: Partial<
  Record<SceneryName, { x: number; y: number; width: number; height: number }[]>
> = {
  // One for the cello, and one for the bow.
  cello: [
    { x: 6, y: -1, width: 14, height: 6 },
    { x: 17, y: 0, width: 11, height: 3 },
  ],
};

/**
 * Shadows of trunks and branches that hang over the ground beside the base, in pixels. Each branch is
 * a row of points `[x, y, thickness]` with straight pieces and sharp elbows in between, like the
 * branches in the artwork. `x` is measured from the left edge of the piece, and `y` from the front of
 * the piece, where below 0 is farther back.
 */
export const SCENERY_BRANCH_SHADOWS: Partial<Record<SceneryName, [number, number, number][][]>> = {
  crookedTree: [
    // The leaning trunk, which runs out into a crooked branch, and its twigs.
    [[92, -4, 15], [70, -4, 14], [57, -3, 9], [45, -5, 6], [32, -4, 4], [25, -8, 3], [10, -9, 2]],
    [[10, -8.5, 1], [4, -5.5, 1], [-5, -4.5, 1]],
    [[14, -8.5, 1], [8, -12.5, 1], [1, -13.5, 1]],
    [[33, -4, 2], [22, -1, 1], [13, -0.5, 1], [8, 2.5, 1]],
    // A branch towards the front, and its twigs.
    [[64, 0, 6], [52, 6, 4], [43, 7, 3], [34, 11, 2], [17, 12.5, 1], [11, 15.5, 1]],
    [[33, 11.5, 1], [28, 15.5, 1], [20, 16.5, 1]],
    [[43, 6.5, 2], [35, 4.5, 1], [24, 5.5, 1]],
    // Branches towards the back, and their twigs.
    [[58, -4, 6], [49, -12, 3], [38, -13, 2], [31, -18, 1], [17, -19.5, 1]],
    [[38, -12.5, 1], [27, -11.5, 1], [21, -14.5, 1]],
    [[76, -6, 6], [70, -14, 3], [60, -19, 1], [49, -20.5, 1]],
    [[64, -17.5, 1], [61, -22.5, 1], [55, -24.5, 1]],
  ],
};
