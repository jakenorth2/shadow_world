/** What a pixel on top of a platform made of boards shows. */
export enum BoardMark {
  None,
  /** Line between two boards. */
  Seam,
  /** Crack or chip in a board. */
  Damage,
}

/** Ways in which the line between two boards can look. Every platform gets a shuffled mix. */
const SEAM_STYLES = ['straight', 'broken', 'incomplete', 'straight', 'rough', 'broken'] as const;

const between = (low: number, high: number) => low + Math.floor(Math.random() * (high - low + 1));

function shuffle<T>(items: readonly T[]): T[] {
  return items
    .map((item) => ({ item, order: Math.random() }))
    .sort((a, b) => a.order - b.order)
    .map(({ item }) => item);
}

/**
 * Lays old, damaged boards from the back to the front of a platform. `seams` are the columns between
 * the boards. The result has a mark for every pixel, row by row from the back.
 */
export function createBoards(width: number, rows: number, seams: number[]): Uint8Array {
  const marks = new Uint8Array(width * rows);
  const set = (x: number, y: number, mark: BoardMark) => {
    if (x >= 0 && x < width && y >= 0 && y < rows) {
      marks[y * width + x] = mark;
    }
  };

  const styles = shuffle(seams.map((_, index) => SEAM_STYLES[index % SEAM_STYLES.length]));
  seams.forEach((seam, index) => {
    const style = styles[index];
    // A broken line has a gap on the way. An incomplete line stops before one of the ends.
    let gap = { start: 0, end: 0 };
    if (style === 'broken') {
      const start = between(3, rows - 12);
      gap = { start, end: start + between(4, 8) };
    } else if (style === 'incomplete') {
      const length = between(Math.round(rows * 0.3), Math.round(rows * 0.5));
      gap = Math.random() < 0.5 ? { start: 0, end: length } : { start: rows - length, end: rows };
    }
    for (let y = 0; y < rows; y++) {
      if (y >= gap.start && y < gap.end) {
        continue;
      }
      set(seam, y, BoardMark.Seam);
      if (style === 'rough' && Math.random() < 0.35) {
        set(seam + (Math.random() < 0.5 ? -1 : 1), y, BoardMark.Seam);
      }
    }
  });

  // A few boards are cracked right across, or have a chip out of the side.
  const damaged = shuffle(seams.slice(0, -1).map((seam, index) => [seam, seams[index + 1]]));
  damaged.slice(0, between(2, 4)).forEach(([left, right], index) => {
    const y = between(Math.round(rows * 0.25), Math.round(rows * 0.75));
    if (index % 2 === 0) {
      let crackY = y;
      for (let x = left + 1; x < right; x++) {
        set(x, crackY, BoardMark.Damage);
        crackY += between(-1, 1);
      }
    } else {
      const length = between(2, 3);
      for (let row = 0; row < length; row++) {
        set(left + 1, y + row, BoardMark.Damage);
      }
      set(left + 2, y + between(0, length - 1), BoardMark.Damage);
    }
  });
  return marks;
}

/** Lays the same kind of boards from the left to the right. `seams` are the rows between the boards. */
export function createHorizontalBoards(width: number, rows: number, seams: number[]): Uint8Array {
  const turned = createBoards(rows, width, seams);
  return Uint8Array.from({ length: width * rows }, (_, index) => {
    const x = index % width;
    const y = Math.floor(index / width);
    return turned[x * rows + y];
  });
}
