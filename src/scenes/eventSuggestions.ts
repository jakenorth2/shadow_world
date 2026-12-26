import { SPEAKERS } from './speakers.ts';

export const ORDINALS = [
  'first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth',
];
export const SPAWN_NEXT = 'next whole note in note progression spawns in game';

const EVENTS = [
  'on game start:',
  ...[...ORDINALS, 'any other'].map((which) => `on player collect ${which} music note:`),
];
const TALKERS = ['message', 'msg', ...Object.keys(SPEAKERS)];
const INSTRUCTIONS = [
  'note disappears',
  'note fades out',
  'note plays',
  SPAWN_NEXT,
  'camera side',
  'camera top down',
  'disable player controls',
  'enable player controls',
  ...TALKERS.map((word) => `${word} "Any text"`),
  'timeout 5s',
  'celia walk from bottom right window to right side of mack',
  'celia walks off camera from the direction she came',
  'celia walks off screen to the left',
  'celia air dashes in from left side of window landing on ground to left of mack',
  'if camera is top down...',
  'if camera is side...',
];
/** A line with more typing mistakes than this could mean anything. */
const MOST_MISTAKES = 3;

/** How many letters are wrong, missing, extra or swapped with the next letter. */
export function countMistakes(from: string, to: string): number {
  const rows = [Array.from({ length: to.length + 1 }, (_, column) => column)];
  for (let row = 1; row <= from.length; row++) {
    rows.push([row]);
    for (let column = 1; column <= to.length; column++) {
      const isSame = from[row - 1] === to[column - 1];
      let count = Math.min(
        rows[row - 1][column] + 1,
        rows[row][column - 1] + 1,
        rows[row - 1][column - 1] + (isSame ? 0 : 1),
      );
      if (row > 1 && column > 1 && from[row - 1] === to[column - 2] && from[row - 2] === to[column - 1]) {
        count = Math.min(count, rows[row - 2][column - 2] + 1);
      }
      rows[row].push(count);
    }
  }
  return rows[from.length][to.length];
}

/** The option with the fewest typing mistakes, or an option of which only the beginning is there. */
function findNearest(text: string, options: string[]): string | undefined {
  const typed = text.toLowerCase();
  const most = Math.min(MOST_MISTAKES, Math.floor(typed.length / 3));
  const [best] = options
    .map((option) => ({ option, mistakes: countMistakes(typed, option.toLowerCase()) }))
    .filter(({ mistakes }) => mistakes <= most)
    .sort((a, b) => a.mistakes - b.mistakes);
  const unfinished = options.filter((option) => option.toLowerCase().startsWith(typed));
  return best?.option ?? (typed.length >= 3 && unfinished.length === 1 ? unfinished[0] : undefined);
}

export const suggestEvent = (line: string): string | undefined => findNearest(line, EVENTS);

export function suggestInstruction(line: string): string | undefined {
  // Words that someone says, perhaps without one of the quotes.
  const speech = /^([a-z]*)\s*:?\s*"([^"]*)"?$/i.exec(line) ?? /^([a-z]+)\s*:?\s+([^"]+)"$/i.exec(line);
  if (speech) {
    const [, word, text] = speech;
    const talker = word ? findNearest(word, TALKERS) : 'msg';
    return talker && text ? `${talker} "${text.trim()}"` : undefined;
  }
  const timeout = /^([a-z]+)\s*:?\s*(\d+(?:\.\d+)?)\s*([a-z]*)$/i.exec(line);
  if (timeout) {
    const [, word, time, unit] = timeout;
    return findNearest(word, ['timeout']) && `timeout ${time}${/^m/i.test(unit) ? 'm' : 's'}`;
  }
  return findNearest(line, INSTRUCTIONS);
}
