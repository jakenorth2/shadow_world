import * as Phaser from 'phaser';
import type { SnowSettings } from '../levels/worlds';
import { HEIGHT_FROM_ABOVE } from './drawMound';
import { SNOW_COLOR, toCss } from './palette';
import { Wind } from './wind';

/** Share of the flakes that fall far away, behind the scenery and the ground of the side view. */
const FAR_SHARE = 0.35;
/** How far the distant flakes move along with the camera: 1 is as far as the ground. */
const FAR_SCROLL = 0.4;
const FAR_ALPHA = 0.65;

/** Average speed of the fall without wind, in pixels per second. */
const FALL_SPEED = 19;
/** How much faster the flakes fall at wind 1: 1 is double speed. */
const WIND_FALL = 0.8;
/** Speed to the side at wind 1, in pixels per second. */
const WIND_SPEED = 95;
/** How quickly wind straightens the zigzag. At 2.5, half of the zigzag is left at wind 0.4. */
const WIND_STRAIGHTENS = 2.5;
/** How far a flake swings to each side without wind, in pixels. */
const SWING = { min: 5, max: 13 };
/** Time for one swing to both sides, in seconds. */
const SWING_TIME = { min: 2.4, max: 4.4 };
/** How much a flake slows down at the turns of the zigzag, and speeds up in between, from 0 to 1. */
const GLIDE = 0.65;

/** How quickly the flakes follow a change of the wind, from slow to quick, per second. */
const WIND_RESPONSE = { min: 1.2, max: 3.5 };

/** How much the times with and without snow differ from the average: 0.2 is up to 20 percent. */
const WEATHER_VARIATION = 0.2;
/** Time in which all the flakes come back after the snow has started again, in seconds. */
const RETURN_TIME = 9;

/** How long a flake lies on the ground before the flake has melted, in seconds. */
const MELT_TIME = 1.6;
/** Distance that a flake falls while the flake appears in the view from above, in pixels. */
const APPEAR_DISTANCE = 40;
/** Depth at which a flake has disappeared in a pit, in pixels. */
const PIT_DEPTH = 48;
/** Room beside the window, so that flakes come and go out of sight, in pixels. */
const MARGIN = 20;

/** The shapes of the flakes, from small to large, with their share of the flakes that are near. */
const SHAPES = [
  { key: 'snow-small', rows: ['#'], share: 0.45 },
  { key: 'snow-medium', rows: ['##', '##'], share: 0.4 },
  { key: 'snow-large', rows: ['.#.', '###', '.#.'], share: 0.15 },
];

interface Flake {
  image: Phaser.GameObjects.Image;
  isFar: boolean;
  /** Place on the map, without the zigzag. For distant flakes, the place in the window. */
  x: number;
  /** Where the flake lands on the top-down map. */
  floorY: number;
  /** Height above the ground, in side-view pixels. */
  height: number;
  /** Compared to the average flake. */
  speed: number;
  swing: number;
  swingTime: number;
  /** The wind that the flake feels. A gust does not reach all the flakes at the same moment. */
  wind: number;
  windResponse: number;
  /** Where the flake is in the zigzag, in radians. */
  phase: number;
  /** Time until a flake that is away falls again, once the snow has started, in seconds. */
  away?: number;
  /** Time since the landing, in seconds, or undefined in the air. */
  landed?: number;
}

/** What the snow needs to know about the scene at the moment. */
export interface SnowView {
  /** Camera tilt from 0 (side) to 1 (top-down). */
  tilt: number;
  scrollX: number;
  /** Top edge of the part of the map that the top-down view shows, or will show. */
  floorTop: number;
  /** Where the ground of the side view is on the map. */
  groundY: number;
  /** Whether a flake that comes down at this place falls into a pit. */
  isOverPit: (x: number, floorY: number) => boolean;
}

// The snow is only decoration, so these numbers do not come from the seed of the map.
const between = (min: number, max: number) => min + Math.random() * (max - min);

/** Moves a value into the range from `start` up to `start + size`. */
const wrap = (value: number, start: number, size: number) =>
  start + ((((value - start) % size) + size) % size);

