import * as Phaser from 'phaser';
import type { FireflySettings } from '../levels/worlds';
import { HEIGHT_FROM_ABOVE } from './drawMound';
import { FIREFLY_COLOR, toCss } from './palette';
import type { SnowView } from './snow';

/** Heights above the ground at which the fireflies hover, in side-view pixels. */
const HOVER = { min: 8, max: 95 };
/** How far a firefly strays from its place, in pixels, and the time for one round, in seconds. */
const STRAY = { x: 26, y: 11 };
const STRAY_TIME = { min: 7, max: 15 };
/** Speed at which the place of a firefly drifts to the side, in pixels per second. */
const DRIFT = 5;
/** Time from one glow to the next, in seconds. */
const GLOW_TIME = { min: 2.5, max: 6 };
/** Share of that time in which the firefly glows. */
const GLOW_SHARE = 0.6;
/** Share of the fireflies that stay behind the scenery in the side view. */
const BEHIND_SHARE = 0.4;
/** Room beside the window, so that fireflies come and go out of sight, in pixels. */
const MARGIN = 40;
/** Rings of light around a firefly, from the outside to the middle: radius in pixels, and alpha. */
const HALO = [
  { radius: 6, alpha: 0.1 },
  { radius: 4, alpha: 0.14 },
  { radius: 2, alpha: 0.3 },
];

interface Firefly {
  body: Phaser.GameObjects.Image;
  halo: Phaser.GameObjects.Image;
  isBehind: boolean;
  /** Middle of the area in which the firefly strays, on the map. */
  x: number;
  floorY: number;
  height: number;
  drift: number;
  strayTime: number;
  glowTime: number;
  /** Own time of the firefly, in seconds, so that no two do the same thing at once. */
  time: number;
}

// The fireflies are only decoration, so these numbers do not come from the seed of the map.
const between = (min: number, max: number) => min + Math.random() * (max - min);

/** Fireflies that wander slowly above the ground, and light up and go out one by one. */
export class Fireflies {
  private readonly fireflies: Firefly[];
  /** Height of the part of the map that has fireflies. Some hover into the window from below. */
  private readonly floorHeight: number;

  constructor(
    scene: Phaser.Scene,
    settings: FireflySettings,
    private readonly size: { width: number; height: number },
    private readonly depths: { behind: number; near: number },
  ) {
    this.floorHeight = size.height + 2 * MARGIN + HOVER.max * HEIGHT_FROM_ABOVE;
    createTextures(scene);
    this.fireflies = Array.from({ length: settings.count }, (_, index) => ({
      halo: scene.add.image(0, 0, 'firefly-halo').setBlendMode(Phaser.BlendModes.ADD),
      body: scene.add.image(0, 0, 'firefly').setOrigin(0),
      isBehind: index < settings.count * BEHIND_SHARE,
      x: Math.random() * (size.width + 2 * MARGIN),
      floorY: Math.random() * this.floorHeight,
      height: between(HOVER.min, HOVER.max),
      drift: between(-DRIFT, DRIFT),
      strayTime: between(STRAY_TIME.min, STRAY_TIME.max),
      glowTime: between(GLOW_TIME.min, GLOW_TIME.max),
      time: Math.random() * 100,
    }));
  }

  update(delta: number, { tilt, scrollX, floorTop, groundY }: SnowView): void {
    const seconds = Math.min(delta, 0.1);
    for (const firefly of this.fireflies) {
      firefly.time += seconds;
      // Keep the fireflies around the window while the camera moves.
      firefly.x = Phaser.Math.Wrap(
        firefly.x + firefly.drift * seconds,
        scrollX - MARGIN,
        scrollX + this.size.width + MARGIN,
      );
      firefly.floorY = Phaser.Math.Wrap(
        firefly.floorY,
        floorTop - MARGIN,
        floorTop - MARGIN + this.floorHeight,
      );
      const { body, halo, time, strayTime, glowTime, isBehind } = firefly;
      const angle = (time / strayTime) * 2 * Math.PI;
      // Two waves of different lengths, so the path is not a plain circle.
      const x = firefly.x + STRAY.x * (0.7 * Math.sin(angle) + 0.3 * Math.sin(2.7 * angle));
      const height = firefly.height + STRAY.y * (0.6 * Math.cos(1.6 * angle) + 0.4 * Math.sin(3.1 * angle));
      const left = Math.round(x);
      const top = Math.round(
        Phaser.Math.Linear(groundY, firefly.floorY, tilt) -
          Math.max(3, height) * Phaser.Math.Linear(1, HEIGHT_FROM_ABOVE, tilt),
      );
      const share = (time % glowTime) / glowTime / GLOW_SHARE;
      const glow = share < 1 ? Math.sin(share * Math.PI) : 0;
      const depth = isBehind && tilt < 1 ? this.depths.behind : this.depths.near;
      halo.setPosition(left + 1, top + 1).setAlpha(glow).setDepth(depth).setVisible(glow > 0);
      body
        .setPosition(left, top)
        .setAlpha(Math.min(1, 1.6 * glow))
        .setDepth(depth)
        .setVisible(glow > 0);
    }
  }
}

function createTextures(scene: Phaser.Scene): void {
  if (scene.textures.exists('firefly')) {
    return;
  }
  const body = scene.textures.createCanvas('firefly', 2, 2)!;
  body.getContext().fillStyle = toCss(FIREFLY_COLOR);
  body.getContext().fillRect(0, 0, 2, 2);
  body.refresh();

  const middle = HALO[0].radius;
  const halo = scene.textures.createCanvas('firefly-halo', 2 * middle, 2 * middle)!;
  const context = halo.getContext();
  for (let y = 0; y < 2 * middle; y++) {
    for (let x = 0; x < 2 * middle; x++) {
      const distance = Math.hypot(x + 0.5 - middle, y + 0.5 - middle);
      const ring = HALO.filter(({ radius }) => distance < radius).pop();
      if (ring) {
        context.fillStyle = `rgba(${FIREFLY_COLOR.join(', ')}, ${ring.alpha})`;
        context.fillRect(x, y, 1, 1);
      }
    }
  }
  halo.refresh();
}
