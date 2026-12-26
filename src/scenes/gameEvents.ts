import { ORDINALS, SPAWN_NEXT, countMistakes, suggestEvent, suggestInstruction } from './eventSuggestions.ts';
import { isSpeaker, type Speaker } from './speakers.ts';

/** A corner of the window. */
export interface Corner {
  vertical: 'top' | 'bottom';
  horizontal: 'left' | 'right';
}

/** One line of an event in gameEvents.txt. */
export type Instruction = Action & {
  /** Whether the line ends with "->", so that the next line waits until this one has finished. */
  isAwaited: boolean;
};

type Action =
  | { kind: 'disappear' | 'play' | 'spawnNext' }
  | { kind: 'fadeOut'; seconds: number }
  | { kind: 'message'; text: string; speaker?: Speaker }
  | { kind: 'timeout'; seconds: number }
  | { kind: 'camera'; view: 'side' | 'topDown' }
  | { kind: 'controls'; isEnabled: boolean }
  /** The target is the character of the player. */
  | { kind: 'walkOn'; walker: Speaker; from: Corner; side: 'left' | 'right'; target: Speaker }
  | { kind: 'walkOff'; walker: Speaker };

/** How many seconds something takes to fade out, when the instruction does not have a time. */
const FADE_OUT_TIME = 2;
/** The instructions that are about the note that the player collected. */
const NOTE_KINDS: Action['kind'][] = ['disappear', 'fadeOut', 'play', 'spawnNext'];

export interface GameEvents {
  /** What happens when the game starts. */
  start: Instruction[];
  /** What happens for each music note, counted from 1. */
  collect: Map<number, Instruction[]>;
  /** What happens for the music notes without an event of their own. */
  collectOther: Instruction[];
  /** The lines that the game does not understand, in words for the writer of the file. */
  problems: string[];
}

/** Reads the text of gameEvents.txt. A line with a mistake is left out, and listed as a problem. */
export function parseGameEvents(text: string): GameEvents {
  const events: GameEvents = { start: [], collect: new Map(), collectOther: [], problems: [] };
  const known = new Set<string>();
  let event: string | undefined;
  let instructions: Instruction[] = [];
  text.split(/\r?\n/).forEach((fullLine, index) => {
    // A dash at the start and curly quotes do no harm.
    const line = fullLine.trim().replace(/^-\s*/, '').replace(/[\u201c\u201d]/g, '"');
    if (!line || line.startsWith('#')) {
      return;
    }
    const report = (advice: string) =>
      events.problems.push(`gameEvents.txt, line ${index + 1}: ${line}${advice && `\n${advice}`}`);
    const didYouMean = (suggestion?: string) => (suggestion ? `Did you mean: ${suggestion}` : '');

    // Every other line is an instruction. The colon also finds an event with a mistake in the word "on",
    // so that the instructions below do not end up in the event above.
    if (/^on\b|:$/i.test(line)) {
      event = findEvent(line);
      // The instructions of an event with a mistake go nowhere.
      instructions = [];
      if (!event) {
        event = 'unknown';
        report(didYouMean(suggestEvent(line)));
      } else if (known.has(event)) {
        report('This event is already in the file.');
      } else {
        known.add(event);
        if (event === 'start') {
          events.start = instructions;
        } else if (event === 'other') {
          events.collectOther = instructions;
        } else {
          events.collect.set(Number(event), instructions);
        }
      }
      return;
    }
    const isAwaited = /->$/.test(line);
    const words = line.replace(/\s*->$/, '');
    const instruction = parseInstruction(words);
    if (!instruction) {
      const suggestion = suggestInstruction(words);
      report(didYouMean(suggestion && isAwaited ? `${suggestion} ->` : suggestion));
    } else if (!event) {
      report('This instruction needs an event above it.');
    } else if (event === 'start' && NOTE_KINDS.includes(instruction.kind)) {
      report('No note has been collected when the game starts.');
    } else {
      instructions.push({ ...instruction, isAwaited });
    }
  });
  return events;
}

/** Returns "start", "other" or the number of a music note, if the game knows the event. */
function findEvent(line: string): string | undefined {
  if (/^on:?\s+game start\s*:?$/i.test(line)) {
    return 'start';
  }
  const which = /^on:?\s+player collects? (?:the )?(.+?) (?:music )?note\s*:?$/i.exec(line)?.[1].toLowerCase();
  if (!which) {
    return undefined;
  }
  if (which === 'any other') {
    return 'other';
  }
  const count = ORDINALS.indexOf(which) + 1 || Number(/^(\d+)(?:st|nd|rd|th)$/.exec(which)?.[1]);
  return count ? String(count) : undefined;
}

/** Reads a time such as "5s", "10 seconds" or "1m", in seconds. */
function parseTime(text: string): number | undefined {
  const [, time, unit] = /^(\d+(?:\.\d+)?)\s*(s|seconds?|m|minutes?)$/i.exec(text) ?? [];
  return time ? Number(time) * (/^m/i.test(unit) ? 60 : 1) : undefined;
}

function parseInstruction(line: string): Action | undefined {
  const speech = /^(\w*)\s*:?\s*"(.*)"$/.exec(line);
  if (speech) {
    const word = speech[1].toLowerCase();
    if (isSpeaker(word)) {
      return { kind: 'message', text: speech[2], speaker: word };
    }
    // One typing mistake in a word as long as "message" is still clear.
    const isMessage = !word || word === 'msg' || countMistakes(word, 'message') <= 1;
    return isMessage ? { kind: 'message', text: speech[2] } : undefined;
  }
  const timeout = /^timeout (.+)$/i.exec(line);
  if (timeout) {
    const seconds = parseTime(timeout[1]);
    return seconds === undefined ? undefined : { kind: 'timeout', seconds };
  }
  const fadeOut = /^note fades? out(?: (?:over |in |for )?(.+))?$/i.exec(line);
  if (fadeOut) {
    const seconds = fadeOut[1] ? parseTime(fadeOut[1]) : FADE_OUT_TIME;
    return seconds === undefined ? undefined : { kind: 'fadeOut', seconds };
  }
  const walkOn =
    /^(\w+) walks? from (?:the )?(top|bottom) (left|right)(?: corner)?(?: of)?(?: the)?(?: window)? to (?:the )?(left|right) side of (\w+)$/i
      .exec(line)
      ?.slice(1)
      .map((word) => word.toLowerCase());
  if (walkOn) {
    const [walker, vertical, horizontal, side, target] = walkOn;
    const isKnown = isSpeaker(walker) && isSpeaker(target) && walker !== target;
    return isKnown
      ? { kind: 'walkOn', walker, from: { vertical, horizontal } as Corner, side: side as Corner['horizontal'], target }
      : undefined;
  }
  const walkOff = /^(\w+) walks? off (?:the )?camera from the direction (?:she|he|they) came(?: from)?$/i.exec(line);
  if (walkOff) {
    const walker = walkOff[1].toLowerCase();
    return isSpeaker(walker) ? { kind: 'walkOff', walker } : undefined;
  }
  switch (line.toLowerCase()) {
    case 'note disappears':
      return { kind: 'disappear' };
    case 'note plays':
      return { kind: 'play' };
    case 'camera side':
    case 'camera side view':
      return { kind: 'camera', view: 'side' };
    case 'camera top down':
    case 'camera top down view':
      return { kind: 'camera', view: 'topDown' };
    case 'disable player controls':
      return { kind: 'controls', isEnabled: false };
    case 'enable player controls':
      return { kind: 'controls', isEnabled: true };
    case SPAWN_NEXT:
      return { kind: 'spawnNext' };
    default:
      return undefined;
  }
}
