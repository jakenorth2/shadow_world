import * as Phaser from 'phaser';
import type { GiantSettings } from '../levels/worlds';
import { GIANT_COLORS, toCss } from './palette';

/** Size of the picture, in pixels. The giant looks to the right, and `ground` is below the hands. */
const PICTURE = { width: 236, height: 128, ground: 118 };
/** Where the ground below the giant is in the window. The mountains in front hide the ground. */
const GROUND_Y = 105;
/** The picture is drawn again this often while the giant crawls, in milliseconds. */
const REDRAW_TIME = 100;

/** The valley between two high peaks in the layer in front, and how far the giant crawls, in pixels. */
const VALLEY = { middle: 128, reach: 150 };
/** How deep the giant is behind the mountain at both ends of the way, in pixels. */
const SINK = 96;
/** Share of the way on which the giant climbs up, and climbs down again. */
const CLIMB_SHARE = 0.2;

/** Distance that the body moves while both arms pull once, in pixels. */
const STRIDE = 76;
/** Share of the time that a hand or a foot holds on to the ground. */
const HOLD = 0.68;
/** How unevenly the body moves: 0 is even, and at 1 the giant stops between two pulls. */
const HEAVE = 0.75;

/** Joints in the picture, compared to the middle between shoulders and hips on the ground. */
const SHOULDER = { x: 30, y: -48 };
const HIP = { x: -54, y: -40 };
/** `front` is where the hand or foot takes hold, compared to the joint. `lift` is how high it swings. */
const ARM = { upper: 40, lower: 42, front: 58, lift: 20, bend: -1 };
const LEG = { upper: 36, lower: 36, front: 30, lift: 8, bend: 1 };

/** The skull: `B` is bone, `s` is bone in the shade, and `d` is a dark opening. */
const SKULL = [
  '........BBBBBBBBBB............',
  '......BBBBBBBBBBBBBB..........',
  '....BBBBBBBBBBBBBBBBBB........',
  '...BBBBBBBBBBBBBBBBBBBB.......',
  '..BBBBBBBBBBBBBBBBBBBBBB......',
  '..BBBBBBBBBBBBBBBBBBBBBBB.....',
  '.sBBBBBBBBBBBBBBBBBBBBBBB.....',
  '.sBBBBBBBBBBBBddddBBBBddBB....',
  '.sBBBBBBBBBBBddddddBBddddB....',
  '.sBBBBBBBBBBBddddddBBddddB....',
  '.ssBBBBBBBBBBddddddBBddddB....',
  '.ssBBBBBBBBBBBddddBBBBddBB....',
  '..ssBBBBBBBBBBBBBBBBdBBBBB....',
  '..sssBBBBBBBBBBBBBBdddBBB.....',
  '...sssssBBBBBBBBBBBdddBBB.....',
  '.....ssssssBBBBBBBBBBBBBB.....',
  '.........ssBBBBBBBBBBBBB......',
  '..........sBBdBBdBBdBBdB......',
  '..........sBBdBBdBBdBBdB......',
];
const JAW = [
  '.......ss.....................',
  '.......sssBdBBdBBdBBdBB.......',
  '........ssBBBBBBBBBBBBB.......',
  '.........ssBBBBBBBBBBB........',
  '...........sssBBBBBB..........',
];
/** Where the neck meets the skull, from the top left corner of the skull. */
const NECK = { x: 6, y: 14 };

interface Point {
  x: number;
  y: number;
}
type Shade = keyof typeof GIANT_COLORS;

const mix = (from: number, to: number, share: number) => from + (to - from) * share;
const smooth = (share: number) => share * share * (3 - 2 * share);

/** Distance that the body has moved after a number of strides. Each arm pulls once per stride. */
const bodyAt = (strides: number) =>
  STRIDE * (strides - (HEAVE * Math.sin(4 * Math.PI * strides)) / (4 * Math.PI));

