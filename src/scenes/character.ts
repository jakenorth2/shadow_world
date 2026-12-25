import { CHARACTERS, type Character } from '../multiplayer/playerState';

const STORAGE_KEY = 'shadow-world-character';

export const otherCharacter = (character: Character): Character => (character === 'boy' ? 'girl' : 'boy');

/** The character from the last visit, or the boy. */
export function loadCharacter(): Character {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    return CHARACTERS.find((character) => character === saved) ?? 'boy';
  } catch {
    return 'boy';
  }
}

export function saveCharacter(character: Character): void {
  try {
    localStorage.setItem(STORAGE_KEY, character);
  } catch {
    // Without storage, the choice only lasts until the page closes.
  }
}