/** Falling snow. Without wind, the flakes sink in a slow zigzag. Wind carries them off to the side. */
export class Snow {
  private flakes: Flake[];
  private readonly wind: Wind;
  private isSnowing = true;
  /** Time until the snow stops or starts, in seconds. */
  private untilChange: number;
  /** Height at which the flakes start, just above the window of the side view. */
  private readonly startHeight: number;
  /** Height of the part of the map that has flakes. Some land below the window, but fall inside. */
  private readonly floorHeight: number;

  constructor(
    scene: Phaser.Scene,
    private readonly settings: SnowSettings,
    private readonly size: { width: number; height: number; ground: number },
    private readonly depths: { far: number; near: number; landed: number },
  ) {
    this.wind = new Wind(settings);
    this.untilChange = this.weatherTime();
    this.startHeight = size.ground + 6;
    this.floorHeight = size.height + this.startHeight * HEIGHT_FROM_ABOVE;
    for (const { key, rows } of SHAPES) {
      if (!scene.textures.exists(key)) {
        const texture = scene.textures.createCanvas(key, rows.length, rows.length)!;
        const context = texture.getContext();
        context.fillStyle = toCss(SNOW_COLOR);
        rows.forEach((row, y) =>
          [...row].forEach((pixel, x) => pixel === '#' && context.fillRect(x, y, 1, 1)),
        );
        texture.refresh();
      }
    }
    this.flakes = Array.from({ length: Math.max(0, Math.round(settings.flakes)) }, (_, index) => {
      // Spread the distant flakes evenly over the list, so that their share is always right.
      const isFar = Math.floor((index + 1) * FAR_SHARE) > Math.floor(index * FAR_SHARE);
      let shape = 0;
      for (let rest = Math.random() - SHAPES[0].share; !isFar && rest > 0; ) {
        shape = Math.min(shape + 1, SHAPES.length - 1);
        rest -= SHAPES[shape].share;
      }
      return {
        image: scene.add
          .image(0, 0, SHAPES[shape].key)
          .setOrigin(0, 1)
          .setScrollFactor(isFar ? 0 : 1),
        isFar,
        x: Math.random() * (size.width + 2 * MARGIN),
        floorY: Math.random() * this.floorHeight,
        // The snow is already falling when the game starts.
        height: Math.random() * (isFar ? size.height : this.startHeight),
        // Large flakes look nearer, so they fall faster.
        speed: (isFar ? 0.6 : 0.85 + 0.2 * shape) * between(0.8, 1.2),
        swing: between(SWING.min, SWING.max) * (isFar ? 0.6 : 1),
        swingTime: between(SWING_TIME.min, SWING_TIME.max),
        wind: this.wind.strength,
        windResponse: between(WIND_RESPONSE.min, WIND_RESPONSE.max),
        phase: Math.random() * 2 * Math.PI,
      };
    });
  }

  /** How long the snow falls, or stays away, from now on. */
  private weatherTime(): number {
    const { snowTime, clearTime } = this.settings;
    const variation = between(1 - WEATHER_VARIATION, 1 + WEATHER_VARIATION);
    return (this.isSnowing ? snowTime : clearTime) * variation;
  }

  update(delta: number, view: SnowView): void {
    // After a pause, the snow goes on where the snow was.
    const seconds = Math.min(delta, 0.1);
    this.wind.update(seconds);
    this.untilChange -= seconds;
    if (this.untilChange <= 0) {
      this.isSnowing = !this.isSnowing;
      this.untilChange = this.weatherTime();
    }

    for (const flake of this.flakes) {
      flake.wind += (this.wind.strength - flake.wind) * Math.min(1, flake.windResponse * seconds);
      const force = Math.abs(flake.wind);
      // From 1 without wind to almost 0 in a storm.
      const calm = 1 / (1 + (WIND_STRAIGHTENS * force) ** 2);
      if (flake.away !== undefined) {
        flake.away -= this.isSnowing ? seconds : 0;
        if (flake.away > 0) {
          continue;
        }
        this.restart(flake, view);
      }
      if (flake.landed !== undefined) {
        flake.landed += seconds;
        if (flake.landed >= MELT_TIME) {
          this.restart(flake, view);
        }
      } else {
        flake.phase += (seconds * 2 * Math.PI) / flake.swingTime;
        flake.x += flake.wind * WIND_SPEED * flake.speed * seconds;
        // A flake almost stops at each turn, and glides down between the turns.
        const glide = 1 + GLIDE * calm * Math.cos(2 * flake.phase);
        flake.height -= FALL_SPEED * flake.speed * (1 + WIND_FALL * force) * glide * seconds;
      }
      if (flake.away !== undefined) {
        continue;
      }
      if (flake.isFar) {
        this.showFar(flake, calm, view);
      } else {
        this.showNear(flake, calm, view);
      }
    }
  }

