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

/** A point of a winding branch in a shadow, in pixels. A smooth curve runs through all points. */
export interface BranchPoint {
  x: number;
  y: number;
  thickness: number;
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

/** Adds the shadows of winding branches to a picture with a shadow. */
export function drawBranchShadows(
  context: CanvasRenderingContext2D,
  branches: BranchPoint[][],
): void {
  const { width, height } = context.canvas;
  const image = context.getImageData(0, 0, width, height);
  for (const { x, y, thickness } of branches.flatMap(followCurve)) {
    const radius = thickness / 2;
    for (let row = Math.floor(y - radius); row <= y + radius; row++) {
      for (let column = Math.floor(x - radius); column <= x + radius; column++) {
        // The thick parts have an uneven edge. The thin tips stay whole.
        const edge = radius - (radius > 1.5 ? crumble(column, row) * 1.2 : 0);
        const isInside = Math.hypot(column + 0.5 - x, row + 0.5 - y) <= Math.max(edge, 0.71);
        if (isInside && column >= 0 && column < width && row >= 0 && row < height) {
          // Setting the pixel keeps places where branches cross as dark as the rest.
          image.data[(row * width + column) * 4 + 3] = Math.round(SHADOW_ALPHA * 255);
        }
      }
    }
  }
  context.putImageData(image, 0, 0);
}

/** Creates closely spaced points on a smooth curve (Catmull-Rom) through the given points. */
function followCurve(points: BranchPoint[]): BranchPoint[] {
  const curve: BranchPoint[] = [];
  for (let index = 0; index < points.length - 1; index++) {
    const from = points[index];
    const to = points[index + 1];
    const before = points[index - 1] ?? from;
    const after = points[index + 2] ?? to;
    const steps = Math.ceil(Math.hypot(to.x - from.x, to.y - from.y) * 2);
    for (let step = 0; step <= steps; step++) {
      const share = step / steps;
      const bend = (a: number, b: number, c: number, d: number) =>
        b +
        (share / 2) *
          (c - a + share * (2 * a - 5 * b + 4 * c - d + share * (3 * (b - c) + d - a)));
      curve.push({
        x: bend(before.x, from.x, to.x, after.x),
        y: bend(before.y, from.y, to.y, after.y),
        thickness: from.thickness + (to.thickness - from.thickness) * share,
      });
    }
  }
  return curve;
}
