import * as Phaser from 'phaser';
import { FIRE_COLOR, SCENERY_COLORS, type Color } from './palette';
import { crumble } from './shadows';

/**
 * Logs and stones of the bonfire, drawn in the colors of the scenery: `#` is dark, `o` is lighter,
 * `l` is the lightest, and `e` is a glowing ember.
 */
const LOGS = [
  '...............oll..................',
  '................o##oll..............',
  '.............oll.o###...............',
  '..............o##oo##...............',
  '...............o##.o##..............',
  '..............o####.o##.............',
  '.............o##.ol#..o##...........',
  '............o##..oe##..o##..........',
  '...........o##...o#o##..o##.........',
  '..........o##....oe.o##..o##........',
  '........o##......o#..o##..o##.......',
  '......loooooooooooooooooooooool.....',
  '......llo###e##e##lo####e#####l.lo#.',
  '.loo#.oooo#......oooo#.loo#....oooo#',
  'ooooo######.loo#.#####ooooo#.l######',
  '######.###.ooooo#.###.######ooo####.',
  '.####.......####.......####..##.....',
];
const LOG_COLORS: Record<string, Color> = {
  '#': SCENERY_COLORS[0].art,
  o: SCENERY_COLORS[1].art,
  l: SCENERY_COLORS[2].art,
  e: FIRE_COLOR,
};

/** Colors of the flame from the edge to the middle, from the sunset in the side view. */
const FLAME_COLORS = ['#b85f30', '#da8b3d', '#f4d873', '#f8efb0'];
const FLAME = { width: 32, height: 36, frames: 16, frameRate: 12 };
/** Average size of the blocks that the flame is made of, in pixels. At 1.5, sizes 1 and 2 alternate. */
const BLOCK = 1.5;
/** How far above the ground the flame starts, in pixels. */
const FLAME_FOOT = 5;
/** Tongues of the flame. `beat` is a whole number, so that the animation repeats without a jump. */
const TONGUES = [
  { x: 0, width: 8.5, height: 22, beat: 2, start: 0 },
  { x: -5, width: 5, height: 14, beat: 3, start: 2.1 },
  { x: 5.5, width: 5, height: 16, beat: 3, start: 4.4 },
];
const SPARKS = [
  { x: -4, start: 0.1 },
  { x: 3, start: 0.45 },
  { x: 7, start: 0.75 },
];

/** Radius of the light around the flame and on the ground, in pixels. */
const HALO = { x: 50, y: 50 };
const GROUND_LIGHT = { x: 105, y: 52 };
/** Brightness of the rings of light, from the outside to the middle. */
const LIGHT_RINGS = [0.05, 0.1, 0.16, 0.23];
const LIGHT_FRAMES = [0, 1, 2, 1, 0, 2, 1, 2];

/** Draws the logs into the picture that holds all the scenery. */
export function drawLogs(context: CanvasRenderingContext2D, left: number, top: number): void {
  LOGS.forEach((row, y) => {
    [...row].forEach((pixel, x) => {
      if (pixel in LOG_COLORS) {
        context.fillStyle = `rgb(${LOG_COLORS[pixel].join(', ')})`;
        context.fillRect(left + x, top + y, 1, 1);
      }
    });
  });
}

/** Draws one picture of the flame. `turn` goes from 0 to 1 during the animation. */
function drawFlame(context: CanvasRenderingContext2D, left: number, turn: number): void {
  const angle = turn * 2 * Math.PI;
  const middle = FLAME.width / 2;
  for (let row = 0; row < FLAME.height / BLOCK; row++) {
    const y = Math.floor(row * BLOCK);
    const blockHeight = Math.floor((row + 1) * BLOCK) - y;
    const up = FLAME.height - blockHeight - y;
    for (let column = 0; column < FLAME.width / BLOCK; column++) {
      const x = Math.floor(column * BLOCK);
      const blockWidth = Math.min(Math.floor((column + 1) * BLOCK), FLAME.width) - x;
      let heat = 0;
      for (const tongue of TONGUES) {
        const flicker = Math.sin(angle * tongue.beat + tongue.start);
        const share = up / (tongue.height * (1 + 0.16 * flicker));
        if (share >= 1) {
          continue;
        }
        // The flame is widest a little above the logs, and waves more towards the tip.
        const width = tongue.width * Math.min(1, 0.7 + 1.6 * share) * (1 - share) ** 0.7;
        const wave =
          3.2 * share * Math.sin(up / 4.5 - angle * 2 + tongue.start) +
          1.2 * share * Math.sin(up / 2.2 - angle * 3);
        const distance = Math.abs(x + blockWidth / 2 - middle - tongue.x * (1 - 0.6 * share) - wave) / width;
        heat = Math.max(heat, (1 - distance) * (1 - 0.55 * share));
      }
      if (heat > 0) {
        const step = Math.min(FLAME_COLORS.length - 1, Math.floor(heat * 1.25 * FLAME_COLORS.length));
        context.fillStyle = FLAME_COLORS[step];
        context.fillRect(left + x, y, blockWidth, blockHeight);
      }
    }
  }
  for (const spark of SPARKS) {
    const age = (turn + spark.start) % 1;
    const x = Math.round(middle + spark.x + 2 * Math.sin(age * 9 + spark.x));
    context.fillStyle = age < 0.5 ? FLAME_COLORS[2] : FLAME_COLORS[1];
    context.fillRect(left + x, Math.round((1 - age) * (FLAME.height - 14)), 1, 1);
  }
}

