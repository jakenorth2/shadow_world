import { CHARACTERS, type Character } from '../multiplayer/playerState';

const STORAGE_KEY = 'shadow-world-character';

export const otherCharacter = (character: Character): Character => (character === 'mack' ? 'celia' : 'mack');

/** The character from the last visit, or Mack. */
export function loadCharacter(): Character {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === 'girl') {
      // Saved before Celia had a name.
      return 'celia';
    }
    return CHARACTERS.find((character) => character === saved) ?? 'mack';
  } catch {
    return 'mack';
  }
}

export function saveCharacter(character: Character): void {
  try {
    localStorage.setItem(STORAGE_KEY, character);
  } catch {
    // Without storage, the choice only lasts until the page closes.
  }
}
