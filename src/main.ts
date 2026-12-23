import * as Phaser from 'phaser';
import { GRAVITY, MainScene } from './scenes/MainScene';

export const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  // The backgrounds are 224 pixels high, so the game runs at that height and is scaled up.
  width: 400,
  height: 224,
  // Matches the nearest background layer, which this color extends while the view changes.
  backgroundColor: '#82442b',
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
