import { random } from '../levels/random';

/** Opacity of the black shadows on the ground of the top-down view. */
export const SHADOW_ALPHA = 0.5;
/** Room around the ovals in a shadow picture for the uneven edge, in pixels. */
export const SHADOW_MARGIN = 5;

/** An oval area that a shadow covers. All values are in pixels. */
export interface ShadowOval {
  /** Middle of the oval. */
  x: number;
  y: number;
  width: number;
  height: number;
}

/** A fixed random number from 0 to 1 for every crumb of 2x2 pixels, the same in every drawing. */
export function crumble(x: number, y: number): number {
  const value = Math.sin(Math.floor(x / 2) * 127.1 + Math.floor(y / 2) * 311.7) * 43758.5453;
  return value - Math.floor(value);
}

/** Draws a shadow with a lumpy outline that falls apart into specks at the edge. */
export function drawShadow(context: CanvasRenderingContext2D, ovals: ShadowOval[]): void {
  const { width, height } = context.canvas;
  context.fillStyle = `rgba(0, 0, 0, ${SHADOW_ALPHA})`;
  const lumps = ovals.map(() => Array.from({ length: 3 }, () => random() * 2 * Math.PI));
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const isDark = ovals.some((oval, index) => {
        const dx = (x + 0.5 - oval.x) / (oval.width / 2);
        const dy = (y + 0.5 - oval.y) / (oval.height / 2);
        const angle = Math.atan2(dy, dx);
        const [first, second, third] = lumps[index];
        const edge =
          0.88 +
          0.08 * Math.sin(2 * angle + first) +
          0.07 * Math.sin(5 * angle + second) +
          0.04 * Math.sin(9 * angle + third);
        // Inside the edge everything is dark. Around the edge, fewer and fewer specks are.
        return (Math.hypot(dx, dy) - edge) / 0.35 < crumble(x + index * 40, y) - 0.45;
      });
      if (isDark) {
        context.fillRect(x, y, 1, 1);
      }
    }
  }
}
