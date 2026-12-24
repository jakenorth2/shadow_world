interface Creature {
  /** Picture with all frames next to each other, in `assets/Enemies/`. */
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
  /** Height of the bottom of the frame above the ground, for creatures that fly. */
  hover?: number;
}

/** The living things from the artwork, standing or flying in one place. */
export const CREATURES = {
  bat: { file: 'Enemy 1/enemy_1', frameWidth: 32, frameHeight: 32, frameRate: 9, middle: 16, width: 13, height: 30, hover: 22 },
  giantBat: { file: 'Enemy 2/enemy_2', frameWidth: 32, frameHeight: 64, frameRate: 7, middle: 16, width: 24, height: 58, hover: 14 },
  spikeBat: { file: 'Enemy 2/enemy_2_with_spikeball', frameWidth: 32, frameHeight: 64, frameRate: 7, middle: 16, width: 24, height: 58, hover: 14 },
  mosquito: { file: 'Enemy 5/enemy_5', frameWidth: 32, frameHeight: 32, frameRate: 14, middle: 16, width: 18, height: 24, hover: 14 },
  crow: { file: 'Enemy 14/enemy_14', frameWidth: 32, frameHeight: 64, frameRate: 7, middle: 16, width: 22, height: 59, hover: 14 },
  slime: { file: 'Enemy 4/enemy_4', frameWidth: 16, frameHeight: 16, frameRate: 5, middle: 8, width: 13, height: 8 },
  skullSlime: { file: 'Enemy 4/enemy_4_big', frameWidth: 32, frameHeight: 32, frameRate: 5, middle: 16, width: 27, height: 17 },
  lizard: { file: 'Enemy 9/enemy_9_idle', frameWidth: 32, frameHeight: 32, frameRate: 3, middle: 17, width: 20, height: 19 },
  skullSpider: { file: 'Enemy 12/enemy_12_idle', frameWidth: 32, frameHeight: 32, frameRate: 3, middle: 15, width: 22, height: 17 },
  goblin: { file: 'Enemy 3/enemy_3_idle', frameWidth: 32, frameHeight: 32, frameRate: 3, middle: 16, width: 10, height: 18 },
  ogre: { file: 'Enemy 13/enemy_13_idle', frameWidth: 64, frameHeight: 48, frameRate: 3, middle: 32, width: 17, height: 32 },
  minotaur: { file: 'Enemy 10/enemy_10_idle', frameWidth: 48, frameHeight: 48, frameRate: 5, middle: 24, width: 16, height: 31 },
  ghoul: { file: 'Enemy 6/enemy_6_idle', frameWidth: 32, frameHeight: 32, frameRate: 3, middle: 16, width: 14, height: 17 },
  skeletonSwordsman: { file: 'Enemy 7/enemy_7_idle', frameWidth: 32, frameHeight: 32, frameRate: 3, middle: 16, width: 8, height: 16 },
  skeletonSpearman: { file: 'Enemy 7/2_enemy_7_idle', frameWidth: 48, frameHeight: 32, frameRate: 3, middle: 32, width: 8, height: 16 },
  skeletonGiant: { file: 'Enemy 11/enemy_11_idle', frameWidth: 80, frameHeight: 32, frameRate: 5, middle: 48, width: 16, height: 30 },
  banditArcher: { file: 'Enemy 8/enemy_8_idle', frameWidth: 32, frameHeight: 32, frameRate: 3, middle: 16, width: 8, height: 16 },
  banditSpearman: { file: 'Enemy 8/2_enemy_8_idle', frameWidth: 48, frameHeight: 32, frameRate: 3, middle: 32, width: 8, height: 16 },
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
