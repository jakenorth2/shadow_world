/** The characters who can talk in gameEvents.txt, by the name that the file uses. */
export const SPEAKERS = {
  mack: { name: 'Mack', portrait: 'assets/Mack/mack_portrait.png' },
} as const;
export type Speaker = keyof typeof SPEAKERS;

export const isSpeaker = (name: string): name is Speaker => Object.hasOwn(SPEAKERS, name);
