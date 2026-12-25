import type * as Phaser from 'phaser';

/** An eighth note, one character per pixel. */
const ART = [
  '....##...',
  '....###..',
  '....#.##.',
  '....#..#.',
  '....#..#.',
  '....#.#..',
  '....#....',
  '.####....',
  '#####....',
  '#####....',
  '.###.....',
];
const WIDTH = ART[0].length;
const HEIGHT = ART.length;
/** How far the note floats up from the ground, in pixels: the height of a player. */
const RISE = 17;
/** Time in which the note floats up and back down, in seconds. */
const FLOAT_TIME = 3;
/** How near the feet of a player have to come from north or south, in pixels. */
const REACH = 7;

/** Where a player is, seen from the note. All values are in pixels. */
export interface Visitor {
  x: number;
  /** Where the feet are on the map from north to south. The side view has no such direction. */
  feetY?: number;
  /** Height of the feet above the flat ground. */
  height: number;
}

interface NotePlace {
  /** Where the ground below the note is on the screen side of the world. */
  groundY: number;
  /** How much of a height appears as a distance on the screen. */
  heightShare: number;
  tilt: number;
  alpha: number;
  depth: number;
  isVisible: boolean;
}

/** A black music note that floats up and down above one place on the ground. */
export class MusicNote {
  private readonly image: Phaser.GameObjects.Image;
  private readonly outline: Phaser.GameObjects.Image;
  private isTouched = false;

  constructor(
    private readonly scene: Phaser.Scene,
    readonly x: number,
    readonly floorY: number,
    /** Place in the note progression, from 0. */
    readonly step: number,
    private readonly shadow: Phaser.GameObjects.Image,
    outlineColor: string,
  ) {
    const draw = (key: string, color: string, offsets: number[][]) => {
      if (!scene.textures.exists(key)) {
        const texture = scene.textures.createCanvas(key, WIDTH + 2, HEIGHT + 2)!;
        const context = texture.getContext();
        context.fillStyle = color;
        for (const [left, top] of offsets) {
          ART.forEach((row, y) =>
            [...row].forEach((pixel, column) => {
              if (pixel === '#') {
                context.fillRect(left + column, top + y, 1, 1);
              }
            }),
          );
        }
        texture.refresh();
      }
      // The pictures have one extra row of pixels below the note.
      return scene.add.image(x, floorY, key).setOrigin(0.5, (HEIGHT + 1) / (HEIGHT + 2));
    };
    this.outline = draw('note-outline', outlineColor, [[0, 1], [2, 1], [1, 0], [1, 2]]);
    this.image = draw('note', '#000000', [[1, 1]]);
  }

  /** Shows the note for the current camera tilt. The outline and the shadow belong to the view from above. */
  show({ groundY, heightShare, tilt, alpha, depth, isVisible }: NotePlace): void {
    const turn = (this.scene.time.now / 1000 / FLOAT_TIME) * 2 * Math.PI;
    const height = (RISE * (1 - Math.cos(turn))) / 2;
    const y = Math.round(groundY - height * heightShare);
    this.image.setY(y).setAlpha(alpha).setDepth(depth).setVisible(isVisible);
    this.outline
      .setY(y)
      .setAlpha(alpha * tilt)
      .setDepth(depth - 0.0001)
      .setVisible(isVisible && tilt > 0);
    this.shadow
      .setPosition(this.x, Math.round(groundY) - 1)
      .setScale(1 - (0.4 * height) / RISE, tilt)
      .setAlpha(Math.min(alpha, tilt))
      .setVisible(isVisible && tilt > 0);
  }

  /** Whether a player walks over the place of the note. A jump can go over the note. */
  isTouchedBy({ x, feetY = this.floorY, height }: Visitor, playerWidth: number): boolean {
    return (
      Math.abs(x - this.x) < (WIDTH + playerWidth) / 2 &&
      Math.abs(feetY - this.floorY) < REACH &&
      height > -REACH &&
      height < RISE
    );
  }

  destroy(): void {
    this.image.destroy();
    this.outline.destroy();
    this.shadow.destroy();
  }

  /** Remembers whether the player touches the note. Returns true only when a new touch begins. */
  touch(isTouched: boolean): boolean {
    const isNew = isTouched && !this.isTouched;
    this.isTouched = isTouched;
    return isNew;
  }
}
