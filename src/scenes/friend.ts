import type * as Phaser from 'phaser';
import type { PlayerState } from '../multiplayer/playerState';
import { BLUE_CAPE_COLOR, type Color } from './palette';

/** The red of the cape in the artwork. */
export const CAPE_COLOR: Color = [229, 28, 35];

/** Name of the sprite sheet of an animation, with the red or the blue cape. */
export const playerTextureKey = (animation: string, isBlue: boolean) =>
  `${isBlue ? 'blue' : 'player'}-${animation}`;

/** Copies a sprite sheet of the player, with a blue cape. */
export function createBlueTexture(
  scene: Phaser.Scene,
  animation: string,
  { frameWidth, frameHeight }: { frameWidth: number; frameHeight: number },
): void {
  const source = scene.textures.get(`player-${animation}`).getSourceImage() as HTMLImageElement;
  const texture = scene.textures.createCanvas(
    playerTextureKey(animation, true),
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

interface FriendPlace {
  x: number;
  /** Where the feet are on the screen side of the world, with the height. */
  y: number;
  scale: number;
  alpha: number;
  depth: number;
  outlineAlpha: number;
  isBlue: boolean;
}

/** The pictures of the other player: the character, the outline and the shadow. */
export class Friend {
  readonly shadow: Phaser.GameObjects.Image;
  private readonly body: Phaser.GameObjects.Image;
  private readonly outline: Phaser.GameObjects.Image;

  constructor(scene: Phaser.Scene, frameHeight: number, shadow: Phaser.GameObjects.Image) {
    this.shadow = shadow;
    this.body = scene.add.image(0, 0, playerTextureKey('idle', true), 0).setOrigin(0.5, 1);
    // The outline pictures have one extra row of pixels below the feet.
    this.outline = scene.add
      .image(0, 0, 'outline-idle', 0)
      .setOrigin(0.5, (frameHeight + 1) / (frameHeight + 2));
    this.hide();
  }

  hide(): void {
    for (const image of [this.shadow, this.body, this.outline]) {
      image.setVisible(false);
    }
  }

  show({ animation, frame, facesRight }: PlayerState, place: FriendPlace): void {
    const { x, y, scale, alpha, depth, outlineAlpha, isBlue } = place;
    this.body
      .setTexture(playerTextureKey(animation, isBlue), frame)
      .setAlpha(alpha)
      .setDepth(depth);
    this.outline
      .setTexture(`outline-${animation}`, frame)
      .setAlpha(outlineAlpha)
      .setDepth(depth - 0.0001);
    for (const image of [this.body, this.outline]) {
      image.setVisible(true).setPosition(x, y).setScale(scale).setFlipX(facesRight);
    }
  }
}
