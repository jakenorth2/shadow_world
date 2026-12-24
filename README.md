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

## Playing together

Two players who open the same address, including the `?map=...` part, are on the same map and see each
other. The two browsers connect directly with [PeerJS](https://peerjs.com/). The public PeerJS server only
helps the browsers to find each other, so both computers need internet access.

## Debug map

An address with `?map=debug`, or with any name that starts with `debug-`, opens an empty map. In the view
from above, a right click opens a menu that places pits, raised ground, platforms and scenery, or removes
them. Both players can change the map, and the browser remembers the map. The `B` key shows or hides the
lanes and the facts about both players. The last fact says how visible the friend is in the side view.

## Controls

| Action | Keyboard | Controller, such as the Backbone |
| --- | --- | --- |
| Walk | Arrow keys or WASD | Left stick or D-pad |
| Jump, and again in the air | Space, in the side view also up | A (cross) |
| Dash | Tap a direction twice | B (circle), or tap a direction twice |
| Sprint | Shift | X (square) or a trigger |
| Change the view | 1 | Y (triangle) |

Some browsers only allow controllers on `https://` addresses and on `localhost`.

## Publishing

Every push to `master` builds the game and publishes `dist/` to GitHub Pages, through
`.github/workflows/deploy.yml`. This needs one setting in the repository on GitHub: Settings > Pages >
Source > GitHub Actions.

## Layout

- `src/main.ts`: Phaser configuration
- `src/scenes/`: one file per scene
- `src/multiplayer/`: the connection to the other player
- `src/input/`: the game controller
- `public/assets/`: images, audio and maps, loaded as `assets/<file>`

## Art credits

The artwork in `public/assets/` was created by Albi Lico
([itch.io store](https://alb-pixel-store.itch.io/), Instagram: `@alb_pixel`). The artwork has its own
license, which does not allow redistribution of the files. See
[`public/assets/LICENSE.txt`](public/assets/LICENSE.txt).
