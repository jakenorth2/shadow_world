import { TENT_COLORS, mixColors, toCss } from './palette';

/**
 * An old tent, open at the front, with a torn side: `#` is the cloth, `o` is lighter, `f` is a fold, `i`
 * is the dark inside, and `j` is a fold inside.
 */
const TENT = [
  '............................o#o#...............',
  '.........................#oooo###..............',
  '........................ooo#######.............',
  '......................oooo#######f#............',
  '....................#oo###########f#...........',
  '..................#ooo#f###########f#..........',
  '................#ooo####f#####oi######.........',
  '..............#o#o######f#####oii######........',
  '..............#o####of########oii###of#........',
  '..............#o####o#f########oi####of#.......',
  '.............#io#####of#########oi###of##......',
  '............##iio#####f#########oii###of#......',
  '............#iiio#of##of########oii####of#.....',
  '............#iiio#o#f##of########oif###of#.....',
  '...........##iiio#iof###f###########f###of#....',
  '..........##ijiio#iiof##of##########f###of#....',
  '..........#iijiio#iio#f##of#########f####of#...',
  '.........##ijiiioi#iiof###of#########f###of##..',
  '.........#iijiiiio#iiiof###of########f####of#..',
  '........##ijiiiiio#iiii#f###of########f###of##.',
  '.......##iijiiiiio#iiiio#####of###f###f###of###',
  '......##iijiiiiiio#i....o#########fi##f####of##',
  '.....##iiijiiiiiio#......o########fii######of#.',
  '...###iiijiiiii...#.......o########fii#######..',
  '..#i#iiii.........o#..##...o#######fiii#f#.....',
  '##.#..............o#..####...########fi........',
  '###...............o#..........o#######f........',
  '................#####...........###............',
];

/** Draws the tent into the picture that holds all the scenery, between the side view (0) and the top-down view (1). */
export function drawTent(
  context: CanvasRenderingContext2D,
  left: number,
  top: number,
  share: number,
): void {
  TENT.forEach((row, y) => {
    [...row].forEach((pixel, x) => {
      if (pixel in TENT_COLORS) {
        const { side, topDown } = TENT_COLORS[pixel];
        context.fillStyle = toCss(mixColors(side, topDown, share));
        context.fillRect(left + x, top + y, 1, 1);
      }
    });
  });
}
