import * as Phaser from 'phaser';
import {
  GROUND,
  LEVEL_HEIGHT,
  LEVEL_WIDTH,
  PLATFORMS,
  PLATFORM_TILES,
  PLAYER_START,
  SCENERY_BASES,
  SCENERY_FRAMES,
} from '../levels/level1';
import { scatterScenery, type SceneryPlacement } from '../levels/scatterScenery';

const TILE = 16;
const WALK_SPEED = 110;
const JUMP_SPEED = 330;
/** Upward speed left when the jump key is released early, which makes a shorter jump. */
const SHORT_JUMP_SPEED = 120;
const MAX_FALL_SPEED = 380;
/** The player can still jump this long after walking off an edge (milliseconds). */
const COYOTE_TIME = 80;
/** A jump pressed this long before landing still counts (milliseconds). */
const JUMP_BUFFER = 100;

const PLAYER_ANIMATIONS = [
  { key: 'idle', frameRate: 3 },
  { key: 'walk', frameRate: 12 },
  { key: 'jump', frameRate: 1 },
];
const PLAYER_FRAME = { frameWidth: 64, frameHeight: 48 };
/** Area of the 64x48 frame that the character's body fills. */
const PLAYER_BODY = { x: 28, y: 31, width: 8, height: 17 };
/** In the top-down view only the feet collide, so the player can stand close behind things. */
const PLAYER_FEET = { x: 28, y: 43, width: 8, height: 5 };

/** Background layers from back to front. Higher scroll values look closer. */
const BACKGROUNDS = [
  { key: 'bg-1', file: 'bg_1.png', scroll: 0.05 },
  { key: 'bg-2', file: 'bg_2.png', scroll: 0.15 },
  { key: 'bg-3', file: 'bg_3.png', scroll: 0.3 },
  { key: 'bg-4', file: 'bg_4.png', scroll: 0.5 },
];

/** Tile numbers in tileset.png. */
const GROUND_TILE = 109;
const LEFT_EDGE_TILE = 108;
const RIGHT_EDGE_TILE = 110;
const GRASS_TILES = [28, 29, 30, 28, 31, 29, 30, 32];

const LEVEL_PIXEL_WIDTH = LEVEL_WIDTH * TILE;
const LEVEL_PIXEL_HEIGHT = LEVEL_HEIGHT * TILE;
/** The top-down map is a square that is as wide as the side-view level. */
const MAP_SIZE = LEVEL_PIXEL_WIDTH;

const FLOOR_COLOR = 0x000000;
/** Outline that keeps the black player visible on the black floor. */
const OUTLINE_COLOR = '#f4d873';
/** Length of the change between the side view and the top-down view (milliseconds). */
const VIEW_CHANGE_TIME = 1500;
/** Distance from the middle of the player frame to the feet. */
const FEET_OFFSET = PLAYER_FRAME.frameHeight / 2;
/** Where the feet usually end up on the screen in the top-down view: the middle of the screen. */
const TOP_DOWN_FEET_Y = LEVEL_PIXEL_HEIGHT / 2 + FEET_OFFSET;
/** How far the ground slides down: enough to push the highest ground off the screen. */
const GROUND_SLIDE = LEVEL_PIXEL_HEIGHT - Math.min(...GROUND.map(({ top }) => top)) * TILE;
/** How far scenery below the window slides down: more than the tallest piece. */
const NEAR_SCENERY_SLIDE =
  Math.max(...Object.values(SCENERY_FRAMES).map(({ height }) => height)) + TILE;

/** Drawing order. Scenery and the player are sorted by where they stand on the map. */
const DEPTH = {
  background: 0,
  floor: 1,
  standing: 10,
  tiles: 20,
  nearScenery: 25,
  sidePlayer: 30,
  button: 100,
};

type Direction = 'up' | 'down' | 'left' | 'right';
type View = 'side' | 'changing' | 'topDown';

interface SceneryPiece extends SceneryPlacement {
  image: Phaser.GameObjects.Image;
  /** How far the solid base reaches back from `floorY`. */
  baseDepth: number;
  /** Where the piece stands compared to the band of the map that the side view shows. */
  band: 'above' | 'inside' | 'below';
}

