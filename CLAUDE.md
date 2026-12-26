# shadow_world

## "check events"

When the user types "check events", read `src/gameEvents.txt` as it is on disk now, and review the script. The
top of the file explains the format. `src/scenes/gameEvents.ts` reads the file, and `npm run build` lists the lines
that the game does not understand.

- Fix without asking: misspelled instructions or events, and missing quotes or colons. Then say what changed.
- Leave alone, but mention: unfinished lines.
- Ask first: instructions with two possible meanings, instructions that need new code, and possible typos inside
  messages or dialogue, because the wording is the user's.
- Never mention or ask about capitalization in messages or dialogue.
- Never ask about the timing of camera instructions. The camera moves at the place in the script where the
  instruction is, without waiting until a message has been read.

Never suggest new dialogue or new event instructions for `src/gameEvents.txt`, during a check or at any other time.
The user writes the story. Only ask what is needed to build an instruction that the user wrote.

Only check when the user asks, and do not watch the file. Change only the lines that need a fix, because the user
often has the file open in the editor.
