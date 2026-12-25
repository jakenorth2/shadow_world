interface Creature {
  /** Folder with the pictures in `assets/`, if it is not `Enemies`. */
  folder?: string;
  /** Picture with all frames next to each other. */
  file: string;
  frameWidth: number;
  frameHeight: number;
  /** Pictures per second. */
  frameRate: number;
  /** Middle of the body, without a weapon, from the left edge of a frame, in pixels. */
  middle: number;
  /** Size of the body in pixels. The width is also how much ground the creature covers. */
  width: number;
  height: number;
  /** Size of the shadow on the ground from above, if the shadow is not as large as usual for the body. */
  shadow?: { width: number; height: number };
  /** Height of the bottom of the frame above the ground, for creatures that fly. */
  hover?: number;
  /** Pixels per second. */
  speed: number;
  /** The picture for walking, if there is one. Everything that is left out is as in the other picture. */
  walk?: { file: string; frameRate: number; frameWidth?: number; middle?: number };
}

/** The living things, all looking to the left. */
export const CREATURES = {
  bat: {
    file: 'Enemy 1/enemy_1', frameWidth: 32, frameHeight: 32, frameRate: 9,
    middle: 16, width: 13, height: 30, hover: 22,
    speed: 34,
  },
  giantBat: {
    file: 'Enemy 2/enemy_2', frameWidth: 32, frameHeight: 64, frameRate: 7,
    middle: 16, width: 24, height: 58, hover: 14,
    speed: 26,
  },
  spikeBat: {
    file: 'Enemy 2/enemy_2_with_spikeball', frameWidth: 32, frameHeight: 64, frameRate: 7,
    middle: 16, width: 24, height: 58, hover: 14,
    speed: 22,
  },
  mosquito: {
    file: 'Enemy 5/enemy_5', frameWidth: 32, frameHeight: 32, frameRate: 14,
    middle: 16, width: 18, height: 24, hover: 14,
    speed: 36,
  },
  crow: {
    file: 'Enemy 14/enemy_14', frameWidth: 32, frameHeight: 64, frameRate: 7,
    middle: 16, width: 22, height: 59, hover: 14,
    speed: 28,
  },
  slime: {
    file: 'Enemy 4/enemy_4', frameWidth: 16, frameHeight: 16, frameRate: 5,
    middle: 8, width: 13, height: 8,
    speed: 8,
  },
  skullSlime: {
    file: 'Enemy 4/enemy_4_big', frameWidth: 32, frameHeight: 32, frameRate: 5,
    middle: 16, width: 27, height: 17,
    speed: 6,
  },
  lizard: {
    file: 'Enemy 9/enemy_9_idle', frameWidth: 32, frameHeight: 32, frameRate: 3,
    middle: 17, width: 20, height: 19,
    speed: 18,
    walk: { file: 'Enemy 9/enemy_9_walk', frameRate: 8 },
  },
  skullSpider: {
    file: 'Enemy 12/enemy_12_idle', frameWidth: 32, frameHeight: 32, frameRate: 3,
    middle: 15, width: 22, height: 17,
    speed: 22,
    walk: { file: 'Enemy 12/enemy_12_walk', frameRate: 8 },
  },
  goblin: {
    file: 'Enemy 3/enemy_3_idle', frameWidth: 32, frameHeight: 32, frameRate: 3,
    middle: 16, width: 10, height: 18,
    speed: 24,
    walk: { file: 'Enemy 3/enemy_3_walk', frameRate: 8 },
  },
  ogre: {
    file: 'Enemy 13/enemy_13_idle', frameWidth: 64, frameHeight: 48, frameRate: 3,
    middle: 32, width: 17, height: 32,
    speed: 14,
    walk: { file: 'Enemy 13/enemy_13_walk', frameRate: 5 },
  },
  minotaur: {
    file: 'Enemy 10/enemy_10_idle', frameWidth: 48, frameHeight: 48, frameRate: 5,
    middle: 24, width: 16, height: 31,
    speed: 40,
    walk: { file: 'Enemy 10/enemy_10_run', frameRate: 10 },
  },
  ghoul: {
    file: 'Enemy 6/enemy_6_idle', frameWidth: 32, frameHeight: 32, frameRate: 3,
    middle: 16, width: 14, height: 17,
    speed: 12,
    walk: { file: 'Enemy 6/enemy_6_walk', frameRate: 5 },
  },
  skeletonSwordsman: {
    file: 'Enemy 7/enemy_7_idle', frameWidth: 32, frameHeight: 32, frameRate: 3,
    middle: 16, width: 8, height: 16,
    speed: 16,
    walk: { file: 'Enemy 7/enemy_7_walk', frameRate: 6 },
  },
  skeletonSpearman: {
    file: 'Enemy 7/2_enemy_7_idle', frameWidth: 48, frameHeight: 32, frameRate: 3,
    middle: 32, width: 8, height: 16,
    speed: 16,
    walk: { file: 'Enemy 7/2_enemy_7_walk', frameRate: 6 },
  },
  skeletonGiant: {
    file: 'Enemy 11/enemy_11_idle', frameWidth: 80, frameHeight: 32, frameRate: 5,
    middle: 48, width: 16, height: 30,
    speed: 12,
    walk: { file: 'Enemy 11/enemy_11_walk', frameRate: 5, frameWidth: 64,
    middle: 32 },
  },
  banditArcher: {
    file: 'Enemy 8/enemy_8_idle', frameWidth: 32, frameHeight: 32, frameRate: 3,
    middle: 16, width: 8, height: 16, shadow: { width: 13, height: 7 },
    speed: 24,
    walk: { file: 'Enemy 8/enemy_8_walk', frameRate: 8 },
  },
  banditSpearman: {
    file: 'Enemy 8/2_enemy_8_idle', frameWidth: 48, frameHeight: 32, frameRate: 3,
    middle: 32, width: 8, height: 16,
    speed: 24,
    walk: { file: 'Enemy 8/2_enemy_8_walk', frameRate: 8 },
  },
  girl: {
    folder: 'Girl', file: 'girl_idle', frameWidth: 64, frameHeight: 48, frameRate: 3,
    middle: 32, width: 8, height: 17, shadow: { width: 11, height: 5 },
    speed: 28,
    walk: { file: 'girl_walk', frameRate: 8 },
  },
  boy: {
    folder: 'Player/Sprite Sheet', file: 'player_idle', frameWidth: 64, frameHeight: 48, frameRate: 3,
    middle: 32, width: 8, height: 17, shadow: { width: 11, height: 5 },
    speed: 28,
    walk: { file: 'player_walk', frameRate: 8 },
  },
} satisfies Record<string, Creature>;

export type CreatureName = keyof typeof CREATURES;

export const findCreature = (name: CreatureName): Creature => CREATURES[name];

/** How far the ground that a creature covers reaches back from the feet, in pixels. */
export const CREATURE_DEPTH = 6;

export interface CreaturePlacement {
  creature: CreatureName;
  /** Middle of the body, in pixels. */
  x: number;
  /** Where the creature stands on the map, or the place on the ground below, in pixels. */
  floorY: number;
}