/**
 * The world is a square map seen from above. The side view shows one band of the map, as high as
 * the screen, with everything in the band standing on the ground of the level.
 */
export class MainScene extends Phaser.Scene {
  private player!: Phaser.Types.Physics.Arcade.SpriteWithDynamicBody;
  private outline!: Phaser.GameObjects.Image;
  private cursors!: Phaser.Types.Input.Keyboard.CursorKeys;
  private wasd!: Record<Direction, Phaser.Input.Keyboard.Key>;
  /** Every key that jumps in the side view. */
  private jumpKeys: Phaser.Input.Keyboard.Key[] = [];
  private backgrounds: { image: Phaser.GameObjects.TileSprite; scroll: number }[] = [];
  private scenery: SceneryPiece[] = [];
  /** Solid areas of the scenery on the top-down map. */
  private bases: Phaser.GameObjects.Zone[] = [];
  /** Top edge, on the map, of the band that the side view shows. */
  private bandTop = 0;
  /** True while the player walks behind the scenery in the side view. */
  private behindScenery = false;
  /** Pixels of the textures that were checked for overlap, by texture key. */
  private pixels = new Map<string, ImageData>();
  private hint!: Phaser.GameObjects.Text;
  private floor!: Phaser.GameObjects.Graphics;
  private ground!: Phaser.Tilemaps.TilemapLayer;
  private details!: Phaser.Tilemaps.TilemapLayer;
  private platforms!: Phaser.Tilemaps.TilemapLayer;
  private groundCollider!: Phaser.Physics.Arcade.Collider;
  private sceneryCollider!: Phaser.Physics.Arcade.Collider;
  private viewButton!: Phaser.GameObjects.Text;
  private view: View = 'side';
  private lastOnGround = -Infinity;
  private lastJumpPress = -Infinity;

  constructor() {
    super('MainScene');
  }

  preload(): void {
    for (const { key, file } of BACKGROUNDS) {
      this.load.image(key, `assets/Backgrounds/Contry/${file}`);
    }
    this.load.image('tileset', 'assets/Tilesets/tileset.png');
    this.load.image('scenery', 'assets/Tilesets/foreground.png');

    for (const { key } of PLAYER_ANIMATIONS) {
      this.load.spritesheet(
        `player-${key}`,
        `assets/Player/Sprite Sheet/player_${key}.png`,
        PLAYER_FRAME,
      );
    }
  }

  create(): void {
    this.behindScenery = false;
    this.bandTop = (MAP_SIZE - LEVEL_PIXEL_HEIGHT) / 2;
    this.createBackgrounds();
    // The floor stays with the screen vertically, so it fills the window anywhere on the map.
    this.floor = this.add.graphics().setDepth(DEPTH.floor).setScrollFactor(1, 0);
    this.createScenery();
    this.createTiles();
    this.createPlayer();
    this.createViewButton();
    this.groundCollider = this.physics.add.collider(this.player, [this.ground, this.platforms]);
    this.sceneryCollider = this.physics.add.collider(this.player, this.bases);

    this.selectBand(this.bandTop);
    this.cameras.main.startFollow(this.player, true, 0.15, 0.15);

    this.createControls();
    this.applyTilt(0);
    this.startView('side');
  }

  update(time: number): void {
    if (this.view === 'side') {
      this.updateSideView(time);
    } else if (this.view === 'topDown') {
      this.updateTopDownView();
    }

    for (const { image, scroll } of this.backgrounds) {
      image.tilePositionX = Math.round(this.cameras.main.scrollX * scroll);
    }
  }

  private createControls(): void {
    const keyboard = this.input.keyboard!;
    this.cursors = keyboard.createCursorKeys();
    this.wasd = keyboard.addKeys({ up: 'W', left: 'A', down: 'S', right: 'D' }) as Record<
      Direction,
      Phaser.Input.Keyboard.Key
    >;
    this.jumpKeys = [this.cursors.up, this.cursors.space, this.wasd.up];
    keyboard.addKey('ONE').on('down', () => this.changeView());
  }

  /** Whether the arrow key or the WASD key for a direction is held down. */
  private isHeld(direction: Direction): boolean {
    return this.cursors[direction].isDown || this.wasd[direction].isDown;
  }