/** Draws rings of light that fall apart into specks at the edge. `flicker` makes the light bigger. */
function drawLight(
  context: CanvasRenderingContext2D,
  left: number,
  radius: { x: number; y: number },
  flicker: number,
): void {
  for (let y = 0; y < 2 * radius.y; y++) {
    for (let x = 0; x < 2 * radius.x; x++) {
      const dx = (x + 0.5) / radius.x - 1;
      const dy = (y + 0.5) / radius.y - 1;
      const closeness = 1 - Math.hypot(dx, dy) / (0.93 + 0.035 * flicker);
      const ring = Math.floor(closeness * LIGHT_RINGS.length + 0.7 * (crumble(x, y) - 0.5));
      if (closeness > 0 && ring >= 0) {
        const alpha = LIGHT_RINGS[Math.min(ring, LIGHT_RINGS.length - 1)];
        context.fillStyle = `rgba(${FIRE_COLOR.join(', ')}, ${alpha})`;
        context.fillRect(left + x, y, 1, 1);
      }
    }
  }
}

/** The moving parts of the bonfire: the flame, the light around it, and the light on the ground. */
export class Fire {
  private flame: Phaser.GameObjects.Sprite;
  private halo: Phaser.GameObjects.Sprite;
  private groundLight: Phaser.GameObjects.Sprite;

  constructor(scene: Phaser.Scene, groundDepth: number) {
    const add = (
      key: string,
      size: { width: number; height: number },
      frames: number[],
      frameRate: number,
      draw: (context: CanvasRenderingContext2D, left: number, frame: number) => void,
    ) => {
      const count = Math.max(...frames) + 1;
      if (!scene.textures.exists(key)) {
        const texture = scene.textures.createCanvas(key, size.width * count, size.height)!;
        for (let frame = 0; frame < count; frame++) {
          draw(texture.getContext(), frame * size.width, frame);
          texture.add(frame, 0, frame * size.width, 0, size.width, size.height);
        }
        texture.refresh();
      }
      if (!scene.anims.exists(key)) {
        scene.anims.create({
          key,
          frames: frames.map((frame) => ({ key, frame })),
          frameRate,
          repeat: -1,
        });
      }
      return scene.add.sprite(0, 0, key, 0).play(key);
    };
    const addLight = (key: string, radius: { x: number; y: number }) =>
      add(key, { width: 2 * radius.x, height: 2 * radius.y }, LIGHT_FRAMES, 9, (context, left, frame) =>
        drawLight(context, left, radius, frame),
      ).setBlendMode(Phaser.BlendModes.ADD);

    this.groundLight = addLight('fire-ground', GROUND_LIGHT).setDepth(groundDepth);
    this.halo = addLight('fire-halo', HALO);
    this.flame = add(
      'fire-flame',
      FLAME,
      Array.from({ length: FLAME.frames }, (_, frame) => frame),
      FLAME.frameRate,
      (context, left, frame) => drawFlame(context, left, frame / FLAME.frames),
    ).setOrigin(0.5, 1);
  }

  destroy(): void {
    for (const sprite of [this.flame, this.halo, this.groundLight]) {
      sprite.destroy();
    }
  }

  /**
   * Moves the fire along with the logs, and fades the fire with the logs. The light only falls on the
   * ground when seen from above.
   */
  follow(logs: Phaser.GameObjects.Image, tilt: number): void {
    const x = logs.x + (logs.width * logs.scaleX) / 2;
    this.flame
      .setPosition(x, logs.y - FLAME_FOOT * logs.scaleY)
      .setScale(logs.scaleX)
      .setDepth(logs.depth - 0.0001)
      .setAlpha(logs.alpha)
      .setVisible(logs.visible);
    this.halo
      .setPosition(x, logs.y - 18 * logs.scaleY)
      .setScale(logs.scaleX)
      .setDepth(logs.depth - 0.0002)
      .setAlpha(logs.alpha)
      .setVisible(logs.visible);
    this.groundLight
      .setPosition(x, logs.y - 3)
      .setScale(logs.scaleX, logs.scaleY * tilt)
      .setAlpha(Math.min(logs.alpha, tilt))
      .setVisible(logs.visible && tilt > 0);
  }
}
