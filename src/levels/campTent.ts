import { GROUND_ROW, SCENERY_FRAMES } from './level1';
import { createRandom } from './random';
import { coverArea, coverPicture, hasGap, type Area, type SceneryPlacement, type TerrainPlacement } from './scatter';
import { FIXED_SCENERY } from './worlds';

/** Room between the tent and the bonfire from left to right, in pixels. */
const BESIDE = { min: 4, max: 22 };
/** How far the tent stands to the north of the bonfire, in pixels. */
const NORTH = { min: 18, max: 40 };
/** Room for the cello between the tent and the western edge of the map, in pixels. */
const CELLO_ROOM = SCENERY_FRAMES.cello.width + 3;
const ATTEMPTS = 60;

/**
 * Places a tent to the north-west or north-east of the bonfire, with the opening towards the fire. The
 * tent is never straight behind the bonfire, because the side view would show the tent in the flames.
 */
export function placeCampTent(
  tileSize: number,
  laneHeight: number,
  terrain: TerrainPlacement[],
  seed: string,
): SceneryPlacement[] {
  const fire = FIXED_SCENERY.find(({ frame }) => frame === 'bonfire');
  if (!fire) {
    return [];
  }
  const random = createRandom(seed);
  const between = (min: number, max: number) => min + Math.floor(random() * (max - min + 1));
  const obstacles = terrain.map((feature) => coverArea(feature, tileSize));
  /** Whether the tent would hang over a pit in the side view, which shows the whole lane at once. */
  const isOverPit = ({ left, right }: Area, floorY: number) =>
    terrain.some(
      ({ x, width, top, mapY }) =>
        top === GROUND_ROW &&
        Math.floor(mapY / laneHeight) === Math.floor(floorY / laneHeight) &&
        left < (x + width) * tileSize &&
        right > x * tileSize,
    );
  for (let attempt = 0; attempt < ATTEMPTS; attempt++) {
    const isWest = random() < 0.5;
    const gap = between(BESIDE.min, BESIDE.max);
    const tent: SceneryPlacement = {
      frame: 'tent',
      x: isWest
        ? Math.max(CELLO_ROOM, fire.x - gap - SCENERY_FRAMES.tent.width)
        : fire.x + SCENERY_FRAMES.bonfire.width + gap,
      floorY: fire.floorY - between(NORTH.min, NORTH.max),
      // The opening is on the left side of the picture.
      isFlipped: isWest,
    };
    const area = coverPicture(tent);
    if (hasGap(area, obstacles) && !isOverPit(area, tent.floorY)) {
      return [tent];
    }
  }
  return [];
}