  private updateSideView(time: number): void {
    const body = this.player.body;
    const onGround = body.blocked.down;

    const direction = this.horizontalInput();
    this.player.setVelocityX(direction * WALK_SPEED);

    if (onGround) {
      this.lastOnGround = time;
    }
    // Check every key, because JustDown also clears the key press.
    const jumpPresses = this.jumpKeys.filter((key) => Phaser.Input.Keyboard.JustDown(key));
    if (jumpPresses.length > 0) {
      this.lastJumpPress = time;
    }
    if (time - this.lastJumpPress <= JUMP_BUFFER && time - this.lastOnGround <= COYOTE_TIME) {
      this.player.setVelocityY(-JUMP_SPEED);
      this.lastJumpPress = -Infinity;
      this.lastOnGround = -Infinity;
    } else if (!this.jumpKeys.some((key) => key.isDown) && body.velocity.y < -SHORT_JUMP_SPEED) {
      this.player.setVelocityY(-SHORT_JUMP_SPEED);
    }

    if (!onGround || body.velocity.y < 0) {
      this.player.play('jump', true);
    } else {
      this.player.play(direction !== 0 ? 'walk' : 'idle', true);
    }

    // Once the player has walked out into full view, the player passes in front of the scenery.
    // In the air, gaps between branches do not count, so the player must be clear of every piece.
    const inTheOpen = onGround || this.sceneryAt(this.player.x).length === 0;
    if (this.behindScenery && direction !== 0 && inTheOpen && !this.isCoveredByScenery()) {
      this.behindScenery = false;
      this.player.setDepth(DEPTH.sidePlayer);
    }

    if (this.player.y > this.bandTop + LEVEL_PIXEL_HEIGHT + PLAYER_FRAME.frameHeight) {
      this.respawn();
    }
  }

  private updateTopDownView(): void {
    const x = this.horizontalInput();
    const y = Number(this.isHeld('down')) - Number(this.isHeld('up'));
    const velocity = new Phaser.Math.Vector2(x, y).normalize().scale(WALK_SPEED);

    this.player.setVelocity(velocity.x, velocity.y);
    this.player.play(x !== 0 || y !== 0 ? 'walk' : 'idle', true);
    this.sortPlayerByFeet();
  }

  /** Returns -1 for left, 1 for right or 0, and turns the player to face that way. */
  private horizontalInput(): number {
    const direction = Number(this.isHeld('right')) - Number(this.isHeld('left'));
    // The artwork faces left, so mirror it when the player moves right.
    if (direction !== 0) {
      this.player.setFlipX(direction > 0);
    }
    return direction;
  }

  /** Starts the camera tilt from the current view to the other view. */
  private changeView(): void {
    if (this.view === 'changing') {
      return;
    }
    const target = this.view === 'side' ? 'topDown' : 'side';
    this.view = 'changing';
    this.player.setVelocity(0, 0);
    this.player.body.enable = false;
    this.player.play('idle', true);

    const from = { x: this.player.x, y: this.player.y };
    let to: { x: number; y: number };
    if (target === 'topDown') {
      to = this.findTopDownPosition(from.x);
      this.sortPlayerByFeet(to.y);
    } else {
      this.selectBand(Math.round(this.cameras.main.scrollY));
      to = this.nearestGroundPosition(from.x);
      const feetY = from.y + FEET_OFFSET;
      this.behindScenery = this.sceneryAt(to.x).some(({ floorY }) => floorY > feetY);
      this.sortPlayerByFeet(from.y);
    }

    this.tweens.addCounter({
      from: 0,
      to: 1,
      duration: VIEW_CHANGE_TIME,
      ease: 'Sine.easeInOut',
      onUpdate: (tween) => {
        const progress = tween.getValue() ?? 0;
        this.applyTilt(target === 'topDown' ? progress : 1 - progress);
        this.player.setPosition(
          Phaser.Math.Linear(from.x, to.x, progress),
          Phaser.Math.Linear(from.y, to.y, progress),
        );
      },
      onComplete: () => {
        this.applyTilt(target === 'topDown' ? 1 : 0);
        this.startView(target);
        this.player.body.reset(to.x, to.y);
        this.player.body.enable = true;
      },
    });
  }

