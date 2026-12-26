# shadow_world

A browser game built with [Phaser](https://phaser.io/), TypeScript and Vite.

## Getting started

Requires Node.js 22.12 or later.

```
npm install
npm run dev
```

Open the address that Vite prints.

## Commands

- `npm run dev`: start the development server
- `npm run dev:lan`: the same, but other devices on the network can also open the game
- `npm run typecheck`: check the TypeScript types
- `npm run build`: check types and build the game into `dist/`
- `npm run preview`: serve the built game locally

## Maps

The name after `?map=` in the address chooses the map. The same name always gives the same map, so a bookmark
saves a map.

- `?map=mountain`, or any name that starts with `mountain-` or `mountains-`: castle ruins, rocks and dragon bones in the mountains
- `?map=swamp`, or any name that starts with `swamp-`: mossy trees, rotten wood, bones and fireflies in a swamp
- `?map=debug`, or any name that starts with `debug-`: an empty map, see below
- any other name, such as `?map=k3x9qa`: fields, farms and dead trees in the country
- no name: a new map in the country, with a random name

`src/levels/worlds.ts` describes what each world consists of, and `src/scenes/palette.ts` has the colors.

## Playing together

Two players who both open the same one of these addresses play together and see each other:

- `?map=friends` and `?map=country-friends`: two different maps in the country
- `?map=mountains-friends`: a map in the mountains
- `?map=swamp-friends`: a map in the swamp
- `?map=debug-friends`: a debug map. What one player places or removes also changes for the other player.

Every other map is for one player. The two browsers connect directly with [PeerJS](https://peerjs.com/). The public PeerJS server only
helps the browsers to find each other, so both computers need internet access.

## Debug map

An address with `?map=debug`, or with any name that starts with `debug-`, opens an empty map. In the view
from above, a right click opens a menu that places pits, raised ground, platforms, scenery and creatures,
or removes them. In the side view, the menu only has the creatures, which land on the ground below or
above the pointer. Celia is under "People". The creatures walk around near their place, past pits, raised ground and
scenery, and do not hurt the player. The browser remembers the
map. The `B` key shows or hides the lanes and a few facts.

## Creatures

On the other maps, an archer walks around in every neighborhood of the country, and a bat flies around every
cemetery. Neither of them hurts the player.

## Music note

Every map except the debug maps has one black music note at a random place, always the same place on the same
map. The note floats up and down. What happens when the player collects a note is written in
`src/gameEvents.txt`: usually the note disappears and plays, and the next note of the progression from C2 to
C4 appears somewhere else. Each player collects notes separately, and starts again when the page loads.

## Game events

`src/gameEvents.txt` contains the events of the game in plain text, and explains at the top which events and
instructions exist. A line such as `mack "I'm Mack"` lets Mack talk, with his portrait beside the message. The characters
who can talk are in `src/scenes/speakers.ts`. Without a timeout between two messages, the second message waits
until an average adult has read the first one. When the game does not
understand a line, the game skips the line, and shows the line with a suggestion. `npm run build` stops with the
same list, so a script with a mistake is never published.

## Controls

| Action | Keyboard | Phone or tablet | Controller, such as the Backbone |
| --- | --- | --- | --- |
| Walk | Arrow keys or WASD | Bottom left | Left stick or D-pad |
| Jump, and up to twice more in the air | Space, in the side view also up | Bottom right, outer half | A (cross) |
| Dash | Tap a direction twice | Tap a direction twice | B (circle), or tap a direction twice |
| Sprint | Shift | Bottom right, inner half | X (square) or a trigger |
| Electric orb, which shocks creatures | E | Top right corner. Held upright: the middle, below the game | A shoulder button |
| Change the view | Q | Left side, above the walking area | Y (triangle) |
| Pick up the cello, or put the cello down | C | Tap the cello, or tap the player | The small button on the right of the middle (Menu or Options) |

After a dash, an orange-red color covers the player and fades for 3 seconds. The next dash is possible when
the color is gone. The electric orb has the same cooldown, with a blue color.

In single player, the other character wanders around somewhere on the map, except on the debug maps. On a map
for two players, nobody wanders around: the first player is Mack and the second player is Celia. Switching between the
characters is turned off, with `CAN_CHANGE_CHARACTER` in `src/scenes/MainScene.ts`.

The cello stands near the tent at the bonfire. The player needs flat, free ground to put the cello down. Each player has a
separate cello, and sees when the other player holds a cello.

The touch areas are invisible, and are off while a controller is connected.

Some browsers only allow controllers on `https://` addresses and on `localhost`.

## Publishing

Every push to `master` builds the game and publishes `dist/` to GitHub Pages, through
`.github/workflows/deploy.yml`. This needs one setting in the repository on GitHub: Settings > Pages >
Source > GitHub Actions.

## Layout

- `src/main.ts`: Phaser configuration
- `src/scenes/`: one file per scene
- `src/multiplayer/`: the connection to the other player
- `src/input/`: the game controller and the touch controls
- `public/assets/`: images, audio and maps, loaded as `assets/<file>`

## Art credits

The artwork in `public/assets/`, except for the folder `Celia`, was created by Albi Lico
([itch.io store](https://alb-pixel-store.itch.io/), Instagram: `@alb_pixel`). The artwork has its own
license, which does not allow redistribution of the files. See
[`public/assets/LICENSE.txt`](public/assets/LICENSE.txt).

The repaired house in `public/assets/House/` is a changed copy of a house by Albi Lico, so the same license applies.

Mack's files in `public/assets/Mack/` had the name `player` in the original artwork. The portrait
`mack_portrait.png` is the top of the first picture in `mack_idle.png`, mirrored.

Celia in `public/assets/Celia/` follows a sketch by Jacob North. The portrait
`celia_portrait.png` is the top of the first picture in `celia_idle.png`, mirrored.

The cello in `src/scenes/cello.ts`, and Mack with the cello in `src/scenes/holdingCello.ts`, follow sketches by
Jacob North.
