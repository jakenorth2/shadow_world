/** Level layout. All positions are in 16x16 tiles, unless a comment says otherwise. */

export const LEVEL_WIDTH = 120;
export const LEVEL_HEIGHT = 14;

export const PLAYER_START = { x: 3, y: 9 };

/** Solid ground from row `top` to the bottom of the level. Gaps between entries are pits. */
export const GROUND = [
  { x: 0, width: 22, top: 11 },
  { x: 25, width: 12, top: 11 },
  { x: 37, width: 8, top: 9 },
  { x: 45, width: 6, top: 11 },
  { x: 62, width: 16, top: 10 },
  { x: 82, width: 8, top: 11 },
  { x: 90, width: 4, top: 8 },
  { x: 94, width: 26, top: 11 },
];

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

/** Floating platforms. The player can jump up through them and land on top. */
export const PLATFORMS: { type: keyof typeof PLATFORM_TILES; x: number; y: number }[] = [
  { type: 'bridge', x: 12, y: 8 },
  { type: 'deep', x: 17, y: 6 },
  { type: 'wide', x: 29, y: 8 },
  { type: 'wide', x: 53, y: 10 },
  { type: 'small', x: 59, y: 9 },
  { type: 'bridge', x: 66, y: 7 },
  { type: 'small', x: 71, y: 5 },
  { type: 'wide', x: 100, y: 8 },
  { type: 'deep', x: 106, y: 6 },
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
};

/**
 * Solid areas on the floor in the top-down view, in pixels. `x` is measured from the left edge of
 * the piece. `depth` is how far the area reaches back from the front of the piece.
 */
export const SCENERY_BASES: Record<
  keyof typeof SCENERY_FRAMES,
  { x: number; width: number; depth: number }[]
> = {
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
  // Buildings. The house is as shallow as the trees. The arch has two pillars with a passage between them.
  house: [{ x: 3, width: 154, depth: 10 }],
  arch: [
    { x: 0, width: 16, depth: 24 },
    { x: 42, width: 17, depth: 24 },
  ],
};

/**
 * Scenery. `x` is the left edge. `ground` is the row the piece stands on in the side view, and
 * `floorY` is the height in pixels where the piece stands on the floor in the top-down view.
 */
export const SCENERY: {
  frame: keyof typeof SCENERY_FRAMES;
  x: number;
  ground: number;
  floorY: number;
}[] = [
  { frame: 'signpost', x: 6, ground: 11, floorY: 105 },
  { frame: 'bigTree', x: 15, ground: 11, floorY: 105 },
  { frame: 'cart', x: 26, ground: 11, floorY: 130 },
  { frame: 'pine', x: 34, ground: 11, floorY: 100 },
  { frame: 'graves', x: 39, ground: 9, floorY: 120 },
  { frame: 'tree', x: 46, ground: 11, floorY: 120 },
  { frame: 'house', x: 64, ground: 10, floorY: 110 },
  { frame: 'fence', x: 74, ground: 10, floorY: 135 },
  { frame: 'crookedTree', x: 82, ground: 11, floorY: 110 },
  { frame: 'graves', x: 96, ground: 11, floorY: 125 },
  { frame: 'pine', x: 103, ground: 11, floorY: 100 },
  { frame: 'arch', x: 112, ground: 11, floorY: 130 },
];