  /** Switches the controls and physics to a view once the camera has arrived there. */
  private startView(view: 'side' | 'topDown'): void {
    const isSide = view === 'side';
    this.view = view;
    this.lastOnGround = -Infinity;
    this.lastJumpPress = -Infinity;
    // Forget a jump key that was pressed while the camera was moving.
    this.jumpKeys.forEach((key) => key.reset());

    this.groundCollider.active = isSide;
    this.sceneryCollider.active = !isSide;
    this.player.body.setAllowGravity(isSide);
    const shape = isSide ? PLAYER_BODY : PLAYER_FEET;
    this.player.body.setSize(shape.width, shape.height, false);
    this.player.body.setOffset(shape.x, shape.y);
    if (isSide) {
      // The player can fall into pits, so the bottom edge is open.
      this.physics.world.setBounds(0, this.bandTop, LEVEL_PIXEL_WIDTH, LEVEL_PIXEL_HEIGHT);
    } else {
      // Stop the feet early enough at the top of the map to keep the head on the screen.
      const topEdge = PLAYER_BODY.height - PLAYER_FEET.height;
      this.physics.world.setBounds(0, topEdge, MAP_SIZE, MAP_SIZE - topEdge);
      this.cameras.main.setBounds(0, 0, MAP_SIZE, MAP_SIZE);
    }
    this.physics.world.setBoundsCollision(true, true, !isSide, !isSide);
    if (!isSide) {
      this.behindScenery = false;
    } else if (!this.behindScenery) {
      this.player.setDepth(DEPTH.sidePlayer);
    }
    this.viewButton.setText(isSide ? 'Top-down view (1)' : 'Side view (1)');
  }

  /** Chooses the band of the map that the side view shows, and sorts the scenery into it. */
  private selectBand(top: number): void {
    this.bandTop = top;
    this.cameras.main.setBounds(0, top, LEVEL_PIXEL_WIDTH, LEVEL_PIXEL_HEIGHT);
    for (const piece of this.scenery) {
      if (piece.floorY < top) {
        piece.band = 'above';
      } else {
        piece.band = piece.floorY > top + LEVEL_PIXEL_HEIGHT ? 'below' : 'inside';
      }
    }
  }

  /** Places everything except the player for a camera tilt from 0 (side) to 1 (top-down). */
  private applyTilt(tilt: number): void {
    const { height } = this.scale;

    // The background leaves through the top of the screen, with the farthest layer first.
    for (const { image, scroll } of this.backgrounds) {
      image.y = Math.round(-height * tilt * (1.5 - scroll));
    }

    // The ground slides down, and the platforms fade out on the way.
    const slide = Math.round(GROUND_SLIDE * tilt);
    for (const layer of [this.ground, this.details, this.platforms]) {
      layer.y = this.bandTop + slide;
      layer.setVisible(tilt < 1);
    }
    this.platforms.setAlpha(Math.max(0, 1 - 2 * tilt));

    // The floor grows upwards from the top edge of the ground.
    this.floor.clear();
    if (tilt > 0) {
      this.floor.fillStyle(FLOOR_COLOR);
      for (const { x, width, top } of this.floorStrips()) {
        const farEdge = Math.round(top * TILE * (1 - tilt));
        const nearEdge = top * TILE + slide;
        this.floor.fillRect(x * TILE, farEdge, width * TILE, nearEdge - farEdge);
      }
    }

    for (const { image, x, floorY, sideX, ground, band } of this.scenery) {
      let depth = DEPTH.standing;
      if (band === 'inside') {
        const sideY = this.bandTop + ground * TILE;
        image.x = Math.round(Phaser.Math.Linear(sideX, x, tilt));
        image.y = Math.round(Phaser.Math.Linear(sideY, floorY, tilt));
      } else {
        // Scenery below the window leaves through the bottom. Scenery above is out of sight.
        const nearSlide = band === 'below' ? NEAR_SCENERY_SLIDE * (1 - tilt) : 0;
        image.setPosition(x, Math.round(floorY + nearSlide));
        if (band === 'below' && tilt < 1) {
          depth = DEPTH.nearScenery;
        }
      }
      image.setVisible(band === 'inside' || tilt > 0);
      image.setDepth(depth + floorY / 1000);
    }
    this.hint.y = this.bandTop + TILE;
    this.hint.setAlpha(1 - tilt);
    this.outline.setAlpha(tilt);
  }

