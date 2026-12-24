/** Name of the part of the address that holds the seed, as in `?map=k3x9qa`. */
const PARAMETER = 'map';
/** The maps where two players meet: `?map=friends`, and one map for each world and for debugging. */
const SHARED_MAPS = [
  'friends',
  'country-friends',
  'mountains-friends',
  'swamp-friends',
  'debug-friends',
];
/** Other spellings, so that two players who type different names still meet. */
const ALIASES: Record<string, string> = { 'mountain-friends': 'mountains-friends' };

export const isSharedMap = (seed: string): boolean => SHARED_MAPS.includes(seed);

/**
 * The seed of the map from the address of the page. Without one, a new seed is added to the address,
 * so that anyone who opens the same address gets the same map.
 */
export function readMapSeed(): string {
  const url = new URL(window.location.href);
  const existing = url.searchParams.get(PARAMETER);
  if (existing) {
    return Object.hasOwn(ALIASES, existing) ? ALIASES[existing] : existing;
  }
  const seed = Math.random().toString(36).slice(2, 8);
  url.searchParams.set(PARAMETER, seed);
  window.history.replaceState(null, '', url);
  return seed;
}
