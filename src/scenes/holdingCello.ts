import type * as Phaser from 'phaser';
import type { Character, PlayerAnimation } from '../multiplayer/playerState';
import { CELLO } from './cello';
import { CAPE_COLOR, playerTextureKey, type CelloShade } from './friend';
import { TENT_COLORS, toCss, type Color } from './palette';

/**
 * The pictures of a player with the cello, which the artwork does not have. Everything here faces right:
 * `K` is black, `W` is white, `R` is the cape, and the other letters are colors of the tent.
 */
const LEFT = 24;
const TOP = 27;

/** The head of Mack, which moves up and down a little behind the cello while Mack breathes. */
const HEAD = [
  '...............',
  '...............',
  '...............',
  '...............',
  '.......K.K.....',
  '.....K.KKK.....',
  '.....KKKWWK....',
  '.....KKWWWW....',
  '.....KKKKWK....',
  '.....KKWWKW....',
];
/** The cape, the robe and the legs of Mack while Mack stands. */
const CLOTHES = [
  ...Array<string>(11).fill(''),
  '....R..........',
  '..RR...........',
  '..RR...........',
  '..RRR..........',
  '..RRRK.........',
  '..RRKK.........',
  '..RKK..........',
  '...KK..........',
  '...KK..........',
  '...K...K.......',
];
/** The cello with both arms and the bow, in front of the player. */
const HELD_CELLO = [
  '.ooo............',
  '.o#o............',
  '..oo............',
  '.K##K...........',
  '..KKo...........',
  '..KKo...........',
  '...KKo..........',
  '...KKo..........',
  '...KKo..........',
  '....KKo.........',
  '...KKKKoooo.....',
  '...K.ooKKoooKK..',
  '....fooKKooooKK.',
  '....foooKoooKKK#',
  '.....fooKKKKoo..',
  '......fKoooo....',
  '.....fooooooo...',
  '.....foKoooKoo..',
  '.....fooK##Koo..',
  '......fo##ooo...',
  '..........K.....',
];
/** Celia is not as tall, so the body of the cello has fewer rows, which keeps her face visible. */
const HELD_CELLOS: Record<Character, readonly string[]> = {
  mack: HELD_CELLO,
  celia: HELD_CELLO.filter((_, row) => row !== 12 && row !== 16),
};
/** How far the player lifts the cello in each picture of an animation, in pixels. */
const LIFTS: Record<Exclude<PlayerAnimation, 'sit'>, readonly number[]> = {
  idle: [0, 0],
  walk: [0, 1, 0, 0, 1, 0],
  jump: [1],
};
/** Left edge of the cello that stands behind a sitting player. */
const CELLO_BEHIND = 16;

/** Copies a sprite sheet of a character, and adds the cello. */
export function createHoldingTexture(
  scene: Phaser.Scene,
  character: Character,
  animation: PlayerAnimation,
  shade: CelloShade,
  { frameWidth, frameHeight }: { frameWidth: number; frameHeight: number },
): void {
  const source = scene.textures
    .get(playerTextureKey(character, animation, false))
    .getSourceImage() as HTMLImageElement;
  const key = playerTextureKey(`${character}Cello${shade}`, animation, false);
  const texture = scene.textures.createCanvas(key, source.width, source.height)!;
  const context = texture.getContext();
  const colors: Record<string, Color> = { K: [0, 0, 0], W: [255, 255, 255], R: CAPE_COLOR };
  for (const [name, color] of Object.entries(TENT_COLORS)) {
    colors[name] = shade === 'Side' ? color.side : color.topDown;
  }

  for (let index = 0; index < source.width / frameWidth; index++) {
    const start = index * frameWidth;
    const draw = (rows: readonly string[], left: number, top: number) =>
      rows.forEach((row, y) =>
        [...row].forEach((pixel, x) => {
          if (pixel in colors) {
            context.fillStyle = toCss(colors[pixel]);
            // The artwork faces left, so everything is mirrored.
            context.fillRect(start + frameWidth - 1 - left - x, top + y, 1, 1);
          }
        }),
      );
    const drawCharacter = () =>
      context.drawImage(source, start, 0, frameWidth, frameHeight, start, 0, frameWidth, frameHeight);

    if (animation === 'sit') {
      draw(CELLO, CELLO_BEHIND, frameHeight - CELLO.length);
      drawCharacter();
    } else {
      if (character === 'mack' && animation === 'idle') {
        draw(HEAD, LEFT, TOP + index);
        draw(CLOTHES, LEFT, TOP);
      } else {
        drawCharacter();
      }
      const cello = HELD_CELLOS[character];
      // The foot of the cello only stands on the ground while the player stands still.
      const rows = animation === 'idle' ? cello : cello.slice(0, -1);
      draw(rows, LEFT, frameHeight - cello.length - LIFTS[animation][index]);
    }
    texture.add(index, 0, start, 0, frameWidth, frameHeight);
  }
  texture.refresh();
}
