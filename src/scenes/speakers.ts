/**
 * The characters who can talk in gameEvents.txt, by the name that the file uses. The width is the one of the
 * picture, in pixels.
 */
export const SPEAKERS = {
  mack: { name: 'Mack', portrait: 'assets/Mack/mack_portrait.png', width: 8 },
  celia: { name: 'Celia', portrait: 'assets/Celia/celia_portrait.png', width: 10 },
} as const;
export type Speaker = keyof typeof SPEAKERS;

export const isSpeaker = (name: string): name is Speaker => Object.hasOwn(SPEAKERS, name);
