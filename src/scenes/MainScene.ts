import * as Phaser from 'phaser';

const PLAYER_SPEED = 260;
const PLAYER_SCALE = 3;
const PLAYER_FRAME = { frameWidth: 64, frameHeight: 48 };
/** Area of the 64x48 frame that the character's body fills, in unscaled pixels. */
const PLAYER_BODY = { x: 28, y: 31, width: 8, height: 17 };

/** Starter scene: the player idles, and walks with the arrow keys. */
export class MainScene extends Phaser.Scene {
  private player!: Phaser.Types.Physics.Arcade.SpriteWithDynamicBody;
  private cursors!: Phaser.Types.Input.Keyboard.CursorKeys;

  constructor() {
    super('MainScene');
  }

  preload(): void {
    this.load.setPath('assets/Player/Sprite Sheet');
    this.load.spritesheet('player-idle', 'player_idle.png', PLAYER_FRAME);
    this.load.spritesheet('player-walk', 'player_walk.png', PLAYER_FRAME);
    this.load.setPath();
  }

  create(): void {
    const { width, height } = this.scale;

    this.add
      .text(width / 2, 40, 'shadow_world: move with the arrow keys', {
        fontFamily: 'sans-serif',
        fontSize: '20px',
        color: '#14142b',
      })
      .setOrigin(0.5);

    this.anims.create({
      key: 'idle',
      frames: this.anims.generateFrameNumbers('player-idle'),
      frameRate: 3,
      repeat: -1,
    });
    this.anims.create({
      key: 'walk',
      frames: this.anims.generateFrameNumbers('player-walk'),
      frameRate: 12,
      repeat: -1,
    });

    this.player = this.physics.add.sprite(width / 2, height / 2, 'player-idle');
    this.player.setScale(PLAYER_SCALE);
    this.player.body.setSize(PLAYER_BODY.width, PLAYER_BODY.height, false);
    this.player.body.setOffset(PLAYER_BODY.x, PLAYER_BODY.y);
    this.player.setCollideWorldBounds(true);
    this.player.play('idle');

    this.cursors = this.input.keyboard!.createCursorKeys();
  }

  update(): void {
    const x = Number(this.cursors.right.isDown) - Number(this.cursors.left.isDown);
    const y = Number(this.cursors.down.isDown) - Number(this.cursors.up.isDown);
    const velocity = new Phaser.Math.Vector2(x, y).normalize().scale(PLAYER_SPEED);

    this.player.setVelocity(velocity.x, velocity.y);
    this.player.play(x !== 0 || y !== 0 ? 'walk' : 'idle', true);

    // The artwork faces left, so mirror it when the player moves right.
    if (x !== 0) {
      this.player.setFlipX(x > 0);
    }
  }
}
