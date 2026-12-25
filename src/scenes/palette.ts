import { WORLD } from '../levels/worlds';

/**
 * Colors of the top-down view, for the country, the mountains and the swamp. The ground is dark there, and
 * everything else is one step brighter than in the side view.
 */
export type Color = readonly [number, number, number];

/** Chooses the color for the world of this map. */
const pick = <T>(country: T, mountain: T, swamp: T): T => ({ country, mountain, swamp })[WORLD.name];

export const GROUND_COLOR: Color = pick<Color>([0x3a, 0x1e, 0x14], [0x18, 0x26, 0x40], [0x14, 0x26, 0x16]);
/** Most of the grass, and the sides of the mounds. */
export const DIRT_COLOR: Color = pick<Color>([0x4e, 0x25, 0x19], [0x26, 0x3c, 0x62], [0x24, 0x42, 0x1e]);
/** Bare dirt on the ground: patches and paths, a little lighter than the ground. */
export const DIRT_PATCH_COLOR: Color = pick<Color>([0x4b, 0x2a, 0x1c], [0x25, 0x35, 0x50], [0x29, 0x36, 0x1c]);
/** The worn middle of the large patches. */
export const DIRT_PATCH_INNER_COLOR: Color = pick<Color>([0x54, 0x31, 0x21], [0x2c, 0x3e, 0x5a], [0x31, 0x3e, 0x20]);
/** The rare specks around the edge of the dirt. */
export const DIRT_SPECK_COLORS: { light: Color; dark: Color } = {
  light: pick<Color>([0x86, 0x58, 0x3c], [0x5c, 0x78, 0x9c], [0x62, 0x72, 0x3c]),
  dark: pick<Color>([0x22, 0x10, 0x0a], [0x0c, 0x14, 0x26], [0x0a, 0x14, 0x0a]),
};
/** The bottom of the pits, which is darker than the ground. */
export const PIT_COLOR: Color = pick<Color>([0x18, 0x0b, 0x07], [0x06, 0x0a, 0x16], [0x05, 0x0e, 0x08]);
/**
 * The bright edges in the view from above: the fringe of grass around the raised ground, the outline of
 * the platforms, and the rim of the pits, also in the side view. A darker color of the side view's sky.
 */
export const FRINGE_COLOR: Color = pick<Color>([0xb8, 0x5f, 0x30], [0x4c, 0x88, 0xc0], [0x6c, 0x94, 0x2a]);

/** The rare bright grass, and the bright specks on the trees and the raised ground from above. */
export const BRIGHT_GRASS_COLOR: Color = pick<Color>([0x8e, 0x4c, 0x35], [0x48, 0x72, 0xa6], [0x52, 0x7e, 0x2c]);

/** The specks on the trees, in the colors of the side view. */
export const SPECK_COLORS: { bright: Color; dark: Color } = {
  bright: pick<Color>([0x69, 0x38, 0x27], [0x2c, 0x46, 0x6e], [0x33, 0x50, 0x2e]),
  dark: pick<Color>([0x36, 0x19, 0x11], [0x0c, 0x12, 0x2c], [0x0d, 0x20, 0x08]),
};

/** The color of the nearest background layer, which goes on below the layer while the view changes. */
export const BACKDROP_COLOR: Color = pick<Color>([0x82, 0x44, 0x2b], [0x26, 0x46, 0x7a], [0x22, 0x59, 0x18]);

/** The stones and the masonry in the ground of the side view. */
export const GROUND_PATTERN_COLOR: Color = SPECK_COLORS.bright;

/** The light and the embers of the bonfire, in every world. */
export const FIRE_COLOR: Color = [0xda, 0x8b, 0x3d];

/** The cape of the second player. The first player has the red cape of the artwork. */
export const BLUE_CAPE_COLOR: Color = [0x2f, 0x86, 0xe0];

/**
 * Every color of the scenery: in the artwork, in the side view, and the brighter color for the
 * top-down view. The mountains turn the burgundy of the artwork into blue, and the swamp gets more
 * contrast, because the background is just as green.
 */
export const SCENERY_COLORS: readonly { art: Color; side: Color; topDown: Color }[] = pick<
  readonly { art: Color; side: Color; topDown: Color }[]