/** The middle joint of an arm or a leg between two points. `bend` is the side that the joint is on. */
function findJoint(from: Point, to: Point, upper: number, lower: number, bend: number): Point {
  const distance = Math.min(Math.hypot(to.x - from.x, to.y - from.y), upper + lower - 0.5);
  const along = (distance ** 2 + upper ** 2 - lower ** 2) / (2 * distance);
  const aside = Math.sqrt(Math.max(0, upper ** 2 - along ** 2)) * bend;
  const angle = Math.atan2(to.y - from.y, to.x - from.x);
  return {
    x: from.x + Math.cos(angle) * along + Math.sin(angle) * aside,
    y: from.y + Math.sin(angle) * along - Math.cos(angle) * aside,
  };
}

/** Draws the giant after a number of strides. `body` is how far the picture itself has moved. */
function drawGiant(context: CanvasRenderingContext2D, strides: number, body: number): void {
  const { width, height, ground } = PICTURE;
  context.clearRect(0, 0, width, height);
  const middle = width / 2 - 8;

  const dot = (x: number, y: number, radius: number, shade: Shade) => {
    context.fillStyle = toCss(GIANT_COLORS[shade]);
    const size = Math.ceil(radius);
    for (let dx = -size; dx <= size; dx++) {
      for (let dy = -size; dy <= size; dy++) {
        if (Math.hypot(dx, dy) <= radius) {
          context.fillRect(Math.round(x) + dx, Math.round(y) + dy, 1, 1);
        }
      }
    }
  };
  const line = (from: Point, to: Point, radius: number, shade: Shade) => {
    const steps = Math.ceil(Math.hypot(to.x - from.x, to.y - from.y)) || 1;
    for (let step = 0; step <= steps; step++) {
      dot(mix(from.x, to.x, step / steps), mix(from.y, to.y, step / steps), radius, shade);
    }
  };
  /** A long bone with thick ends. */
  const bone = (from: Point, to: Point, radius: number, shade: Shade) => {
    line(from, to, radius, shade);
    dot(from.x, from.y, radius + 1.6, shade);
    dot(to.x, to.y, radius + 1.6, shade);
  };
  const drawRows = (rows: string[], left: number, top: number) =>
    rows.forEach((row, y) =>
      [...row].forEach((pixel, x) => {
        const shade = ({ B: 'bone', s: 'shade', d: 'hollow' } as Record<string, Shade>)[pixel];
        if (shade) {
          context.fillStyle = toCss(GIANT_COLORS[shade]);
          context.fillRect(Math.round(left) + x, Math.round(top) + y, 1, 1);
        }
      }),
    );

  // The body sinks a little between two pulls, and the shoulders and hips take turns.
  const heave = Math.cos(4 * Math.PI * strides);
  const roll = Math.sin(2 * Math.PI * strides);
  const shoulder = { x: middle + SHOULDER.x, y: ground + SHOULDER.y - 2 * heave };
  const hip = { x: middle + HIP.x, y: ground + HIP.y + 1.5 * heave };

  /** Where a hand or a foot is. While it holds on, it stays at one place on the mountain. */
  const reachOf = (joint: Point, limb: typeof ARM, offset: number): Point => {
    const turn = strides + offset;
    const cycle = turn - Math.floor(turn);
    const holdAt = Math.round(bodyAt(Math.floor(turn) - offset)) - body + joint.x + limb.front;
    if (cycle < HOLD) {
      return { x: holdAt, y: ground };
    }
    const share = (cycle - HOLD) / (1 - HOLD);
    return {
      x: mix(holdAt, holdAt + STRIDE, smooth(share)),
      y: ground - limb.lift * Math.sin(Math.PI * share),
    };
  };
  const drawArm = (offset: number, shade: Shade, side: number) => {
    const from = { x: shoulder.x + side, y: shoulder.y + side * 0.5 + roll * side * 0.4 };
    const hand = reachOf(from, ARM, offset);
    const elbow = findJoint(from, hand, ARM.upper, ARM.lower, ARM.bend);
    bone(from, elbow, 2.3, shade);
    // Two thin bones side by side.
    line(elbow, { x: hand.x - 2, y: hand.y - 3 }, 1, shade);
    line({ x: elbow.x + 3, y: elbow.y }, { x: hand.x + 2, y: hand.y - 3 }, 1, shade);
    dot(elbow.x + 1, elbow.y, 3.4, shade);
    dot(hand.x, hand.y - 2, 3, shade);
    for (const finger of [-2, 2, 6, 10]) {
      line({ x: hand.x + finger / 3, y: hand.y - 3 }, { x: hand.x + finger, y: hand.y + 5 }, 0.5, shade);
    }
  };
  const drawLeg = (offset: number, shade: Shade, side: number) => {
    const from = { x: hip.x + side, y: hip.y + 3 };
    const foot = reachOf(from, LEG, offset);
    const knee = findJoint(from, foot, LEG.upper, LEG.lower, LEG.bend);
    bone(from, knee, 2.4, shade);
    bone(knee, foot, 1.8, shade);
  };

  /** A point on the back, from the hips (0) to the shoulders (1). */
  const spineAt = (share: number): Point => ({
    x: mix(hip.x, shoulder.x, share),
    y: mix(hip.y, shoulder.y, share) - 13 * Math.sin(Math.PI * share),
  });
  const drawRibs = (shade: Shade, side: number) => {
    for (let index = 0; index < 8; index++) {
      const from = spineAt(0.42 + index * 0.075);
      const depth = 21 + 9 * Math.sin((Math.PI * (index + 2)) / 11);
      // The ribs bulge to the back, and curl to the front at the bottom.
      for (let step = 0; step <= 40; step++) {
        const angle = (step / 40) * Math.PI * 0.86;
        dot(
          from.x + side - 7 * Math.sin(angle) + (step / 40) ** 2 * 7,
          from.y + (depth * (1 - Math.cos(angle))) / 1.9,
          shade === 'bone' ? 0.9 : 0.5,
          shade,
        );
      }
    }
  };

  // The far side first.
  drawArm(0.5, 'shade', 7);
  drawLeg(0, 'shade', 6);
  drawRibs('shade', 4);

  // The back, with a spike on every bone, and the neck.
  const head = {
    x: shoulder.x + 24,
    y: shoulder.y - 9 + 1.5 * Math.sin(2 * Math.PI * strides + 1),
  };
  for (let index = 0; index <= 17; index++) {
    const { x, y } = spineAt(index / 17);
    line({ x, y }, { x: x - 2, y: y - 5 }, 0.5, 'shade');
    dot(x, y, 2.3, index % 2 === 0 ? 'bone' : 'shade');
  }
  for (let index = 0; index <= 5; index++) {
    const share = index / 5;
    dot(
      mix(shoulder.x, head.x, share),
      mix(shoulder.y, head.y, share) + 3 * Math.sin(Math.PI * share),
      2.2,
      index % 2 === 0 ? 'shade' : 'bone',
    );
  }

  // The hip bone, with an opening.
  for (const [radius, shade] of [[9, 'bone'], [4, 'shade']] as const) {
    dot(hip.x - 1, hip.y + 1, radius, shade);
  }

  // The mouth opens slowly while the giant pulls.
  const skull = { x: head.x - NECK.x, y: head.y - NECK.y };
  drawRows(JAW, skull.x, skull.y + SKULL.length - 1 + Math.round(1.5 + 1.5 * heave));
  drawRows(SKULL, skull.x, skull.y);

  // The near side, with the shoulder blade.
  drawRibs('bone', 0);
  drawLeg(0.5, 'bone', 0);
  for (let row = 0; row < 20; row++) {
    line(
      { x: shoulder.x - 6 - row * 0.5, y: shoulder.y - 5 + row },
      { x: shoulder.x + 3 - row * 0.55, y: shoulder.y - 5 + row },
      0.4,
      row > 14 ? 'shade' : 'bone',
    );
  }
  drawArm(0, 'bone', 0);
  drawOutline(context);
}

