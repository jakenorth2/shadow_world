/** A touch that is longer or moves farther than this is not a tap (milliseconds and CSS pixels). */
const TAP_TIME = 300;
const TAP_DISTANCE = 12;

/**
 * Reports short taps with a finger anywhere in the window, in CSS pixels, also on the invisible areas of
 * the touch controls. `isOnControls` tells whether the tap is on an area that moves the player. Returns a function
 * that stops watching.
 */
export function watchTaps(onTap: (x: number, y: number, isOnControls: boolean) => void): () => void {
  const starts = new Map<number, { x: number; y: number; time: number }>();
  const onDown = ({ pointerType, pointerId, clientX, clientY, timeStamp }: PointerEvent) => {
    if (pointerType === 'touch') {
      starts.set(pointerId, { x: clientX, y: clientY, time: timeStamp });
    }
  };
  const onUp = ({ pointerId, clientX, clientY, timeStamp, target }: PointerEvent) => {
    const start = starts.get(pointerId);
    starts.delete(pointerId);
    const isTap =
      start &&
      timeStamp - start.time <= TAP_TIME &&
      Math.hypot(clientX - start.x, clientY - start.y) <= TAP_DISTANCE;
    if (isTap) {
      const area = target instanceof Element && target.closest('.touch > div');
      // Nothing uses the area for changing the character while that is turned off.
      onTap(clientX, clientY, Boolean(area) && !(area as Element).classList.contains('character'));
    }
  };
  const onCancel = ({ pointerId }: PointerEvent) => starts.delete(pointerId);
  window.addEventListener('pointerdown', onDown, true);
  window.addEventListener('pointerup', onUp, true);
  window.addEventListener('pointercancel', onCancel, true);
  return () => {
    window.removeEventListener('pointerdown', onDown, true);
    window.removeEventListener('pointerup', onUp, true);
    window.removeEventListener('pointercancel', onCancel, true);
  };
}
