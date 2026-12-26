/** Animations of the player. Each one has a sprite sheet with some frames. */
export const ANIMATION_FRAMES = { idle: 2, walk: 6, jump: 1, sit: 2 } as const;
export type PlayerAnimation = keyof typeof ANIMATION_FRAMES;

/** Who a player can play. */
export const CHARACTERS = ['mack', 'celia'] as const;
export type Character = (typeof CHARACTERS)[number];

/**
 * Where a player is and what the player looks like. The position is the one on the top-down map in
 * both views, so that every game can draw the player in its own view.
 */
export interface PlayerState {
  /** Clock of the sending game, in milliseconds. */
  time: number;
  x: number;
  /** Where the feet are on the map from north to south, without the height. */
  feetY: number;
  /** Height of the feet above the flat ground, in side-view pixels. Below 0 inside a pit. */
  height: number;
  /** The player is drawn in front of everything that stands north of this, and behind the rest. */
  sortY: number;
  lane: number;
  isInSideView: boolean;
  /** Whether the player passes in front of all scenery, as in the open in the side view. */
  isInFront: boolean;
  /** Whether something large in the player's own lane hides the player from the lane to the south. */
  isCoveredFromSouth: boolean;
  /** The same for someone in the lane to the north. */
  isCoveredFromNorth: boolean;
  /** A dash and a jump have the same picture, so the picture does not tell. */
  isDashing: boolean;
  /** 1 is the normal size. The player gets smaller while falling into a pit. */
  size: number;
  animation: PlayerAnimation;
  frame: number;
  facesRight: boolean;
  character: Character;
  /** Whether the cape is blue instead of red. */
  isBlue: boolean;
  /** How many electric orbs the player has cast. An older version of the game does not send this. */
  shocks?: number;
  /** Whether the player holds the cello. An older version of the game does not send this. */
  hasCello?: boolean;
}

/** Checks a message from another browser, which could contain anything. */
export function parsePlayerState(message: unknown): PlayerState | undefined {
  if (typeof message !== 'object' || message === null) {
    return undefined;
  }
  const state = message as Record<keyof PlayerState, unknown>;
  const isBetween = (value: unknown, min: number, max: number) =>
    typeof value === 'number' && value >= min && value <= max;
  const { animation } = state;
  const isValid =
    isBetween(state.time, 0, Number.MAX_SAFE_INTEGER) &&
    isBetween(state.x, -100, 10000) &&
    isBetween(state.feetY, -100, 10000) &&
    isBetween(state.height, -1000, 1000) &&
    isBetween(state.sortY, -100, 10000) &&
    isBetween(state.lane, 0, 100) &&
    isBetween(state.size, 0, 2) &&
    typeof state.isInSideView === 'boolean' &&
    typeof state.isInFront === 'boolean' &&
    typeof state.isCoveredFromSouth === 'boolean' &&
    typeof state.isCoveredFromNorth === 'boolean' &&
    typeof state.isDashing === 'boolean' &&
    typeof state.facesRight === 'boolean' &&
    typeof state.isBlue === 'boolean' &&
    (state.shocks === undefined || isBetween(state.shocks, 0, Number.MAX_SAFE_INTEGER)) &&
    (state.hasCello === undefined || typeof state.hasCello === 'boolean') &&
    CHARACTERS.some((character) => character === state.character) &&
    typeof animation === 'string' &&
    Object.hasOwn(ANIMATION_FRAMES, animation) &&
    Number.isInteger(state.frame) &&
    isBetween(state.frame, 0, ANIMATION_FRAMES[animation as PlayerAnimation] - 1);
  return isValid ? (message as PlayerState) : undefined;
}
