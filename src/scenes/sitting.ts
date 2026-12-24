import type * as Phaser from 'phaser';
import { CAPE_COLOR } from './friend';
import { toCss } from './palette';

/**
 * The player on the ground with the knees up, facing left like the artwork, which has no picture of
 * this: `#` is black, `W` is white, and `R` is the cape.
 */
const HEAD = [
  '......#.#.....',
  '......###.#...',
  '.....#WW###...',
  '.....WWWW##...',
  '.....#W####...',
  '.....W#WW##...',
  '.....WWWW#....',
];
const BODY = [
  '......####R...',
  '.....RRRRRR...',
  '..##.##RRRRR..',
  '.#######RRRRR.',
  '##..#####RRRRR',
];
/** Left edge of the pictures in the frame, in pixels. */
const LEFT = 24;
/** How far the head is down in each frame, in pixels. The body never moves. */
const HEAD_DROPS = [0, 1];

/** Draws the sprite sheet of the sitting player, with the feet at the bottom of the frame. */
export function createSittingTexture(
  scene: Phaser.Scene,
  key: string,
  { frameWidth, frameHeight }: { frameWidth: number; frameHeight: number },
): void {
  const texture = scene.textures.createCanvas(key, HEAD_DROPS.length * frameWidth, frameHeight)!;
  const context = texture.getContext();
  const colors: Record<string, string> = { '#': '#000000', W: '#ffffff', R: toCss(CAPE_COLOR) };
  const draw = (rows: string[], left: number, top: number) =>
    rows.forEach((row, y) =>
      [...row].forEach((pixel, x) => {
        if (pixel in colors) {
          context.fillStyle = colors[pixel];
          context.fillRect(left + x, top + y, 1, 1);
        }
      }),
    );
  HEAD_DROPS.forEach((drop, index) => {
    const left = index * frameWidth;
    const bodyTop = frameHeight - BODY.length;
    draw(BODY, left + LEFT, bodyTop);
    draw(HEAD, left + LEFT, bodyTop - HEAD.length + drop);
    texture.add(index, 0, left, 0, frameWidth, frameHeight);
  });
  texture.refresh();
}
