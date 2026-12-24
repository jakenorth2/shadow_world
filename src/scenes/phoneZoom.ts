import * as Phaser from 'phaser';

/** How much larger the picture is on a phone. */
const ZOOM = 1.25;
/** The short side of the screen of a phone is shorter than this (CSS pixels). Tablets are larger. */
const PHONE_SIZE = 600;
/** How fast the picture follows the player (part of the way per second). */
const FOLLOW_SPEED = 8;

const isPhone = (): boolean =>
  window.matchMedia('(pointer: coarse)').matches &&
  Math.min(window.screen.width, window.screen.height) < PHONE_SIZE;

/**
 * Shows the game larger on a phone. The picture becomes larger than the window, and moves so that the
 * player stays in the window. The game itself does not change: its camera still sees the same area,
 * so the lanes and the other player work as they do on a computer.
 */
export class PhoneZoom {
  /** The part of the screen that the window shows (game pixels). */
  readonly view: Phaser.Geom.Rectangle;
  private readonly parent?: HTMLElement;
  private readonly scale: Phaser.Scale.ScaleManager;

  constructor(scale: Phaser.Scale.ScaleManager) {
    this.scale = scale;
    this.view = new Phaser.Geom.Rectangle(0, 0, scale.width, scale.height);
    if (!isPhone()) {
      return;
    }
    this.parent = scale.parent as HTMLElement;
    // The canvas fits into its parent, so a larger parent gives a larger picture that stays sharp.
    const size = `${ZOOM * 100}%`;
    const offset = `${((1 - ZOOM) / 2) * 100}%`;
    Object.assign(this.parent.style, {
      position: 'fixed',
      left: offset,
      top: offset,
      width: size,
      height: size,
    });
    document.body.style.overflow = 'hidden';
    scale.getParentBounds();
    scale.refresh();
  }

  /** Moves the picture toward a point on the screen (game pixels), without showing its outside. */
  follow(x: number, y: number, delta: number): void {
    if (!this.parent) {
      return;
    }
    const { view, scale, parent } = this;
    // The size is read each time, because turning the phone changes it.
    const pixel = scale.displaySize.width / scale.width;
    view.width = Math.min(scale.width, parent.clientWidth / ZOOM / pixel);
    view.height = Math.min(scale.height, parent.clientHeight / ZOOM / pixel);
    const part = Math.min(1, delta * FOLLOW_SPEED);
    const move = (from: number, center: number, shown: number, whole: number): number =>
      Phaser.Math.Clamp(from + (center - shown / 2 - from) * part, 0, whole - shown);
    view.x = move(view.x, x, view.width, scale.width);
    view.y = move(view.y, y, view.height, scale.height);

    // Phaser rounds the place of the canvas, so the shift starts from where the canvas really is.
    const shift = (start: number, size: number, canvasStart: number, shown: number, whole: number) =>
      shown < whole ? (size * (1 - 1 / ZOOM)) / 2 - canvasStart - start * pixel : 0;
    const { canvas } = scale;
    const shiftX = shift(view.x, parent.clientWidth, canvas.offsetLeft, view.width, scale.width);
    const shiftY = shift(view.y, parent.clientHeight, canvas.offsetTop, view.height, scale.height);
    parent.style.transform = `translate(${shiftX}px, ${shiftY}px)`;
  }
}