  /** The ground areas, plus strips that close the pits between them. */
  private floorStrips(): { x: number; width: number; top: number }[] {
    return GROUND.flatMap((area, index) => {
      const next = GROUND[index + 1];
      const end = area.x + area.width;
      if (!next || next.x === end) {
        return [area];
      }
      return [area, { x: end, width: next.x - end, top: Math.max(area.top, next.top) }];
    });
  }

  /** Finds where the player should stand in the side view, avoiding pits. */
  private nearestGroundPosition(x: number): { x: number; y: number } {
    const margin = PLAYER_BODY.width;
    const spots = GROUND.map((area) => ({
      x: Phaser.Math.Clamp(x, area.x * TILE + margin, (area.x + area.width) * TILE - margin),
      y: this.bandTop + area.top * TILE - FEET_OFFSET,
    }));
    return spots.reduce((best, spot) =>
      Math.abs(spot.x - x) < Math.abs(best.x - x) ? spot : best,
    );
  }

  /**
   * Finds where the player should stand on the top-down map: behind the scenery that covers the
   * player in the side view, or otherwise in front of the scenery that the player covers.
   */
  private findTopDownPosition(x: number): { x: number; y: number } {
    const pieces = this.sceneryAt(x);
    const covering = this.behindScenery
      ? pieces.filter(({ image }) => image.depth > this.player.depth)
      : [];

    let feetY: number;
    let step: number;
    if (covering.length > 0) {
      feetY = Math.min(...covering.map(({ floorY, baseDepth }) => floorY - baseDepth - 2));
      step = -4;
    } else {
      feetY = Math.max(
        this.bandTop + TOP_DOWN_FEET_Y,
        ...pieces.map(({ floorY }) => floorY + PLAYER_FEET.height + 2),
      );
      step = 4;
    }

    // Move away from any solid area at that spot, first in the direction that keeps the order.
    for (const direction of [step, -step]) {
      for (let y = feetY; y >= PLAYER_BODY.height && y <= MAP_SIZE; y += direction) {
        if (this.isFloorFree(x, y)) {
          return { x, y: y - FEET_OFFSET };
        }
      }
    }
    return { x, y: feetY - FEET_OFFSET };
  }

  private isFloorFree(x: number, feetY: number): boolean {
    const halfWidth = PLAYER_FEET.width / 2;
    return !this.bases.some(
      (base) =>
        x + halfWidth > base.x &&
        x - halfWidth < base.x + base.width &&
        feetY > base.y &&
        feetY - PLAYER_FEET.height < base.y + base.height,
    );
  }

  /** Finds the scenery that the player's body overlaps horizontally in the side view. */
  private sceneryAt(x: number): SceneryPiece[] {
    const halfWidth = PLAYER_BODY.width / 2;
    return this.scenery.filter(
      ({ image, sideX, band }) =>
        band === 'inside' && x + halfWidth > sideX && x - halfWidth < sideX + image.width,
    );
  }

  /** Whether any visible pixel of the player is hidden by scenery in front of the player. */
  private isCoveredByScenery(): boolean {
    const { player } = this;
    const { frameWidth, frameHeight } = PLAYER_FRAME;
    const left = Math.round(player.x) - frameWidth / 2;
    const top = Math.round(player.y) - frameHeight / 2;

    return this.scenery.some(({ image, band }) => {
      if (band !== 'inside' || image.depth < player.depth) {
        return false;
      }
      const imageTop = image.y - image.height;
      // Only look at the part where the two pictures overlap.
      const startX = Math.max(left, image.x);
      const endX = Math.min(left + frameWidth, image.x + image.width);
      const startY = Math.max(top, imageTop);
      const endY = Math.min(top + frameHeight, image.y);
      for (let y = startY; y < endY; y++) {
        for (let x = startX; x < endX; x++) {
          const playerX = player.flipX ? frameWidth - 1 - (x - left) : x - left;
          if (
            this.isPixelVisible(player.frame, playerX, y - top) &&
            this.isPixelVisible(image.frame, x - image.x, y - imageTop)
          ) {
            return true;
          }
        }
      }
      return false;
    });
  }

