import { createRandom } from '../levels/random';
import { BRIGHT_COLOR, PIT_COLOR, mixColors, toCss } from './palette';

/** Room around the oval in the picture of a pit, for the uneven edge and the cracks, in pixels. */
const ROOM = { x: 46, y: 28 };
/** How far down the picture of a pit the wall reaches its darkest color: 1 is the whole height. */
const WALL_SHARE = 0.8;
/** Large bends in the edge: how many there are around the pit, and their size compared to the pit. */
const BENDS = [
  { count: 2, size: 0.07 },
  { count: 3, size: 0.09 },
  { count: 5, size: 0.05 },
];
/** The crags: average distance between two corners of the edge, and how far a corner sticks out. */
const CORNER_SPACING = 7;
const CORNER_SIZE = 3.2;
/** The edge never bends farther in or out than this. The average pit is as large as its oval. */
const EDGE_LIMITS = { min: 0.74, max: 1.08 };
/** Cracks look shorter from north to south, like everything on the ground. */
const CRACK_FLATNESS = 0.65;
/** How far a crack starts inside the pit, so that the hole opens into the crack, in pixels. */
const CRACK_START = 4;
/** A crack is part of the hole where half its width is at least this, in pixels. */
const OPEN_SIZE = 3;
/** The cracks are a little darker than the bottom of the pit, because they are so thin. */
const CRACK_COLOR = mixColors(PIT_COLOR, [0, 0, 0], 0.4);

/** The light on the wall follows the average edge over this distance to both sides, in pixels. */
const RIM_BLUR = 8;

const HOLE = 1;
const CRACK = 2;

/**
 * The shape of one pit from above: an uneven hole with a craggy edge, and cracks that split the
 * ground around the hole. The hole has about the same area as an oval of the given size. It opens into
 * the wide ends of the cracks. The rest of a crack is too narrow to fall into, and is not the pit.
 */
export class PitShape {
  /** Size of the picture. The middle of the picture is the middle of the pit. */
  readonly width: number;
  readonly height: number;
  private readonly marks: Uint8Array;
  private readonly random: () => number;

  constructor(
    /** Size of the oval, in pixels. */
    readonly holeWidth: number,
    readonly holeHeight: number,
    /** The same seed always gives the same shape. */
    seed: string,
  ) {
    this.random = createRandom(seed);
    this.width = holeWidth + 2 * ROOM.x;
    this.height = holeHeight + 2 * ROOM.y;
    this.marks = new Uint8Array(this.width * this.height);

    const edge = this.createEdge();
    for (let y = 0; y < this.height; y++) {
      for (let x = 0; x < this.width; x++) {
        const dx = (x + 0.5 - this.width / 2) / (holeWidth / 2);
        const dy = (y + 0.5 - this.height / 2) / (holeHeight / 2);
        if (Math.hypot(dx, dy) < edge(Math.atan2(dy, dx))) {
          this.marks[y * this.width + x] = HOLE;
        }
      }
    }
    this.addCracks(edge);
  }

  /** Whether a point is in the hole. The point is measured from the middle of the pit. */
  contains(x: number, y: number): boolean {
    return this.markAt(Math.floor(x + this.width / 2), Math.floor(y + this.height / 2)) === HOLE;
  }

  /** Whether an area touches the hole. The area is measured from the middle of the pit. */
  touches(left: number, right: number, top: number, bottom: number): boolean {
    for (let y = top; y < bottom; y++) {
      for (let x = left; x < right; x++) {
        if (this.contains(x, y)) {
          return true;
        }
      }
    }
    return false;
  }

  draw(context: CanvasRenderingContext2D): void {
    const rims = this.findRims();
    for (let x = 0; x < this.width; x++) {
      for (let y = 0; y < this.height; y++) {
        const mark = this.marks[y * this.width + x];
        if (mark === 0) {
          continue;
        }
        // The far wall is visible from above, and gets darker from the rim down.
        const depth = Math.min(1, Math.max(0, (y - rims[x]) / (this.holeHeight * WALL_SHARE)));
        context.fillStyle = toCss(mark === CRACK ? CRACK_COLOR : mixColors(BRIGHT_COLOR, PIT_COLOR, depth));
        context.fillRect(x, y, 1, 1);
      }
    }
  }

  /** The height of the rim for the light on the wall: smoother than the edge, to avoid hard folds. */
  private findRims(): number[] {
    const tops = Array.from({ length: this.width }, (_, x) => {
      for (let y = 0; y < this.height; y++) {
        if (this.marks[y * this.width + x] === HOLE) {
          return y;
        }
      }
      return undefined;
    });
    return tops.map((top, x) => {
      const near = tops
        .slice(Math.max(0, x - RIM_BLUR), x + RIM_BLUR + 1)
        .filter((value) => value !== undefined);
      const average = near.reduce((sum, value) => sum + value, 0) / Math.max(1, near.length);
      return 0.75 * average + 0.25 * (top ?? average);
    });
  }

  private markAt(x: number, y: number): number {
    const isInside = x >= 0 && x < this.width && y >= 0 && y < this.height;
    return isInside ? this.marks[y * this.width + x] : 0;
  }

  private between(min: number, max: number): number {
    return min + this.random() * (max - min);
  }

