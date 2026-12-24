import type { PlayerState } from './playerState';

/** The friend is shown this far in the past, so that there is a next position to move to. */
const DELAY = 100;
/** Farther than this between two messages is a jump to another place, not a movement, in pixels. */
const LONGEST_STEP = 120;

/** Turns the messages, which arrive a few times per second, into a smooth movement. */
export class FriendMotion {
  private states: PlayerState[] = [];
  /** Difference between the clocks of the two games, including the shortest time of a message. */
  private clockOffset = Infinity;

  add(state: PlayerState, now: number): void {
    const last = this.states[this.states.length - 1];
    // Messages can arrive in the wrong order.
    if (last && state.time <= last.time) {
      return;
    }
    // Rise slowly, in case the clocks drift apart.
    this.clockOffset = Math.min(this.clockOffset + 0.5, now - state.time);
    this.states.push(state);
  }

  clear(): void {
    this.states = [];
    this.clockOffset = Infinity;
  }

  /** The state to draw now, or nothing before the first message. */
  at(now: number): PlayerState | undefined {
    const time = now - this.clockOffset - DELAY;
    while (this.states.length > 1 && this.states[1].time <= time) {
      this.states.shift();
    }
    const [from, to] = this.states;
    if (!from || !to || time <= from.time) {
      return from;
    }
    if (Math.hypot(to.x - from.x, to.feetY - from.feetY) > LONGEST_STEP) {
      return from;
    }
    const share = (time - from.time) / (to.time - from.time);
    const mix = (key: 'x' | 'feetY' | 'height' | 'size') => from[key] + (to[key] - from[key]) * share;
    return { ...from, x: mix('x'), feetY: mix('feetY'), height: mix('height'), size: mix('size') };
  }
}