/** Puts a thin line around all the bones. */
function drawOutline(context: CanvasRenderingContext2D): void {
  const { width, height } = PICTURE;
  const { data } = context.getImageData(0, 0, width, height);
  const isBone = (x: number, y: number) =>
    x >= 0 && x < width && y >= 0 && y < height && data[(y * width + x) * 4 + 3] > 0;
  context.fillStyle = toCss(GIANT_COLORS.outline);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const touchesBone =
        isBone(x - 1, y) || isBone(x + 1, y) || isBone(x, y - 1) || isBone(x, y + 1);
      if (touchesBone && !isBone(x, y)) {
        context.fillRect(x, y, 1, 1);
      }
    }
  }
}

/**
 * A skeleton as large as a mountain, which crawls through a valley far away from time to time. The
 * giant is between two layers of the background, and moves along with the layer in front.
 */
export class Giant {
  private readonly image: Phaser.GameObjects.Image;
  private readonly texture: Phaser.Textures.CanvasTexture;
  /** Time until the next crossing, in seconds. */
  private wait: number;
  /** Time since the start of the crossing, in seconds, or undefined while the giant is away. */
  private time?: number;
  /** Middle of the valley in the layer in front, without the scrolling. */
  private valleyX = 0;
  private facesRight = true;
  private sinceDrawing = Infinity;

