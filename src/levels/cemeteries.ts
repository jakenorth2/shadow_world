import { SCENERY_FRAMES } from './level1';
import { createRandom } from './random';
import { coverArea, coverPicture, hasGap, type SceneryPlacement, type TerrainPlacement } from './scatter';
import { FIXED_SCENERY, WORLD } from './worlds';

const MOUND = SCENERY_FRAMES.graves;

/** The rows that a cemetery can have, from back to front, for each number of burial mounds. */
const LAYOUTS: Record<number, number[][]> = {
  2: [[2], [1, 1]],
  3: [[2, 1], [1, 2]],
  4: [[2, 2], [3, 1], [1, 3]],
};
/** Room between two burial mounds in a row, in pixels. */
const ROOM = { min: 9, max: 24 };
/** From the front of a row to the front of the next row, in pixels. */
const ROW_DISTANCE = { min: 52, max: 63 };
/** How far a burial mound stands in front of or behind the middle of the row, at most, in pixels. */
const UNEVEN = 5;
/** How far every second row is shifted to the side, in pixels. */
const ROW_SHIFT = { min: 20, max: 40 };
/** Least distance between two cemeteries, in pixels. */
const APART = 600;
const ATTEMPTS = 1000;

/** Places the cemeteries of the map: a few burial mounds in staggered, uneven rows. */
export function placeCemeteries(
  mapSize: number,
  tileSize: number,
  terrain: TerrainPlacement[],
  neighborhoods: SceneryPlacement[],
  seed: string,
): SceneryPlacement[][] {
  // Separate random numbers, so that the cemeteries do not depend on the rest of the scenery.
  const random = createRandom(seed);
  const between = (min: number, max: number) => min + Math.floor(random() * (max - min + 1));
  const obstacles = [
    ...terrain.map((feature) => coverArea(feature, tileSize)),
    ...[...FIXED_SCENERY, ...neighborhoods].map(coverPicture),
  ];

  const createCemetery = (rows: number[]): SceneryPlacement[] => {
    const left = between(0, mapSize - MOUND.width);
    const shift = (random() < 0.5 ? -1 : 1) * between(ROW_SHIFT.min, ROW_SHIFT.max);
    let floorY = between(MOUND.height, mapSize);
    return rows.flatMap((length, row) => {
      let x = left + (row % 2) * shift;
      floorY += row > 0 ? between(ROW_DISTANCE.min, ROW_DISTANCE.max) : 0;
      return Array.from({ length }, (): SceneryPlacement => {
        const mound: SceneryPlacement = {
          frame: 'graves',
          x,
          floorY: floorY + between(-UNEVEN, UNEVEN),
          isFlipped: random() < 0.5,
        };
        x += MOUND.width + between(ROOM.min, ROOM.max);
        return mound;
      });
    });
  };

  const { count, mounds } = WORLD.cemeteries;
  const cemeteries: SceneryPlacement[][] = [];
  const total = between(count.min, count.max);
  for (let placed = 0; placed < total; placed++) {
    const layouts = LAYOUTS[between(mounds.min, mounds.max)];
    const rows = layouts[Math.floor(random() * layouts.length)];
    for (let attempt = 0; attempt < ATTEMPTS; attempt++) {
      const cemetery = createCemetery(rows);
      const [first] = cemetery;
      const isApart = cemeteries.every(
        ([other]) => Math.hypot(other.x - first.x, other.floorY - first.floorY) >= APART,
      );
      const hasRoom = cemetery.map(coverPicture).every(
        (area) =>
          area.left >= 0 &&
          area.right <= mapSize &&
          area.top >= 0 &&
          area.bottom <= mapSize &&
          hasGap(area, obstacles),
      );
      if (isApart && hasRoom) {
        cemeteries.push(cemetery);
        break;
      }
    }
  }
  return cemeteries;
}
