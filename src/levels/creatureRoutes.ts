import { CREATURE_DEPTH, findCreature, type CreaturePlacement } from './creatures';
import { createRandom } from './random';

export interface Point {
  x: number;
  y: number;
}

/** A solid area on the map, in pixels. */
export interface Obstacle {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

/** What limits the way of a creature. All values are in pixels. */
export interface Surroundings {
  /** Raised ground and scenery. */
  obstacles: Obstacle[];
  /** Pits from left to right. In the side view, a pit goes through the whole lane. */
  pits: { left: number; right: number }[];
  /** The part of the map where the creature can go. */
  area: Obstacle;
}

/** One part of a route: the creature walks to a point, and rests there until the time is over. */
interface Leg extends Point {
  duration: number;
}

/** How many places a creature looks at for its route. Those that are in the way of something are left out. */
const CANDIDATES = 24;
/** How far a creature goes from its place: this many seconds at its speed. */
const REACH_TIME = 4;
/** How far a creature goes up and down on the map, as a share of the way to the sides. */
const REACH_FLATNESS = 0.35;
/** Rest between two legs, in seconds. */
const REST = { min: 0.6, max: 2.4 };
/** Distance between two checks along a leg, in pixels. */
const CHECK_STEP = 3;

/**
 * A round trip of a creature through places around its own place. The current leg only depends on the
 * map and on the clock, so two players see a creature walk to the same places at the same time.
 */
export class CreatureRoute {
  private readonly home: Point;
  private readonly legs: Leg[];
  private readonly cycle: number;
  private readonly delay: number;

  constructor(
    private readonly placement: CreaturePlacement,
    seed: string,
    private readonly surroundings: Surroundings,
  ) {
    const { creature, x, floorY } = placement;
    const { speed } = findCreature(creature);
    const { area } = surroundings;
    const random = createRandom(`${seed}/route`);
    this.home = { x, y: floorY };
    const places = [this.home];
    // Between obstacles, only short ways are free.
    let size = 1;
    for (let index = 0; index < CANDIDATES; index++) {
      const last = places[places.length - 1];
      // Mostly to the other side, so that the ways are long.
      const side = random() < 0.8 ? (last.x > x ? -1 : 1) : random() < 0.5 ? -1 : 1;
      const reach = speed * REACH_TIME * size;
      const place = {
        x: Math.round(x + side * reach * (0.25 + 0.75 * random())),
        y: Math.round(floorY + reach * REACH_FLATNESS * (2 * random() - 1)),
      };
      const isInArea =
        place.x >= area.left && place.x <= area.right && place.y >= area.top && place.y <= area.bottom;
      // From every place, the way home is free too.
      if (isInArea && this.isFree(last, place) && this.isFree(place, this.home)) {
        places.push(place);
        size = 1;
      } else {
        size *= 0.75;
      }
    }
    this.legs = places.map((place, index) => {
      const from = places[(index || places.length) - 1];
      const rest = REST.min + (REST.max - REST.min) * random();
      return { ...place, duration: distance(from, place) / speed + rest };
    });
    this.cycle = this.legs.reduce((sum, { duration }) => sum + duration, 0);
    this.delay = random() * this.cycle;
  }

  /** How far the route leads away from home, in pixels. It is 0 if there is no room at home. */
  get reach(): number {
    return this.isFree(this.home, this.home)
      ? Math.max(...this.legs.map((leg) => distance(leg, this.home)))
      : 0;
  }

  /** Where a creature at a point goes next. The time is in seconds, the same for all players. */
  step(from: Point, time: number, seconds: number): Point {
    const { speed } = findCreature(this.placement.creature);
    let left = (time + this.delay) % this.cycle;
    let index = 0;
    while (index < this.legs.length - 1 && left >= this.legs[index].duration) {
      left -= this.legs[index].duration;
      index++;
    }
    const leg = this.legs[index];
    let target: Point = leg;
    // A new creature, or one whose route has changed, joins the route from home.
    if (distance(from, leg) / speed > leg.duration - left || !this.isFree(from, leg)) {
      if (!this.isFree(from, this.home)) {
        return this.home;
      }
      target = this.home;
    }
    const way = distance(from, target);
    const share = way > 0 ? Math.min(1, (speed * seconds) / way) : 1;
    return {
      x: from.x + (target.x - from.x) * share,
      y: from.y + (target.y - from.y) * share,
    };
  }

  /** Whether nothing is in the way on a straight line. */
  private isFree(from: Point, to: Point): boolean {
    const { obstacles, pits } = this.surroundings;
    const { width, hover } = findCreature(this.placement.creature);
    const half = width / 2;
    const left = Math.min(from.x, to.x) - half;
    const right = Math.max(from.x, to.x) + half;
    if (hover === undefined && pits.some((pit) => left < pit.right && right > pit.left)) {
      return false;
    }
    const top = Math.min(from.y, to.y) - CREATURE_DEPTH;
    const bottom = Math.max(from.y, to.y);
    const near = obstacles.filter(
      (area) => left < area.right && right > area.left && top < area.bottom && bottom > area.top,
    );
    const steps = near.length > 0 ? Math.ceil(distance(from, to) / CHECK_STEP) : 0;
    for (let step = 0; near.length > 0 && step <= steps; step++) {
      const share = steps > 0 ? step / steps : 0;
      const x = from.x + (to.x - from.x) * share;
      const y = from.y + (to.y - from.y) * share;
      const isBlocked = near.some(
        (area) =>
          x - half < area.right &&
          x + half > area.left &&
          y - CREATURE_DEPTH < area.bottom &&
          y > area.top,
      );
      if (isBlocked) {
        return false;
      }
    }
    return true;
  }
}

function distance(a: Point, b: Point): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}
