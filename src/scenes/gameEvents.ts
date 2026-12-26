import { ORDINALS, SPAWN_NEXT, countMistakes, suggestEvent, suggestInstruction } from './eventSuggestions.ts';
import { isSpeaker, type Speaker } from './speakers.ts';

export type Side = 'left' | 'right';

/** A corner of the window. */
export interface Corner {
  vertical: 'top' | 'bottom';
  horizontal: Side;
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
  | { kind: 'walkOn'; walker: Speaker; from: Corner; side: Side; target: Speaker }
  /** Without a side, the walker leaves where the walker came from. */
  | { kind: 'walkOff'; walker: Speaker; to?: Side }
  | { kind: 'dashOn'; walker: Speaker; from: Side; side: Side; target: Speaker }
  /** The next instructions, as many as the length, only happen in this view. */
  | { kind: 'if'; view: 'side' | 'topDown'; length: number };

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
  /** The conditions that the current line can belong to. Without an instruction, the condition has a mistake. */
  let conditions: { indent: number; instruction?: Extract<Instruction, { kind: 'if' }>; close: () => void }[] = [];
  const closeConditions = (indent: number) => {
    conditions.filter((condition) => condition.indent >= indent).forEach(({ close }) => close());
    conditions = conditions.filter((condition) => condition.indent < indent);
  };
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
    if (/^on\b|:$/i.test(line) && !/^if\b/i.test(line)) {
      closeConditions(0);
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
    const indent = /^\s*/.exec(fullLine)![0].replace(/\t/g, '    ').length;
    closeConditions(indent);
    const isAwaited = /->$/.test(line);
    const words = line.replace(/\s*->$/, '');
    const instruction = parseInstruction(words);
    if (!instruction) {
      const suggestion = suggestInstruction(words);
      report(didYouMean(suggestion && isAwaited ? `${suggestion} ->` : suggestion));
      if (/^if\b/i.test(line)) {
        // Without a condition, the instructions below cannot happen either.
        conditions.push({ indent, close: () => {} });
      }
    } else if (!event) {
      report('This instruction needs an event above it.');
    } else if (event === 'start' && NOTE_KINDS.includes(instruction.kind)) {
      report('No note has been collected when the game starts.');
    } else {
      const added: Instruction = { ...instruction, isAwaited };
      if (conditions.every((condition) => condition.instruction)) {
        instructions.push(added);
        conditions.forEach((condition) => condition.instruction!.length++);
      }
      if (added.kind === 'if') {
        const close = () => added.length || report('The instructions of the condition need spaces in front of them.');
        conditions.push({ indent, instruction: added, close });
      }
    }
  });
  closeConditions(0);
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
      ? { kind: 'walkOn', walker, from: { vertical, horizontal } as Corner, side: side as Side, target }
      : undefined;
  }
  const dashOn =
    /^(\w+) air dash(?:es)? in from (?:the )?(left|right)(?: side)?(?: of)?(?: the)?(?: window)? landing on (?:the )?ground to (?:the )?(left|right) of (\w+)$/i
      .exec(line)
      ?.slice(1)
      .map((word) => word.toLowerCase());
  if (dashOn) {
    const [walker, from, side, target] = dashOn;
    const isKnown = isSpeaker(walker) && isSpeaker(target) && walker !== target;
    return isKnown ? { kind: 'dashOn', walker, from: from as Side, side: side as Side, target } : undefined;
  }
  const leave =
    /^(\w+) walks? off (?:the )?(?:screen|camera|window) to the (left|right)(?: \(jump over pits if necessary\))?$/i.exec(line);
  if (leave) {
    const walker = leave[1].toLowerCase();
    return isSpeaker(walker) ? { kind: 'walkOff', walker, to: leave[2].toLowerCase() as Side } : undefined;
  }
  const condition = /^if (?:the )?camera is (side|top down)(?: view)?\s*(?:\.{2,}|\u2026|:)?$/i.exec(line);
  if (condition) {
    return { kind: 'if', view: condition[1].toLowerCase() === 'side' ? 'side' : 'topDown', length: 0 };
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