  constructor(
    scene: Phaser.Scene,
    private readonly settings: GiantSettings,
    /** The layer in front: how far the layer scrolls, and the width after which the layer repeats. */
    private readonly layer: { scroll: number; width: number },
    depth: number,
  ) {
    const key = 'giant';
    if (scene.textures.exists(key)) {
      scene.textures.remove(key);
    }
    this.texture = scene.textures.createCanvas(key, PICTURE.width, PICTURE.height)!;
    this.image = scene.add
      .image(0, 0, key)
      .setOrigin(0.5, PICTURE.ground / PICTURE.height)
      .setScrollFactor(0)
      .setDepth(depth)
      .setVisible(false);
    this.wait = settings.firstWait;
  }

  /** `offsetY` is how far the layer in front has moved up while the view changes. */
  update(delta: number, scrollX: number, offsetY: number, isInSight: boolean): void {
    // The giant waits while nobody can see the mountains.
    if (!isInSight) {
      this.image.setVisible(false);
      return;
    }
    const seconds = Math.min(delta, 0.1);
    const layerX = Math.round(scrollX * this.layer.scroll);
    if (this.time === undefined) {
      this.wait -= seconds;
      if (this.wait > 0) {
        return;
      }
      this.start(layerX);
    }
    this.time! += seconds;
    const share = this.time! / this.settings.crossingTime;
    if (share >= 1) {
      this.time = undefined;
      this.wait = this.settings.pause;
      this.image.setVisible(false);
      return;
    }

    const strides = (share * 2 * VALLEY.reach) / STRIDE;
    const body = Math.round(bodyAt(strides));
    this.sinceDrawing += seconds * 1000;
    if (this.sinceDrawing >= REDRAW_TIME) {
      this.sinceDrawing = 0;
      drawGiant(this.texture.getContext(), strides, body);
      this.texture.refresh();
      const x = this.valleyX + (this.facesRight ? 1 : -1) * (body - VALLEY.reach);
      const climbed = smooth(Math.min(1, Math.min(share, 1 - share) / CLIMB_SHARE));
      this.image.setData('place', { x, y: GROUND_Y + Math.round(SINK * (1 - climbed)) });
    }
    const place = this.image.getData('place') as Point;
    this.image
      .setPosition(place.x - layerX, place.y + offsetY)
      .setFlipX(!this.facesRight)
      .setVisible(true);
  }

  /** Starts in the valley that is closest to the middle of the window. */
  private start(layerX: number): void {
    const { width } = this.layer;
    const windowMiddle = layerX + this.image.scene.scale.width / 2;
    this.valleyX = VALLEY.middle + Math.round((windowMiddle - VALLEY.middle) / width) * width;
    this.time = 0;
    this.sinceDrawing = Infinity;
    // Back the other way next time.
    this.facesRight = !this.facesRight;
  }
}
