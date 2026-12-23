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
- `npm run typecheck`: check the TypeScript types
- `npm run build`: check types and build the game into `dist/`
- `npm run preview`: serve the built game locally

## Layout

- `src/main.ts`: Phaser configuration
- `src/scenes/`: one file per scene
- `public/assets/`: images, audio and maps, loaded as `assets/<file>`