  /** Sends a flake back to the sky at a new place. While no snow falls, the flake stays away. */
  private restart(flake: Flake, { scrollX, floorTop }: SnowView): void {
    flake.landed = undefined;
    flake.away = this.isSnowing ? undefined : Math.random() * RETURN_TIME;
    flake.image.setVisible(this.isSnowing);
    flake.height = flake.isFar ? this.size.height + 6 : this.startHeight;
    flake.x = (flake.isFar ? 0 : scrollX) - MARGIN + Math.random() * (this.size.width + 2 * MARGIN);
    flake.floorY = floorTop + Math.random() * this.floorHeight;
  }

  /** Distance to the side because of the zigzag: almost straight lines with soft turns. */
  private swingOf({ phase, swing }: Flake, calm: number): number {
    const straight = Math.asin(Math.sin(phase)) / (Math.PI / 2);
    return swing * calm * (0.6 * straight + 0.4 * Math.sin(phase));
  }

  /** Distant flakes belong to the background, and leave the window together with the background. */
  private showFar(flake: Flake, calm: number, view: SnowView): void {
    if (flake.height < 0) {
      this.restart(flake, view);
      if (flake.away !== undefined) {
        return;
      }
    }
    const { width, height } = this.size;
    const x = wrap(flake.x - view.scrollX * FAR_SCROLL, -MARGIN, width + 2 * MARGIN);
    flake.image
      .setPosition(
        Math.round(x + this.swingOf(flake, calm)),
        Math.round(height - flake.height - 1.2 * height * view.tilt),
      )
      .setAlpha(FAR_ALPHA)
      .setDepth(this.depths.far)
      .setVisible(view.tilt < 1);
  }

  private showNear(flake: Flake, calm: number, view: SnowView): void {
    const { tilt, scrollX, floorTop, groundY } = view;
    // Keep the flakes around the window while the camera moves.
    flake.x = wrap(flake.x, scrollX - MARGIN, this.size.width + 2 * MARGIN);
    flake.floorY = wrap(flake.floorY, floorTop, this.floorHeight);
    const x = flake.x + this.swingOf(flake, calm);
    let alpha = 1;
    if (flake.landed !== undefined) {
      alpha = 1 - flake.landed / MELT_TIME;
    } else if (flake.height <= 0) {
      if (!view.isOverPit(x, flake.floorY)) {
        flake.height = 0;
        flake.landed = 0;
      } else if (flake.height < -PIT_DEPTH) {
        this.restart(flake, view);
      } else {
        alpha = 1 + flake.height / PIT_DEPTH;
      }
    }
    // From above, the sky is not in sight, so the flakes appear softly in the air.
    const appeared = Math.min(1, (this.startHeight - flake.height) / APPEAR_DISTANCE);
    const isOnFloor = flake.landed !== undefined && tilt > 0;
    flake.image
      .setPosition(
        Math.round(x),
        Math.round(
          Phaser.Math.Linear(groundY, flake.floorY, tilt) -
            flake.height * Phaser.Math.Linear(1, HEIGHT_FROM_ABOVE, tilt),
        ),
      )
      .setAlpha(alpha * Phaser.Math.Linear(1, appeared, tilt))
      // On the floor, everything that stands there is in front of the flake.
      .setDepth(isOnFloor ? this.depths.landed : this.depths.near);
  }
}
