import { SPEAKERS, type Speaker } from './speakers';

const STYLE = `
.message { position: fixed; z-index: 4; box-sizing: border-box; opacity: 0;
  pointer-events: none; font-family: monospace; line-height: 1.25; text-align: center; white-space: pre-line;
  color: #f8efb0; background: rgba(0, 0, 0, 0.75); }
.message.speech { display: flex; align-items: center; text-align: left; }
.message img { position: absolute; bottom: 0; image-rendering: pixelated; }
.message img[hidden] { display: none; }
`;
/** Sizes in pixels of the game, which are larger on the screen. */
const FONT_SIZE = 10;
/** A touch of softness, so that the letters fit in with the pixel art. 0 is completely sharp. */
const BLUR = 0.25;
const TOP = 6;
const PADDING = { x: 7, y: 4 };
/** Least room at the left and right of the message. */
const MARGIN = 6;
/** Size of a portrait, four times as large as the character in the game. Half of it is outside the left edge. */
const PORTRAIT = { width: 4 * 8, height: 4 * 11 };
/** The message of a speaker is at least this high. The hair of the speaker sticks out above the message. */
const SPEECH_HEIGHT = 38;

/**
 * A message at the top of the screen. The browser draws the message above the game, because the picture
 * of the game has so few pixels that small letters look blurry, and moves along with the camera.
 */
export class ScreenMessage {
  private readonly root = document.createElement('div');
  private readonly text = document.createElement('span');
  private readonly portrait = document.createElement('img');
  private readonly style = document.createElement('style');
  private timer?: number;

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly gameWidth: number,
  ) {
    this.style.textContent = STYLE;
    this.root.className = 'message';
    this.root.setAttribute('role', 'status');
    this.portrait.hidden = true;
    this.root.append(this.portrait, this.text);
    // Loads the portraits early, so that a portrait appears together with the words.
    for (const { portrait } of Object.values(SPEAKERS)) {
      new Image().src = portrait;
    }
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

  /**
   * Fades a message in, and out again after a while. A message that is still there just stays longer.
   * The portrait of a speaker appears at the left edge of the message.
   */
  show(
    text: string,
    { fadeIn, stay, fadeOut }: { fadeIn: number; stay: number; fadeOut: number },
    speaker?: Speaker,
  ): void {
    window.clearTimeout(this.timer);
    this.text.textContent = text;
    this.root.classList.toggle('speech', speaker !== undefined);
    this.portrait.hidden = !speaker;
    if (speaker) {
      this.portrait.src = SPEAKERS[speaker].portrait;
      this.portrait.alt = SPEAKERS[speaker].name;
    }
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
    // The part of the portrait on each side of the left edge.
    const half = this.portrait.hidden ? 0 : PORTRAIT.width / 2;
    Object.assign(this.root.style, {
      left: '0',
      top: `${Math.round(Math.max(area.top, 0) + TOP * pixel)}px`,
      width: 'max-content',
      maxWidth: `${Math.round(right - left - (2 * MARGIN + half) * pixel)}px`,
      minHeight: half ? size(SPEECH_HEIGHT) : '0',
      padding: `${size(PADDING.y)} ${size(PADDING.x)} ${size(PADDING.y)} ${size(PADDING.x + half)}`,
      fontSize: size(FONT_SIZE),
    });
    this.text.style.filter = `blur(${(BLUR * pixel).toFixed(2)}px)`;
    Object.assign(this.portrait.style, {
      left: size(-half),
      width: size(PORTRAIT.width),
      height: size(PORTRAIT.height),
    });
    this.root.style.left = `${Math.round((left + right + half * pixel - this.root.offsetWidth) / 2)}px`;
  };
}
