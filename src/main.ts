import * as Phaser from 'phaser';
import { GRAVITY, MainScene } from './scenes/MainScene';
import { BACKDROP_COLOR, toCss } from './scenes/palette';

// An iPhone in silent mode mutes the sounds of a web page, unless the page asks for playback.
// Only Safari has this setting (from iOS 16.4), and TypeScript does not know it yet.
const { audioSession } = navigator as Navigator & { audioSession?: { type: string } };
if (audioSession) {
  audioSession.type = 'playback';
}

export const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  // The backgrounds are 224 pixels high, so the game runs at that height and is scaled up.
  width: 400,
  height: 224,
  // Matches the nearest background layer, which this color extends while the view changes.
  backgroundColor: toCss(BACKDROP_COLOR),
  pixelArt: true,
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },
  physics: {
    default: 'arcade',
    arcade: {
      gravity: { x: 0, y: GRAVITY },
    },
  },
  scene: [MainScene],
});
