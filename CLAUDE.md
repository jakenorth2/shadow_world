# shadow_world

## "check events"

When the user types "check events", read `src/gameEvents.txt` as it is on disk now, and only tell the user which
instructions do not work or do not make sense. The top of the file explains the format. This command lists the lines
that the game does not understand, without building or starting the game:

```sh
node -e "import('./src/scenes/gameEvents.ts').then(async ({ parseGameEvents }) => console.log(parseGameEvents((await import('node:fs')).readFileSync('src/gameEvents.txt', 'utf8')).problems.join('\n') || 'No problems'))"
```

- Report: misspelled or unfinished lines, instructions that the game does not know yet, instructions with two possible
  meanings, and an order that does not work, such as controls that never turn on again.
- Keep the report short. Do not change the file, do not build the game, and do not offer to write the missing code.
- Mention possible typos inside messages or dialogue, but never capitalization.
- Never ask about the timing of camera instructions. The camera moves at the place in the script where the
  instruction is, without waiting until a message has been read.

Never suggest new dialogue or new event instructions for `src/gameEvents.txt`, during a check or at any other time.
The user writes the story. Only ask what is needed to build an instruction that the user wrote.

Only check when the user asks, and do not watch the file.