  private isPixelVisible(frame: Phaser.Textures.Frame, x: number, y: number): boolean {
    const { key } = frame.texture;
    let pixels = this.pixels.get(key);
    if (!pixels) {
      const source = frame.texture.getSourceImage() as HTMLImageElement;
      const canvas = document.createElement('canvas');
      canvas.width = source.width;
      canvas.height = source.height;
      const context = canvas.getContext('2d')!;
      context.drawImage(source, 0, 0);
      pixels = context.getImageData(0, 0, source.width, source.height);
      this.pixels.set(key, pixels);
    }
    return pixels.data[((frame.cutY + y) * pixels.width + frame.cutX + x) * 4 + 3] > 0;
  }

  /** Draws the player in front of scenery that stands farther away, and behind nearer scenery. */
  private sortPlayerByFeet(y = this.player.y): void {
    this.player.setDepth(DEPTH.standing + (y + FEET_OFFSET + 0.5) / 1000);
  }

  private createViewButton(): void {
    this.viewButton = this.add
      .text(this.scale.width - 8, 8, '', {
        fontFamily: 'monospace',
        fontSize: '10px',
        color: '#f4d873',
        backgroundColor: '#3b1c12',
        padding: { x: 6, y: 4 },
      })
      .setOrigin(1, 0)
      .setScrollFactor(0)
      .setDepth(DEPTH.button)
      .setInteractive({ useHandCursor: true })
      .on('pointerover', () => this.viewButton.setColor('#ffffff'))
      .on('pointerout', () => this.viewButton.setColor('#f4d873'))
      .on('pointerdown', () => this.changeView());
  }

  private createBackgrounds(): void {
    const { width, height } = this.scale;
    this.backgrounds = BACKGROUNDS.map(({ key, scroll }) => ({
      image: this.add
        .tileSprite(0, 0, width, height, key)
        .setOrigin(0)
        .setScrollFactor(0)
        .setDepth(DEPTH.background),
      scroll,
    }));
  }

  private createScenery(): void {
    const texture = this.textures.get('scenery');
    for (const [name, area] of Object.entries(SCENERY_FRAMES)) {
      if (!texture.has(name)) {
        texture.add(name, 0, area.x, area.y, area.width, area.height);
      }
    }
    this.scenery = scatterScenery(MAP_SIZE, TILE).map((placement) => ({
      ...placement,
      image: this.add.image(placement.x, placement.floorY, 'scenery', placement.frame).setOrigin(0, 1),
      baseDepth: Math.max(...SCENERY_BASES[placement.frame].map(({ depth }) => depth)),
      band: 'inside',
    }));
    this.bases = this.createSceneryBases();

    this.hint = this.add.text(16, 16, 'Arrows or WASD: walk\nUp, W or Space: jump\n1: change view', {
      fontFamily: 'monospace',
      fontSize: '10px',
      color: '#3b1c12',
    });
    this.hint.setDepth(DEPTH.standing);
  }

  /** Creates the invisible solid areas that the scenery covers on the top-down floor. */
  private createSceneryBases(): Phaser.GameObjects.Zone[] {
    return this.scenery.flatMap(({ frame, x, floorY }) =>
      SCENERY_BASES[frame].map((base) => {
        const zone = this.add
          .zone(x + base.x, floorY - base.depth, base.width, base.depth)
          .setOrigin(0);
        this.physics.add.existing(zone, true);
        return zone;
      }),
    );
  }

