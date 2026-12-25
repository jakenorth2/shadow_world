import { ORDINALS, SPAWN_NEXT, countMistakes, suggestEvent, suggestInstruction } from './eventSuggestions.ts';
import { isSpeaker, type Speaker } from './speakers.ts';

/** One line of an event in gameEvents.txt. */
export type Instruction =
  | { kind: 'disappear' | 'play' | 'spawnNext' }
  | { kind: 'message'; text: string; speaker?: Speaker }
  | { kind: 'timeout'; seconds: number }
  | { kind: 'camera'; view: 'side' | 'topDown' }
  | { kind: 'controls'; isEnabled: boolean };

/** The instructions that are about the note that the player collected. */
const NOTE_KINDS: Instruction['kind'][] = ['disappear', 'play', 'spawnNext'];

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
    const instruction = parseInstruction(line);
    if (!instruction) {
      report(didYouMean(suggestInstruction(line)));
    } else if (!event) {
      report('This instruction needs an event above it.');
    } else if (event === 'start' && NOTE_KINDS.includes(instruction.kind)) {
      report('No note has been collected when the game starts.');
    } else {
      instructions.push(instruction);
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

function parseInstruction(line: string): Instruction | undefined {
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
  const timeout = /^timeout (\d+(?:\.\d+)?)\s*(s|seconds?|m|minutes?)$/i.exec(line);
  if (timeout) {
    const isMinutes = timeout[2].toLowerCase().startsWith('m');
    return { kind: 'timeout', seconds: Number(timeout[1]) * (isMinutes ? 60 : 1) };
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
