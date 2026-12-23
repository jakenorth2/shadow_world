import { GROUND, SCENERY_BASES, SCENERY_COUNTS, SCENERY_FRAMES, type SceneryName } from './level1';

/** Space to keep between two pieces, in pixels. */
const GAP = 10;
/** Farthest a piece may slide sideways to find solid ground in the side view, in pixels. */
const MAX_SIDE_SLIDE = 48;
const MAX_ATTEMPTS = 200;

export interface SceneryPlacement {
  frame: SceneryName;
  /** Left edge on the top-down map. */
  x: number;
  /** Where the piece stands on the top-down map. */
  floorY: number;
  /** Left edge in the side view, where the piece has to stand clear of pits and steps. */
  sideX: number;
  /** Ground row that the piece stands on in the side view. */
  ground: number;
}

/** Scatters the scenery over a square map. Every call gives a different result. */
export function scatterScenery(mapSize: number, tileSize: number): SceneryPlacement[] {
  const placements: SceneryPlacement[] = [];
  // Place the widest pieces first, while there is still plenty of room.
  const names = (Object.keys(SCENERY_COUNTS) as SceneryName[]).sort(
    (a, b) => SCENERY_FRAMES[b].width - SCENERY_FRAMES[a].width,
  );

  for (const frame of names) {
    const { width, height } = SCENERY_FRAMES[frame];
    for (let count = 0; count < SCENERY_COUNTS[frame]; count++) {
      for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
        const x = randomInteger(0, mapSize - width);
        const floorY = randomInteger(height + GAP, mapSize - GAP);
        const side = findSideSpot(frame, x, mapSize, tileSize);
        const hasRoom = placements.every((other) => {
          const size = SCENERY_FRAMES[other.frame];
          return (
            x + width + GAP <= other.x ||
            other.x + size.width + GAP <= x ||
            floorY + GAP <= other.floorY - size.height ||
            other.floorY + GAP <= floorY - height
          );
        });
        if (side && Math.abs(side.sideX - x) <= MAX_SIDE_SLIDE && hasRoom) {
          placements.push({ frame, x, floorY, ...side });
          break;
        }
      }
    }
  }
  return placements;
}

/** Finds the nearest place where the whole base of a piece stands on one level stretch of ground. */
function findSideSpot(frame: SceneryName, x: number, mapSize: number, tileSize: number) {
  const bases = SCENERY_BASES[frame];
  const baseLeft = Math.min(...bases.map((base) => base.x));
  const baseRight = Math.max(...bases.map((base) => base.x + base.width));

  let best: { sideX: number; ground: number } | undefined;
  for (const area of GROUND) {
    const min = Math.max(0, area.x * tileSize - baseLeft);
    const max = Math.min(
      mapSize - SCENERY_FRAMES[frame].width,
      (area.x + area.width) * tileSize - baseRight,
    );
    if (min > max) {
      continue;
    }
    const sideX = Math.min(Math.max(x, min), max);
    if (!best || Math.abs(sideX - x) < Math.abs(best.sideX - x)) {
      best = { sideX, ground: area.top };
    }
  }
  return best;
}

function randomInteger(min: number, max: number): number {
  return min + Math.floor(Math.random() * (max - min + 1));
}
