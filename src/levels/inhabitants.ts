import type { CreatureName, CreaturePlacement } from './creatures';
import { SCENERY_FRAMES, type SceneryName } from './level1';
import { createRandom } from './random';
import type { SceneryPlacement } from './scatter';

/** The creature that lives in every group of these pieces: in the neighborhoods and in the cemeteries. */
export const INHABITANTS: Partial<Record<SceneryName, CreatureName>> = {
  house: 'banditArcher',
  graves: 'bat',
};

/** How far in front of a piece the creature starts, and how far past the sides of the piece, in pixels. */
const IN_FRONT = { min: 9, max: 34 };
const BESIDE = 30;
/** A creature with less room than this for the way around looks for another place, in pixels. */
const MIN_REACH = 50;
const ATTEMPTS = 80;

/**
 * Finds a place for the creature of a group, in front of one of the houses or burial mounds. The group
 * starts with those pieces. `findReach` tells how far a creature can go from a place, or 0 if something
 * is in the way there.
 */
export function placeInhabitant(
  group: SceneryPlacement[],
  laneHeight: number,
  findReach: (placement: CreaturePlacement) => number,
  seed: string,
): CreaturePlacement | undefined {
  const [{ frame }] = group;
  const creature = INHABITANTS[frame];
  if (!creature) {
    return undefined;
  }
  const random = createRandom(seed);
  const between = (min: number, max: number) => min + Math.floor(random() * (max - min + 1));
  const pieces = group.filter((piece) => piece.frame === frame);
  let best: { placement: CreaturePlacement; reach: number } | undefined;
  for (let attempt = 0; attempt < ATTEMPTS && (best?.reach ?? 0) < MIN_REACH; attempt++) {
    const piece = pieces[Math.floor(random() * pieces.length)];
    const placement: CreaturePlacement = {
      creature,
      x: piece.x + between(-BESIDE, SCENERY_FRAMES[frame].width + BESIDE),
      floorY: piece.floorY + between(IN_FRONT.min, IN_FRONT.max),
    };
    // In the same lane as the piece, so that the side view shows both together.
    const isInLane =
      Math.floor(placement.floorY / laneHeight) === Math.floor(piece.floorY / laneHeight);
    const reach = isInLane || attempt >= ATTEMPTS / 2 ? findReach(placement) : 0;
    if (reach > (best?.reach ?? 0)) {
      best = { placement, reach };
    }
  }
  return best?.placement;
}
