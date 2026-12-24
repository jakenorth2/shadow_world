import type { SnowSettings } from '../levels/worlds';

/** Time until the wind between the gusts changes to another strength, in seconds. */
const CHANGE_TIME = { min: 3, max: 6 };
/** Times of the three parts of a gust, in seconds. A gust comes quickly, and dies down slowly. */
const GUST_RISE = { min: 0.8, max: 1.6 };
const GUST_HOLD = { min: 0.8, max: 2.2 };
const GUST_FALL = { min: 1.8, max: 3 };
/** The strength of a gust, and the time until the next one, compared to the average. */
const GUST_STRENGTH = { min: 0.7, max: 1.3 };
const GUST_PAUSE = { min: 0.6, max: 1.4 };

interface Range {
  min: number;
  max: number;
}

interface Gust {
  time: number;
  rise: number;
  hold: number;
  fall: number;
  strength: number;
}

// The weather is only decoration, so these numbers do not come from the seed of the map.
const pick = ({ min, max }: Range) => min + Math.random() * (max - min);
const mix = (from: number, to: number, share: number) => from + (to - from) * share;
const smooth = (share: number) => share * share * (3 - 2 * share);

/** Wind that changes every few seconds between calm and a breeze, with a strong gust now and then. */
export class Wind {
  /** Strength at the moment. Below 0 the wind blows to the left. */
  strength: number;
  /** The slow change between the gusts. */
  private change: { from: number; to: number; time: number; duration: number };
  private gust?: Gust;
  private untilGust: number;

  constructor(private readonly settings: SnowSettings) {
    this.strength = settings.calm;
    this.change = { from: settings.calm, to: settings.calm, time: 0, duration: pick(CHANGE_TIME) };
    this.untilGust = settings.gustEvery * pick(GUST_PAUSE);
  }

  update(seconds: number): void {
    const { calm, breeze, gust: gustStrength, gustEvery } = this.settings;
    const { change } = this;
    change.time += seconds;
    if (change.time >= change.duration) {
      this.change = {
        from: change.to,
        to: mix(calm, breeze, Math.random()),
        time: 0,
        duration: pick(CHANGE_TIME),
      };
    }
    const { from, to, time, duration } = this.change;
    const base = mix(from, to, smooth(time / duration));

    // The pause goes on during a gust, because the pause counts from one start to the next.
    this.untilGust -= seconds;
    if (this.untilGust <= 0 && !this.gust) {
      this.untilGust = gustEvery * pick(GUST_PAUSE);
      this.gust = {
        time: 0,
        rise: pick(GUST_RISE),
        hold: pick(GUST_HOLD),
        fall: pick(GUST_FALL),
        strength: gustStrength * pick(GUST_STRENGTH),
      };
    }
    this.strength = base;
    if (this.gust) {
      const { gust } = this;
      gust.time += seconds;
      const falling = (gust.time - gust.rise - gust.hold) / gust.fall;
      if (falling >= 1) {
        this.gust = undefined;
        return;
      }
      const share = Math.min(1, gust.time / gust.rise, 1 - falling);
      this.strength = mix(base, gust.strength, smooth(share));
    }
  }
}
