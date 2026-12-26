import type { Point } from './creatureRoutes';

/** Where a character is on the map, and how high above the flat ground, in pixels. */
export interface Position extends Point {
  lift?: number;
  isInAir?: boolean;
}

/** How high the ground is at a place in the side view. A pit has no ground. */
export type FindGround = (x: number) => number | undefined;

interface Jumping {
  gravity: number;
  jumpSpeed: number;
}

/** Length of one step of the calculation, in seconds. Short, so that slow devices get the same jumps. */
const STEP_TIME = 1 / 120;
/** How far before a pit or higher ground a character jumps, in pixels. */
const JUMP_DISTANCE = 8;
/** Half the width of the feet, in pixels. */
const FOOT = 4;
/** A character who gets this near to the height of the flat ground above a pit jumps again, in pixels. */
const LOWEST = 6;

abstract class Move {
  /** Ends when the move is over. */
  readonly end: Promise<void>;
  protected finish!: () => void;

  constructor() {
    this.end = new Promise((resolve) => (this.finish = resolve));
  }
}

/** Walks along the side view to a place, and jumps over pits and onto higher ground. */
export class SideWalk extends Move {
  private speedY = 0;
  private isInAir = false;

  constructor(
    private readonly target: number,
    private lift: number,
    private readonly speed: number,
    private readonly findGround: FindGround,
    private readonly jumping: Jumping,
  ) {
    super();
  }

  step({ x, y }: Point, _time: number, seconds: number): Position {
    let place = x;
    for (let left = seconds; left > 0; left -= STEP_TIME) {
      place = this.move(place, Math.min(left, STEP_TIME));
    }
    if (place === this.target && !this.isInAir) {
      this.finish();
    }
    return { x: place, y, lift: this.lift, isInAir: this.isInAir };
  }

  private move(x: number, seconds: number): number {
    const { target, findGround } = this;
    const direction = Math.sign(target - x);
    const isBlocked = (place: number) => (findGround(place) ?? 0) > this.lift + 1;
    if (!this.isInAir && direction !== 0) {
      const ahead = x + direction * Math.min(JUMP_DISTANCE, Math.abs(target - x));
      if (findGround(ahead) === undefined || isBlocked(ahead)) {
        this.jump();
      }
    }
    const way = Math.min(this.speed * seconds, Math.abs(target - x));
    const isStopped = direction !== 0 && isBlocked(x + direction * (way + FOOT));
    const next = isStopped ? x : x + direction * way;

    const ground = findGround(next);
    if (!this.isInAir && (ground === undefined || ground < this.lift)) {
      this.isInAir = true;
    }
    if (this.isInAir) {
      this.speedY -= this.jumping.gravity * seconds;
      this.lift += this.speedY * seconds;
      const isFalling = this.speedY <= 0;
      if (isFalling && ground !== undefined && this.lift <= ground) {
        this.lift = ground;
        this.speedY = 0;
        this.isInAir = false;
      } else if (isFalling && ((ground === undefined && this.lift < LOWEST) || isStopped)) {
        // The pit is too wide or the ground too high for one jump.
        this.jump();
      }
    }
    return next;
  }

  private jump(): void {
    this.speedY = this.jumping.jumpSpeed;
    this.isInAir = true;
  }
}

/** Dashes straight through the air, and then falls to a place on the ground. */
export class AirDash extends Move {
  private speedY = 0;
  private isFalling = false;
  private lift: number;
  private readonly fallWay: number;

  constructor(
    private readonly target: number,
    private readonly ground: number,
    height: number,
    private readonly speeds: { dash: number; fall: number; gravity: number },
  ) {
    super();
    this.lift = ground + height;
    this.fallWay = speeds.fall * Math.sqrt((2 * height) / speeds.gravity);
  }

  /** The least distance to the target at the start. */
  get length(): number {
    return 2 * this.fallWay;
  }

  step({ x, y }: Point, _time: number, seconds: number): Position {
    const direction = Math.sign(this.target - x);
    let left = Math.abs(this.target - x);
    if (!this.isFalling) {
      left = Math.max(left - this.speeds.dash * seconds, this.fallWay);
      this.isFalling = left === this.fallWay;
    } else if (this.lift > this.ground) {
      left = Math.max(left - this.speeds.fall * seconds, 0);
      this.speedY += this.speeds.gravity * seconds;
      this.lift = Math.max(this.lift - this.speedY * seconds, this.ground);
    }
    if (this.isFalling && this.lift === this.ground) {
      this.finish();
      return { x: this.target, y, lift: this.lift, isInAir: false };
    }
    return { x: this.target - direction * left, y, lift: this.lift, isInAir: true };
  }
}
