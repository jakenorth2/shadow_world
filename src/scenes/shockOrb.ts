import type * as Phaser from 'phaser';
import { createRandom } from '../levels/random';
import { ORB_COLORS, type Color } from './palette';
import { crumble } from './shadows';

/** Radius of the orb. The width is about 260% of the height of a character, who is 17 pixels tall. */
const RADIUS = 22;
/** Size of one picture, with room for the sparks outside the orb. */
const SIZE = 64;
const FRAME_RATE = 24;
/**
 * The pictures of the orb. `fill` is how solid the inside is, `rim` is how much of the edge is
 * left, `sparks` is the number of sparks around the edge, and `flares` is the number of arches.
 */
const FRAMES = [
  { radius: 16, fill: 0.85, rim: 1, sparks: 0, flares: 0 },
  { radius: RADIUS, fill: 0.65, rim: 1, sparks: 4, flares: 3 },
  { radius: RADIUS, fill: 0.65, rim: 1, sparks: 4, flares: 3 },
  ...Array.from({ length: 7 }, () => ({ radius: RADIUS, fill: 0.45, rim: 1, sparks: 3, flares: 3 })),
  { radius: RADIUS, fill: 0.45, rim: 1, sparks: 2, flares: 3 },
  { radius: RADIUS, fill: 0.3, rim: 0.65, sparks: 2, flares: 3 },
  { radius: RADIUS, fill: 0.3, rim: 0.65, sparks: 1, flares: 2 },
  { radius: RADIUS, fill: 0.15, rim: 0.3, sparks: 1, flares: 0 },
];
/** The sparks jump to another place after this many pictures. */
const SPARK_FRAMES = 2;
/**
 * The arches leap from the edge and land farther along the edge, again and again. `start` is in
 * radians, `turn` is the direction, `span` is the length of a leap in radians, and `height` is how
 * far an arch reaches outside the edge.
 */
const FLARES = [
  { start: -2.5, turn: 1, span: 0.35, height: 4, delay: 0 },
  { start: 0.9, turn: -1, span: 0.65, height: 6, delay: 1 },
  { start: 1.7, turn: 1, span: 0.7, height: 5, delay: 3 },
];
/** The part of an arch that is there in each picture of a leap, and how high the arch is. */
const LEAP = [
  { from: 0, to: 0.45, height: 0.7 },
  { from: 0, to: 0.8, height: 0.9 },
  { from: 0, to: 1, height: 1 },
  { from: 0.45, to: 1, height: 0.9 },
];
/** The corners of a spark: how far along the edge, in radians, and how far outside the edge. */
const SPARK = [
  { along: 0, out: -1 },
  { along: 0.06, out: 2 },
  { along: 0.12, out: 1 },
  { along: 0.2, out: 4 },
];
const KEY = 'shock-orb';

interface Area {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

function drawOrb(context: CanvasRenderingContext2D, left: number, index: number): void {
  const { radius, fill, rim, sparks, flares } = FRAMES[index];
  const random = createRandom(`${KEY}-${Math.floor(index / SPARK_FRAMES)}`);
  const middle = SIZE / 2;
  const plot = (x: number, y: number, color: Color, alpha = 1) => {
    context.clearRect(left + x, y, 1, 1);
    context.fillStyle = `rgba(${color.join(', ')}, ${alpha})`;
    context.fillRect(left + x, y, 1, 1);
  };
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const distance = Math.hypot(x + 0.5 - middle, y + 0.5 - middle);
      if (distance > radius) {
        continue;
      }
      if (distance > radius - 1 && crumble(x, y) < rim) {
        plot(x, y, ORB_COLORS.edge);
      } else {
        plot(x, y, ORB_COLORS.inside, fill);
      }
    }
  }
  for (let spark = 0; spark < sparks; spark++) {
    const start = ((spark + 0.7 * random()) / sparks) * 2 * Math.PI;
    const turn = random() < 0.5 ? -1 : 1;
    const corners = SPARK.map(({ along, out }) => ({
      x: middle + Math.cos(start + turn * along) * (radius + out),
      y: middle + Math.sin(start + turn * along) * (radius + out),
    }));
    for (let corner = 1; corner < corners.length; corner++) {
      const from = corners[corner - 1];
      const to = corners[corner];
      const steps = Math.ceil(Math.max(Math.abs(to.x - from.x), Math.abs(to.y - from.y)));
      for (let step = 0; step <= steps; step++) {
        const share = step / steps;
        plot(
          Math.floor(from.x + (to.x - from.x) * share),
          Math.floor(from.y + (to.y - from.y) * share),
          ORB_COLORS.spark,
        );
      }
    }
  }
  for (const { start, turn, span, height, delay } of FLARES.slice(0, flares)) {
    const time = index - 1 + delay;
    const leap = LEAP[time % LEAP.length];
    const foot = start + turn * span * Math.floor(time / LEAP.length);
    for (let share = leap.from; share <= leap.to; share += 0.01) {
      const angle = foot + turn * span * share;
      const reach = radius - 0.5 + height * leap.height * Math.sin(Math.PI * share);
      plot(
        Math.floor(middle + Math.cos(angle) * reach),
        Math.floor(middle + Math.sin(angle) * reach),
        ORB_COLORS.spark,
      );
    }
  }
}

/** A ball of electricity around a player for a moment, directly in front of the picture of the player. */
export class ShockOrb {
  private readonly image: Phaser.GameObjects.Sprite;

  constructor(scene: Phaser.Scene) {
    if (!scene.textures.exists(KEY)) {
      const texture = scene.textures.createCanvas(KEY, SIZE * FRAMES.length, SIZE)!;
      FRAMES.forEach((_, index) => {
        drawOrb(texture.getContext(), index * SIZE, index);
        texture.add(index, 0, index * SIZE, 0, SIZE, SIZE);
      });
      texture.refresh();
    }
    if (!scene.anims.exists(KEY)) {
      scene.anims.create({
        key: KEY,
        frames: FRAMES.map((_, frame) => ({ key: KEY, frame })),
        frameRate: FRAME_RATE,
      });
    }
    this.image = scene.add.sprite(0, 0, KEY, 0).setVisible(false);
  }

  get isActive(): boolean {
    return this.image.anims.isPlaying;
  }

  /** Starts the orb. Returns false while the last orb is still there. */
  cast(): boolean {
    if (this.isActive) {
      return false;
    }
    this.image.play(KEY);
    return true;
  }

  /** Keeps the orb around the middle of a player, or hides the orb when the time is up. */
  follow(x: number, y: number, scale: number, alpha: number, depth: number): void {
    this.image.setVisible(this.isActive).setPosition(x, y).setScale(scale).setAlpha(alpha).setDepth(depth);
  }

  /** Whether the orb is there and touches an area on the screen. */
  touches({ left, right, top, bottom }: Area): boolean {
    const { x, y, scale, visible, alpha } = this.image;
    const dx = x - Math.min(Math.max(x, left), right);
    const dy = y - Math.min(Math.max(y, top), bottom);
    return visible && alpha > 0.5 && Math.hypot(dx, dy) <= RADIUS * scale;
  }
}
