const STYLE = `
.message { position: fixed; z-index: 4; box-sizing: border-box; opacity: 0;
  pointer-events: none; font-family: monospace; line-height: 1.25; text-align: center; white-space: pre-line;
  color: #f8efb0; background: rgba(0, 0, 0, 0.75); }
`;
/** Sizes in pixels of the game, which are larger on the screen. */
const FONT_SIZE = 10;
/** A touch of softness, so that the letters fit in with the pixel art. 0 is completely sharp. */
const BLUR = 0.25;
const TOP = 6;
const PADDING = { x: 7, y: 4 };
/** Least room at the left and right of the message. */
const MARGIN = 6;

/**
 * A message at the top of the screen. The browser draws the message above the game, because the picture
 * of the game has so few pixels that small letters look blurry, and moves along with the camera.
 */
export class ScreenMessage {
  private readonly root = document.createElement('div');
  private readonly style = document.createElement('style');
  private timer?: number;

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly gameWidth: number,
  ) {
    this.style.textContent = STYLE;
    this.root.className = 'message';
    this.root.setAttribute('role', 'status');
    document.head.append(this.style);
    document.body.append(this.root);
    window.addEventListener('resize', this.place);
  }

  destroy(): void {
    window.clearTimeout(this.timer);
    window.removeEventListener('resize', this.place);
    this.root.remove();
    this.style.remove();
  }

  /** Fades a message in, and out again after a while. A message that is still there just stays longer. */
  show(text: string, { fadeIn, stay, fadeOut }: { fadeIn: number; stay: number; fadeOut: number }): void {
    window.clearTimeout(this.timer);
    this.root.textContent = text;
    this.place();
    this.fade(1, fadeIn);
    this.timer = window.setTimeout(() => this.fade(0, fadeOut), fadeIn + stay);
  }

  hide(): void {
    window.clearTimeout(this.timer);
    this.fade(0, 0);
  }

  private fade(opacity: number, duration: number): void {
    this.root.style.transition = `opacity ${duration}ms linear`;
    this.root.style.opacity = String(opacity);
  }

  /** Puts the message at the top of the part of the game that is in the window. */
  private place = (): void => {
    const area = this.canvas.getBoundingClientRect();
    const left = Math.max(area.left, 0);
    const right = Math.min(area.right, window.innerWidth);
    const pixel = area.width / this.gameWidth;
    // Whole pixels of the screen keep the letters sharp.
    const size = (value: number) => `${Math.round(value * pixel)}px`;
    Object.assign(this.root.style, {
      left: '0',
      top: `${Math.round(Math.max(area.top, 0) + TOP * pixel)}px`,
      width: 'max-content',
      maxWidth: `${Math.round(right - left - 2 * MARGIN * pixel)}px`,
      padding: `${size(PADDING.y)} ${size(PADDING.x)}`,
      fontSize: size(FONT_SIZE),
      filter: `blur(${(BLUR * pixel).toFixed(2)}px)`,
    });
    this.root.style.left = `${Math.round((left + right - this.root.offsetWidth) / 2)}px`;
  };
}
