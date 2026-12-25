import * as Phaser from 'phaser';
import type { Character, PlayerState } from '../multiplayer/playerState';
import { BLUE_CAPE_COLOR, DASH_COLOR, ORB_COLORS, type Color } from './palette';

/** The red of the cape in the artwork. */
export const CAPE_COLOR: Color = [229, 28, 35];

/** Name of the sprite sheet of an animation, with the red or the blue cape. */
export const playerTextureKey = (character: Character, animation: string, isBlue: boolean) =>
  `${character}${isBlue ? 'Blue' : ''}-${animation}`;

export const outlineTextureKey = (character: Character, animation: string) =>
  `${character}Outline-${animation}`;

/** Copies a sprite sheet of a character, with a blue cape. The bow of the girl changes too. */
export function createBlueTexture(
  scene: Phaser.Scene,
  character: Character,
  animation: string,
  { frameWidth, frameHeight }: { frameWidth: number; frameHeight: number },
): void {
  const source = scene.textures
    .get(playerTextureKey(character, animation, false))
    .getSourceImage() as HTMLImageElement;
  const texture = scene.textures.createCanvas(
    playerTextureKey(character, animation, true),
    source.width,
    source.height,
  )!;
  const context = texture.getContext();
  context.drawImage(source, 0, 0);
  const pixels = context.getImageData(0, 0, source.width, source.height);
  for (let index = 0; index < pixels.data.length; index += 4) {
    if (CAPE_COLOR.every((value, channel) => value === pixels.data[index + channel])) {
      pixels.data.set(BLUE_CAPE_COLOR, index);
    }
  }
  context.putImageData(pixels, 0, 0);
  for (let index = 0; index < source.width / frameWidth; index++) {
    texture.add(index, 0, index * frameWidth, 0, frameWidth, frameHeight);
  }
  texture.refresh();
}

/** Creates a flat copy of a player in one color, which covers the player after a dash or an orb. */
export function createCover(scene: Phaser.Scene, color: Color): Phaser.GameObjects.Image {
  return scene.add
    .image(0, 0, playerTextureKey('mack', 'idle', false), 0)
    .setOrigin(0.5, 1)
    .setTint(Phaser.Display.Color.GetColor(...color))
    .setTintMode(Phaser.TintModes.FILL)
    .setVisible(false);
}

/**
 * Lets a cover fade. `wait` is how much of the time until the next dash or orb is left, from 1 to 0.
 * With two covers, the newer one is in front.
 */
export function fadeCover(
  cover: Phaser.GameObjects.Image,
  wait: number,
  alpha: number,
  playerDepth: number,
): void {
  cover
    .setVisible(wait > 0)
    .setAlpha(alpha * wait)
    .setDepth(playerDepth + 0.00003 * (1 + wait));
}

interface FriendPlace {
  x: number;
  /** Where the feet are on the screen side of the world, with the height. */
  y: number;
  scale: number;
  alpha: number;
  depth: number;
  outlineAlpha: number;
  isBlue: boolean;
  /** How much of the time until the next dash is left, from 1 to 0. */
  dashWait: number;
  /** The same for the next orb. */
  orbWait: number;
}

/** The pictures of the other player: the character, the outline and the shadow. */
export class Friend {
  readonly shadow: Phaser.GameObjects.Image;
  private readonly body: Phaser.GameObjects.Image;
  private readonly outline: Phaser.GameObjects.Image;
  private readonly dashCover: Phaser.GameObjects.Image;
  private readonly orbCover: Phaser.GameObjects.Image;

  constructor(scene: Phaser.Scene, frameHeight: number, shadow: Phaser.GameObjects.Image) {
    this.shadow = shadow;
    this.body = scene.add.image(0, 0, playerTextureKey('mack', 'idle', true), 0).setOrigin(0.5, 1);
    // The outline pictures have one extra row of pixels below the feet.
    this.outline = scene.add
      .image(0, 0, outlineTextureKey('mack', 'idle'), 0)
      .setOrigin(0.5, (frameHeight + 1) / (frameHeight + 2));
    this.dashCover = createCover(scene, DASH_COLOR);
    this.orbCover = createCover(scene, ORB_COLORS.edge);
    this.hide();
  }

  hide(): void {
    for (const image of [this.shadow, this.body, this.outline, this.dashCover, this.orbCover]) {
      image.setVisible(false);
    }
  }

  show({ character, animation, frame, facesRight }: PlayerState, place: FriendPlace): void {
    const { x, y, scale, alpha, depth, outlineAlpha, isBlue, dashWait, orbWait } = place;
    this.body
      .setTexture(playerTextureKey(character, animation, isBlue), frame)
      .setAlpha(alpha)
      .setDepth(depth);
    this.outline
      .setTexture(outlineTextureKey(character, animation), frame)
      .setAlpha(outlineAlpha)
      .setDepth(depth - 0.0001);
    for (const image of [this.body, this.outline, this.dashCover, this.orbCover]) {
      image.setVisible(true).setPosition(x, y).setScale(scale).setFlipX(facesRight);
    }
    for (const [cover, wait] of [[this.dashCover, dashWait], [this.orbCover, orbWait]] as const) {
      cover.setTexture(playerTextureKey(character, animation, isBlue), frame);
      fadeCover(cover, wait, alpha, depth);
    }
  }
}
