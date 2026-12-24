import { createRandom } from '../levels/random';
import { createOrganicEdge, type EdgeStyle } from './organicEdge';

const STYLE: EdgeStyle = {
  bends: [
    { count: 2, size: 0.07 },
    { count: 3, size: 0.12 },
    { count: 5, size: 0.06 },
  ],
  cornerSpacing: 11,
  cornerSize: 4,
  limits: { min: 0.66, max: 1.3 },
};

/**
 * The uneven outline of the top of raised ground, seen from above. The outline touches all four
 * sides of the oval of the given size, so the raised ground is as wide as in the side view.
 */
export class MoundOutline {
  /** The back and front edge in every column, in pixels from the middle. Below the middle is above 0. */
  private readonly back: number[] = [];
  private readonly front: number[] = [];
  private readonly edge: (angle: number) => number;
  /** How far the edge reaches to each side, where 1 is on the oval. */
  private readonly reach = { left: 0, right: 0, up: 0, down: 0 };

  constructor(
    private readonly width: number,
    /** Half the depth of the oval. */
    length: number,
    /** The same seed always gives the same outline. */
    seed: string,
  ) {
    this.edge = createOrganicEdge(createRandom(seed), width, 2 * length, STYLE);
    for (let step = 0; step < 720; step++) {
      const angle = (step / 360) * Math.PI;
      const across = Math.cos(angle) * this.edge(angle);
      const down = Math.sin(angle) * this.edge(angle);
      this.reach.left = Math.max(this.reach.left, -across);
      this.reach.right = Math.max(this.reach.right, across);
      this.reach.up = Math.max(this.reach.up, -down);
      this.reach.down = Math.max(this.reach.down, down);
    }

    for (let column = 0; column < width; column++) {
      const across = (column + 0.5) / (width / 2) - 1;
      let back = Infinity;
      let front = -Infinity;
      for (let y = -length; y <= length; y += 0.5) {
        if (this.distance(across, y / length) <= 1) {
          back = Math.min(back, y);
          front = Math.max(front, y);
        }
      }
      this.back.push(back);
      this.front.push(front);
    }
    // The very tips can be narrower than one column.
    const middle = Math.floor(width / 2);
    for (let column = middle; column < width; column++) {
      this.closeGap(column, column - 1);
    }
    for (let column = middle; column >= 0; column--) {
      this.closeGap(column, column + 1);
    }
  }

  /**
   * How far a point is from the middle, where 1 is on the edge. The point is measured from the
   * middle, and compared to half the width and to half the depth of the oval.
   */
  distance(across: number, down: number): number {
    const { left, right, up, down: reachDown } = this.reach;
    const x = across * (across < 0 ? left : right);
    const y = down * (down < 0 ? up : reachDown);
    return Math.hypot(x, y) / this.edge(Math.atan2(y, x));
  }

  /** The back edge of the top at a place from the left end, in pixels from the middle. */
  backAt(x: number): number {
    return this.back[this.columnAt(x)];
  }

  frontAt(x: number): number {
    return this.front[this.columnAt(x)];
  }

  /** Halfway between the back and the front edge, in pixels from the middle. */
  middleAt(x: number): number {
    return (this.backAt(x) + this.frontAt(x)) / 2;
  }

  private columnAt(x: number): number {
    return Math.min(this.width - 1, Math.max(0, Math.floor(x)));
  }

  private closeGap(column: number, neighbor: number): void {
    if (this.back[column] > this.front[column]) {
      const middle = (this.back[neighbor] + this.front[neighbor]) / 2;
      this.back[column] = middle;
      this.front[column] = middle;
    }
  }
}