  private createTiles(): void {
    const map = this.make.tilemap({
      width: LEVEL_WIDTH,
      height: LEVEL_HEIGHT,
      tileWidth: TILE,
      tileHeight: TILE,
    });
    const tileset = map.addTilesetImage('tileset')!;
    const createLayer = (name: string) =>
      (map.createBlankLayer(name, tileset)! as Phaser.Tilemaps.TilemapLayer).setDepth(DEPTH.tiles);
    const details = createLayer('details');
    const ground = createLayer('ground');
    const platforms = createLayer('platforms');

    for (const { x, width, top } of GROUND) {
      ground.fill(GROUND_TILE, x, top, width, LEVEL_HEIGHT - top);
      for (let column = x; column < x + width; column++) {
        details.putTileAt(GRASS_TILES[(column * 5) % GRASS_TILES.length], column, top - 1);
      }
    }
    ground.setCollision(GROUND_TILE);

    // Rough edges on the sides of pits and steps.
    for (const { x, width, top } of GROUND) {
      for (let row = top; row < LEVEL_HEIGHT; row++) {
        if (x > 0 && !ground.hasTileAt(x - 1, row)) {
          details.putTileAt(LEFT_EDGE_TILE, x - 1, row);
        }
        if (x + width < LEVEL_WIDTH && !ground.hasTileAt(x + width, row)) {
          details.putTileAt(RIGHT_EDGE_TILE, x + width, row);
        }
      }
    }

    for (const { type, x, y } of PLATFORMS) {
      platforms.putTilesAt(PLATFORM_TILES[type], x, y);
      // Only the top edge is solid, so the player can jump up through the platform.
      PLATFORM_TILES[type][0].forEach((_, column) => {
        platforms.getTileAt(x + column, y)!.setCollision(false, false, true, false);
      });
    }

    this.details = details;
    this.ground = ground;
    this.platforms = platforms;
  }

  private createPlayer(): void {
    if (!this.anims.exists('idle')) {
      for (const { key, frameRate } of PLAYER_ANIMATIONS) {
        this.createOutlineTexture(key);
        this.anims.create({
          key,
          frames: this.anims.generateFrameNumbers(`player-${key}`),
          frameRate,
          repeat: -1,
        });
      }
    }

    this.player = this.physics.add.sprite(0, 0, 'player-idle');
    this.player.setMaxVelocity(WALK_SPEED, MAX_FALL_SPEED);
    this.player.setCollideWorldBounds(true);
    this.player.setFlipX(true);
    this.player.play('idle');
    this.respawn();

    this.outline = this.add.image(0, 0, 'outline-idle', 0);
    // Runs after the physics step, so the outline never lags behind the player.
    this.events.on('postupdate', this.updateOutline, this);
    this.events.once('shutdown', () => this.events.off('postupdate', this.updateOutline, this));
  }

  /** Draws a copy of each animation frame, grown by one pixel and filled with the outline color. */
  private createOutlineTexture(key: string): void {
    const { frameWidth, frameHeight } = PLAYER_FRAME;
    const source = this.textures.get(`player-${key}`).getSourceImage() as HTMLImageElement;
    const frameCount = source.width / frameWidth;
    // One pixel of space on every side, because the feet touch the edge of the original frame.
    const width = frameWidth + 2;
    const height = frameHeight + 2;

    const texture = this.textures.createCanvas(`outline-${key}`, frameCount * width, height)!;
    const context = texture.getContext();
    for (let index = 0; index < frameCount; index++) {
      for (const [x, y] of [[0, 1], [2, 1], [1, 0], [1, 2]]) {
        context.drawImage(
          source,
          index * frameWidth, 0, frameWidth, frameHeight,
          index * width + x, y, frameWidth, frameHeight,
        );
      }
      texture.add(index, 0, index * width, 0, width, height);
    }
    context.globalCompositeOperation = 'source-in';
    context.fillStyle = OUTLINE_COLOR;
    context.fillRect(0, 0, texture.width, texture.height);
    texture.refresh();
  }

  /** Keeps the outline directly behind the player, in the same pose. */
  private updateOutline(): void {
    const { player } = this;
    this.outline
      .setTexture(player.texture.key.replace('player-', 'outline-'), player.frame.name)
      .setPosition(player.x, player.y)
      .setFlipX(player.flipX)
      .setDepth(player.depth - 0.0001);
  }

  private respawn(): void {
    this.behindScenery = false;
    this.player.setDepth(DEPTH.sidePlayer);
    this.player.body.reset(PLAYER_START.x * TILE, this.bandTop + PLAYER_START.y * TILE);
  }
}
