import type { Obstacle, Point } from './creatureRoutes';

/** Size of a step on the way, in pixels. */
const STEP = 6;
/** Distance between two checks along a straight part of the way, in pixels. */
const CHECK_STEP = 3;
const DIRECTIONS = [
  [1, 0], [-1, 0], [0, 1], [0, -1],
  [1, 1], [1, -1], [-1, 1], [-1, -1],
];

/**
 * Finds a way from one place to another around everything that is not free, as the corners of the way
 * without the start. Without a free way inside the area, the way goes straight ahead.
 */
export function findPath(from: Point, to: Point, area: Obstacle, isFree: (x: number, y: number) => boolean): Point[] {
  const columns = Math.floor((area.right - area.left) / STEP) + 1;
  const rows = Math.floor((area.bottom - area.top) / STEP) + 1;
  const cellOf = ({ x, y }: Point) => {
    const column = Math.min(Math.max(Math.round((x - area.left) / STEP), 0), columns - 1);
    const row = Math.min(Math.max(Math.round((y - area.top) / STEP), 0), rows - 1);
    return row * columns + column;
  };
  const placeOf = (cell: number): Point => ({
    x: area.left + (cell % columns) * STEP,
    y: area.top + Math.floor(cell / columns) * STEP,
  });

  const start = cellOf(from);
  const goal = cellOf(to);
  const cameFrom = new Map<number, number>([[start, start]]);
  const queue = [start];
  for (let index = 0; index < queue.length && !cameFrom.has(goal); index++) {
    const cell = queue[index];
    for (const [stepX, stepY] of DIRECTIONS) {
      const column = (cell % columns) + stepX;
      const row = Math.floor(cell / columns) + stepY;
      const next = row * columns + column;
      if (column < 0 || column >= columns || row < 0 || row >= rows || cameFrom.has(next)) {
        continue;
      }
      const { x, y } = placeOf(next);
      if (next === goal || isFree(x, y)) {
        cameFrom.set(next, cell);
        queue.push(next);
      }
    }
  }
  if (!cameFrom.has(goal)) {
    return [to];
  }

  const places = [to];
  for (let cell = cameFrom.get(goal)!; cell !== start; cell = cameFrom.get(cell)!) {
    places.unshift(placeOf(cell));
  }
  // Leave out every corner that a straight line can skip.
  const isLineFree = (a: Point, b: Point) => {
    const checks = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / CHECK_STEP);
    return Array.from({ length: Math.max(checks - 1, 0) }, (_, index) => (index + 1) / checks).every((share) =>
      isFree(a.x + (b.x - a.x) * share, a.y + (b.y - a.y) * share),
    );
  };
  const path: Point[] = [];
  let place = from;
  for (let index = 0; index < places.length; index++) {
    let last = places.length - 1;
    while (last > index && !isLineFree(place, places[last])) {
      last--;
    }
    place = places[last];
    path.push(place);
    index = last;
  }
  return path;
}

/** Walks along a path at a steady speed, and stands still at the end. */
export class Walk {
  /** Ends when the walk is over. */
  readonly end: Promise<void>;
  private finish!: () => void;

  constructor(
    private readonly path: Point[],
    private readonly speed: number,
  ) {
    this.end = new Promise((resolve) => (this.finish = resolve));
  }

  step(from: Point, _time: number, seconds: number): Point {
    let place = from;
    let left = this.speed * seconds;
    while (this.path.length > 0 && left > 0) {
      const [target] = this.path;
      const way = Math.hypot(target.x - place.x, target.y - place.y);
      if (way > left) {
        const share = left / way;
        return { x: place.x + (target.x - place.x) * share, y: place.y + (target.y - place.y) * share };
      }
      left -= way;
      place = target;
      this.path.shift();
    }
    if (this.path.length === 0) {
      this.finish();
    }
    return place;
  }
}
