import { TENT_COLORS, mixColors, toCss, type Color } from './palette';

/**
 * A cello that stands upright, with the bow on the ground beside the cello. `K` is black, and the other
 * letters are colors of the tent: `#` is the wood, `o` is lighter, and `f` is darker.
 */
export const CELLO = [
  '....oooo..............',
  '....o##o..............',
  '.....oo...............',
  '....K##K..............',
  '.....oo...............',
  '.....KK...............',
  '.....KK...............',
  '.....KK...............',
  '.....KK...............',
  '...ooKKoo.............',
  '..#ooKKooo............',
  '..fooKKooo............',
  '..fooKKooo............',
  '...fooooo.............',
  '...fooooo.............',
  '..foooooo.............',
  '.fooKooKooo...........',
  '.fooKooKooo...........',
  '.foKooooKoo...........',
  '.fooo##oooo...........',
  '.f#oo##ooo#...........',
  '..f#o##oo#.......ooooo',
  '...KKffKK....K###KKKKK',
  '..K.....K....KKKK.....',
];
const BLACK: Color = [0, 0, 0];

/** Draws the cello into the picture that holds all the scenery, between the side view (0) and the top-down view (1). */
export function drawCello(
  context: CanvasRenderingContext2D,
  left: number,
  top: number,
  share: number,
): void {
  CELLO.forEach((row, y) => {
    [...row].forEach((pixel, x) => {
      if (pixel === '.') {
        return;
      }
      const { side, topDown } = pixel === 'K' ? { side: BLACK, topDown: BLACK } : TENT_COLORS[pixel];
      context.fillStyle = toCss(mixColors(side, topDown, share));
      context.fillRect(left + x, top + y, 1, 1);
    });
  });
}