  /** Creates the distance from the middle to the edge for every angle, where 1 is on the oval. */
  private createEdge(): (angle: number) => number {
    const bends = BENDS.map(({ count, size }) => ({
      count,
      size: size * this.between(0.6, 1.3),
      turn: this.between(0, 2 * Math.PI),
    }));
    const radius = (this.holeWidth + this.holeHeight) / 4;
    const cornerCount = Math.round((2 * Math.PI * radius) / CORNER_SPACING);
    // Straight lines between corners at uneven distances look like broken rock.
    const corners = Array.from({ length: cornerCount }, (_, index) => ({
      position: (index + this.between(0.1, 0.9)) / cornerCount,
      size: (this.between(-1, 1) * CORNER_SIZE) / radius,
    }));

    const steps = 720;
    const edge = Array.from({ length: steps }, (_, step) => {
      const position = step / steps;
      const angle = position * 2 * Math.PI;
      const found = corners.findIndex((corner) => corner.position > position);
      const next = corners[found < 0 ? 0 : found];
      const last = corners[((found < 0 ? 0 : found) + cornerCount - 1) % cornerCount];
      const length = (next.position - last.position + 1) % 1;
      const share = ((position - last.position + 1) % 1) / length;
      return (
        1 +
        bends.reduce((sum, { count, size, turn }) => sum + size * Math.sin(count * angle + turn), 0) +
        last.size +
        (next.size - last.size) * share
      );
    });
    // Keep the area of the oval, so that every pit stays large enough to fall into.
    const area = edge.reduce((sum, distance) => sum + distance ** 2, 0) / steps;
    const scaled = edge.map((distance) =>
      Math.min(EDGE_LIMITS.max, Math.max(EDGE_LIMITS.min, distance / Math.sqrt(area))),
    );
    return (angle) => {
      const position = (angle / (2 * Math.PI) + 1) % 1;
      return scaled[Math.floor(position * steps) % steps];
    };
  }

  /** Splits the ground with cracks that run away from the middle, at uneven distances. */
  private addCracks(edge: (angle: number) => number): void {
    const count = Math.round(this.holeWidth / 32 + this.between(1, 3));
    const angles: number[] = [];
    for (let attempt = 0; attempt < 40 && angles.length < count; attempt++) {
      const angle = this.between(0, 2 * Math.PI);
      if (angles.every((other) => Math.cos(angle - other) < 0.85)) {
        angles.push(angle);
      }
    }
    angles.forEach((angle, index) => {
      const distance = edge(angle);
      const x = Math.cos(angle) * distance * (this.holeWidth / 2);
      const y = Math.sin(angle) * distance * (this.holeHeight / 2);
      // Away from the middle, but never exactly, on ground that looks flat from this angle.
      const heading = Math.atan2(y / CRACK_FLATNESS, x) + this.between(-0.45, 0.45);
      // Two or three cracks are long, and the others only split the edge.
      const isLong = index < (this.holeWidth > 80 ? 3 : 2);
      const length = isLong
        ? this.between(18, 26 + this.holeWidth / 7)
        : this.between(7, 16);
      this.addCrack(
        x - Math.cos(heading) * CRACK_START,
        y - Math.sin(heading) * CRACK_START * CRACK_FLATNESS,
        heading,
        length + CRACK_START,
        this.between(3.2, 5) + (isLong ? this.holeWidth / 60 : 0),
        isLong ? 2 : 0,
      );
    });
  }

  /** Draws one crack that bends with sharp corners, gets narrower, and sometimes splits. */
  private addCrack(
    startX: number,
    startY: number,
    heading: number,
    length: number,
    size: number,
    maxSplits: number,
  ): void {
    let x = startX;
    let y = startY;
    let direction = heading;
    let untilCorner = this.between(4, 8);
    let splits = maxSplits;
    for (let distance = 0; distance < length; distance += 0.5) {
      const share = distance / length;
      // Wide where the crack leaves the hole, and soon thin.
      this.stamp(x, y, Math.max(share < 0.7 ? 1 : 0.5, size * (1 - share) ** 1.8));
      x += Math.cos(direction) * 0.5;
      y += Math.sin(direction) * 0.5 * CRACK_FLATNESS;
      untilCorner -= 0.5;
      if (untilCorner <= 0) {
        untilCorner = this.between(3, 6);
        const lean = this.random() < 0.5 ? -1 : 1;
        direction = heading + lean * this.between(0.2, 0.75);
        if (splits > 0 && share > 0.35 && this.random() < 0.45) {
          splits--;
          const branch = heading - lean * this.between(0.6, 1);
          this.addCrack(x, y, branch, (length - distance) * this.between(0.6, 1), 1, 0);
        }
      }
    }
  }

  private stamp(middleX: number, middleY: number, radius: number): void {
    const mark = radius >= OPEN_SIZE ? HOLE : CRACK;
    const radiusY = Math.max(0.5, radius * CRACK_FLATNESS);
    const left = middleX + this.width / 2;
    const top = middleY + this.height / 2;
    for (let y = Math.round(top - radiusY); y < Math.round(top + radiusY); y++) {
      for (let x = Math.round(left - radius); x < Math.round(left + radius); x++) {
        if (x >= 0 && x < this.width && y >= 0 && y < this.height) {
          const index = y * this.width + x;
          this.marks[index] = this.marks[index] === HOLE ? HOLE : mark;
        }
      }
    }
  }
}
