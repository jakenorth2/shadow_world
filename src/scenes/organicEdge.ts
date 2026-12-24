export interface EdgeStyle {
  /** Large bends: how many there are around the shape, and their size compared to the shape. */
  bends: { count: number; size: number }[];
  /** The crags: average distance between two corners, and how far a corner sticks out, in pixels. */
  cornerSpacing: number;
  cornerSize: number;
  /** The edge never bends farther in or out than this. The average shape is as large as its oval. */
  limits: { min: number; max: number };
}

/**
 * Creates the uneven, craggy edge of a pit or of raised ground inside an oval of the given size.
 * The result is the distance from the middle to the edge for every angle, where 1 is on the oval.
 */
export function createOrganicEdge(
  random: () => number,
  width: number,
  height: number,
  style: EdgeStyle,
): (angle: number) => number {
  const between = (min: number, max: number) => min + random() * (max - min);
  const bends = style.bends.map(({ count, size }) => ({
    count,
    size: size * between(0.6, 1.3),
    turn: between(0, 2 * Math.PI),
  }));
  const radius = (width + height) / 4;
  const cornerCount = Math.round((2 * Math.PI * radius) / style.cornerSpacing);
  // Straight lines between corners at uneven distances look like broken rock.
  const corners = Array.from({ length: cornerCount }, (_, index) => ({
    position: (index + between(0.1, 0.9)) / cornerCount,
    size: (between(-1, 1) * style.cornerSize) / radius,
  }));

  const steps = 720;
  const edge = Array.from({ length: steps }, (_, step) => {
    const position = step / steps;
    const angle = position * 2 * Math.PI;
    const found = corners.findIndex((corner) => corner.position > position);
    const next = corners[found < 0 ? 0 : found];
    const last = corners[((found < 0 ? 0 : found) + cornerCount - 1) % cornerCount];
    const length = (next.position - last.position + 1) % 1;
    const share = ((position - last.position + 1) % 1) / length;
    return (
      1 +
      bends.reduce((sum, { count, size, turn }) => sum + size * Math.sin(count * angle + turn), 0) +
      last.size +
      (next.size - last.size) * share
    );
  });
  // Keep the area of the oval.
  const area = edge.reduce((sum, distance) => sum + distance ** 2, 0) / steps;
  const { min, max } = style.limits;
  const scaled = edge.map((distance) => Math.min(max, Math.max(min, distance / Math.sqrt(area))));
  return (angle) => {
    const position = (angle / (2 * Math.PI) + 1) % 1;
    return scaled[Math.floor(position * steps) % steps];
  };
}
