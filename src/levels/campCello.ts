import { GROUND_ROW, SCENERY_FRAMES } from './level1';
import {
  coverArea,
  coverPicture,
  hasGap,
  type Area,
  type SceneryPlacement,
  type TerrainPlacement,
} from './scatter';
import { FIXED_SCENERY } from './worlds';

/** Room between the cello and the tent from left to right, in pixels. The nearest free place wins. */
const BESIDE = { min: 3, max: 90, step: 3 };
/** How far the cello stands to the south of the tent, in pixels, from the best place on. */
const SOUTH = [3, 6, 0, 10, 14, -4, -8];
/** Room between the cello and everything else, in pixels. */
const ROOM = 2;

/**
 * Places a cello beside the tent at the bonfire, on the free place that is nearest to the tent. All other
 * scenery has a place already, so the cello does not move anything. Without a tent, the cello stands
 * beside the bonfire.
 */
export function placeCampCello(
  tileSize: number,
  laneHeight: number,
  terrain: TerrainPlacement[],
  camp: SceneryPlacement[],
  scenery: SceneryPlacement[],
): SceneryPlacement[] {
  const neighbor = camp[0] ?? FIXED_SCENERY.find(({ frame }) => frame === 'bonfire');
  if (!neighbor) {
    return [];
  }
  const { width } = SCENERY_FRAMES.cello;
  const neighborArea = coverPicture(neighbor);
  const laneOf = (y: number) => Math.floor(y / laneHeight);
  const lane = laneOf(neighbor.floorY);
  const obstacles = [
    ...terrain.map((feature) => coverArea(feature, tileSize)),
    ...scenery.map(coverPicture),
  ];
  // The side view shows the whole lane at once, so nothing in the lane may cover the cello.
  const isBeside = (left: number, right: number, area: Area) =>
    area.right + ROOM <= left || right + ROOM <= area.left;
  const pits = terrain.filter(({ top, mapY }) => top === GROUND_ROW && laneOf(mapY) === lane);
  const inLane = [
    ...terrain.filter(({ mapY }) => laneOf(mapY) === lane).map((feature) => coverArea(feature, tileSize)),
    ...scenery.filter(({ floorY }) => laneOf(floorY) === lane).map(coverPicture),
  ];

  // Where the lane is too crowded, only the pits still matter for the side view.
  for (const hidden of [inLane, pits.map((pit) => coverArea(pit, tileSize))]) {
    for (let gap = BESIDE.min; gap <= BESIDE.max; gap += BESIDE.step) {
      for (const south of SOUTH) {
        // The bow is on the right side of the picture, and always lies on the side away from the tent.
        for (const isFlipped of [false, true]) {
          const cello: SceneryPlacement = {
            frame: 'cello',
            x: isFlipped ? neighborArea.left - gap - width : neighborArea.right + gap,
            floorY: neighbor.floorY + south,
            isFlipped,
          };
          const area = coverPicture(cello);
          if (
            cello.x >= 0 &&
            laneOf(cello.floorY) === lane &&
            hasGap(area, obstacles, ROOM) &&
            hidden.every((other) => isBeside(area.left, area.right, other))
          ) {
            return [cello];
          }
        }
      }
    }
  }
  return [];
}
