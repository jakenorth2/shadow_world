/** Name of the part of the address that holds the seed, as in `?map=k3x9qa`. */
const PARAMETER = 'map';
/** The only map where two players meet, at `?map=friends`. */
const SHARED_MAP = 'friends';

export const isSharedMap = (seed: string): boolean => seed === SHARED_MAP;

/**
 * The seed of the map from the address of the page. Without one, a new seed is added to the address,
 * so that anyone who opens the same address gets the same map.
 */
export function readMapSeed(): string {
  const url = new URL(window.location.href);
  const existing = url.searchParams.get(PARAMETER);
  if (existing) {
    return existing;
  }
  const seed = Math.random().toString(36).slice(2, 8);
  url.searchParams.set(PARAMETER, seed);
  window.history.replaceState(null, '', url);
  return seed;
}
