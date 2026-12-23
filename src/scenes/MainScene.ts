import * as Phaser from 'phaser';

const PLAYER_SPEED = 260;

/** Starter scene: a square that moves with the arrow keys. */
export class MainScene extends Phaser.Scene {
  private player!: Phaser.GameObjects.Rectangle;
  private cursors!: Phaser.Types.Input.Keyboard.CursorKeys;

  constructor() {
    super('MainScene');
  }

  create(): void {
    const { width, height } = this.scale;

    this.add
      .text(width / 2, 40, 'shadow_world: move with the arrow keys', {
        fontFamily: 'sans-serif',
        fontSize: '20px',
        color: '#c8c8e8',
      })
      .setOrigin(0.5);

    this.player = this.add.rectangle(width / 2, height / 2, 40, 40, 0x8f7bff);
    this.physics.add.existing(this.player);
    this.body.setCollideWorldBounds(true);

    this.cursors = this.input.keyboard!.createCursorKeys();
  }

  update(): void {
    const x = Number(this.cursors.right.isDown) - Number(this.cursors.left.isDown);
    const y = Number(this.cursors.down.isDown) - Number(this.cursors.up.isDown);
    const velocity = new Phaser.Math.Vector2(x, y).normalize().scale(PLAYER_SPEED);

    this.body.setVelocity(velocity.x, velocity.y);
  }

  private get body(): Phaser.Physics.Arcade.Body {
    return this.player.body as Phaser.Physics.Arcade.Body;
  }
}