>(
  [
    { art: [0x4e, 0x25, 0x19], side: [0x4e, 0x25, 0x19], topDown: [0x69, 0x38, 0x27] },
    { art: [0x69, 0x38, 0x27], side: [0x69, 0x38, 0x27], topDown: BRIGHT_GRASS_COLOR },
    { art: [0x7c, 0x53, 0x3e], side: [0x7c, 0x53, 0x3e], topDown: [0xa7, 0x70, 0x54] },
    { art: SPECK_COLORS.dark, side: SPECK_COLORS.dark, topDown: [0x4e, 0x25, 0x19] },
  ],
  [
    { art: [0x4a, 0x04, 0x20], side: [0x12, 0x1d, 0x40], topDown: [0x30, 0x4d, 0x78] },
    { art: [0x5f, 0x2d, 0x2f], side: [0x5a, 0x70, 0x90], topDown: [0x6e, 0x8e, 0xb4] },
    { art: [0x7d, 0x47, 0x46], side: [0x80, 0x98, 0xb4], topDown: [0x9e, 0xbc, 0xd6] },
  ],
  [
    { art: [0x17, 0x37, 0x0d], side: [0x0c, 0x22, 0x14], topDown: [0x2e, 0x58, 0x24] },
    { art: [0x33, 0x50, 0x2e], side: [0x4c, 0x6e, 0x50], topDown: [0x52, 0x7c, 0x44] },
    { art: [0x5a, 0x6c, 0x42], side: [0x7c, 0x96, 0x66], topDown: [0x84, 0x9c, 0x5c] },
    { art: SPECK_COLORS.dark, side: SPECK_COLORS.dark, topDown: [0x1c, 0x3c, 0x16] },
  ],
);

/** The colors of the tent, by the signs in `tent.ts`. The cloth has the same colors as the other scenery. */
export const TENT_COLORS: Record<string, { side: Color; topDown: Color }> = {
  '#': SCENERY_COLORS[0],
  o: SCENERY_COLORS[1],
  f: pick<{ side: Color; topDown: Color }>(
    { side: [0x36, 0x19, 0x11], topDown: [0x4e, 0x25, 0x19] },
    { side: [0x0b, 0x13, 0x30], topDown: [0x20, 0x35, 0x58] },
    { side: [0x07, 0x17, 0x0c], topDown: [0x1f, 0x40, 0x19] },
  ),
  i: pick<{ side: Color; topDown: Color }>(
    { side: [0x1c, 0x0c, 0x08], topDown: [0x2a, 0x13, 0x0c] },
    { side: [0x05, 0x0a, 0x1c], topDown: [0x0a, 0x11, 0x24] },
    { side: [0x04, 0x0c, 0x07], topDown: [0x08, 0x15, 0x0b] },
  ),
  j: pick<{ side: Color; topDown: Color }>(
    { side: [0x26, 0x11, 0x0b], topDown: [0x36, 0x19, 0x11] },
    { side: [0x08, 0x0e, 0x26], topDown: [0x10, 0x1b, 0x34] },
    { side: [0x06, 0x12, 0x0a], topDown: [0x10, 0x20, 0x10] },
  ),
};

/** Colors of the background layers that the game replaces: the warm mountains become cold and blue. */
export const BACKGROUND_COLORS: readonly { art: Color; color: Color }[] = pick<
  readonly { art: Color; color: Color }[]
>(
  [],
  [
    // The sky, and the glow around the sun.
    { art: [0xed, 0xb6, 0x7c], color: [0x7c, 0xbc, 0xe6] },
    { art: [0xed, 0xd4, 0x93], color: [0xc8, 0xec, 0xf4] },
    // The mountains, from the farthest to the nearest.
    { art: [0xce, 0x97, 0x70], color: [0x60, 0x9c, 0xd2] },
    { art: [0xbd, 0x7d, 0x64], color: [0x46, 0x7d, 0xbc] },
    { art: [0xa7, 0x60, 0x57], color: [0x34, 0x60, 0x9c] },
    { art: [0x90, 0x46, 0x47], color: BACKDROP_COLOR },
  ],
  [],
);

/** The snowflakes in the mountains. */
export const SNOW_COLOR: Color = [0xf2, 0xfa, 0xff];

/** The fireflies in the swamp. */
export const FIREFLY_COLOR: Color = [0xf4, 0xff, 0x9a];

/** The electric orb around a player, the same in every world. */
export const ORB_COLORS: { inside: Color; edge: Color; spark: Color } = {
  inside: [0x0a, 0x7c, 0xff],
  edge: [0x4c, 0xc2, 0xff],
  spark: [0xd8, 0xf6, 0xff],
};

/** Covers a player who has dashed, and fades until the player can dash again. */
export const DASH_COLOR: Color = [0xff, 0x4a, 0x1c];

/** The explanation of the controls, in front of the sky. */
export const HINT_COLOR: Color = pick<Color>([0x3b, 0x1c, 0x12], [0x0e, 0x1a, 0x3a], [0xd6, 0xe8, 0x5b]);

/** The color between two colors, for a share from 0 to 1. */
export function mixColors(from: Color, to: Color, share: number): Color {
  const mix = (channel: 0 | 1 | 2) =>
    Math.round(from[channel] + (to[channel] - from[channel]) * share);
  return [mix(0), mix(1), mix(2)];
}

export function toCss(color: Color): string {
  return `rgb(${color.join(', ')})`;
}
