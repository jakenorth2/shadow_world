/**
 * Colors of the top-down view. The ground is dark brown there, and everything else is one step
 * brighter than in the side view. The steps follow the browns in the artwork.
 */
export type Color = readonly [number, number, number];

export const GROUND_COLOR: Color = [0x3a, 0x1e, 0x14];
/** Most of the grass, and the sides of the mounds. */
export const DIRT_COLOR: Color = [0x4e, 0x25, 0x19];
/** The bottom of the pits, which is darker than the ground. */
export const PIT_COLOR: Color = [0x18, 0x0b, 0x07];
/** Outlines and the rim of the pits: an orange from the side view's sky. */
export const BRIGHT_COLOR: Color = [0xda, 0x8b, 0x3d];
/** The fringe of grass around the top of the raised ground: the next darker orange of that sky. */
export const FRINGE_COLOR: Color = [0xb8, 0x5f, 0x30];

/** The rare bright grass, and the bright specks on the trees and the raised ground from above. */
export const BRIGHT_GRASS_COLOR: Color = [0x8e, 0x4c, 0x35];

/** The specks on the trees, in the colors of the side view. */
export const SPECK_COLORS: { bright: Color; dark: Color } = {
  bright: [0x69, 0x38, 0x27],
  dark: [0x36, 0x19, 0x11],
};

/** The cape of the second player. The first player has the red cape of the artwork. */
export const BLUE_CAPE_COLOR: Color = [0x2f, 0x86, 0xe0];

/** Every color of the scenery in the side view, with the brighter color for the top-down view. */
export const SCENERY_COLORS: readonly { side: Color; topDown: Color }[] = [
  { side: [0x4e, 0x25, 0x19], topDown: [0x69, 0x38, 0x27] },
  { side: [0x69, 0x38, 0x27], topDown: BRIGHT_GRASS_COLOR },
  { side: [0x7c, 0x53, 0x3e], topDown: [0xa7, 0x70, 0x54] },
  { side: SPECK_COLORS.dark, topDown: [0x4e, 0x25, 0x19] },
];

/** The color between two colors, for a share from 0 to 1. */
export function mixColors(from: Color, to: Color, share: number): Color {
  const mix = (channel: 0 | 1 | 2) =>
    Math.round(from[channel] + (to[channel] - from[channel]) * share);
  return [mix(0), mix(1), mix(2)];
}

export function toCss(color: Color): string {
  return `rgb(${color.join(', ')})`;
}
