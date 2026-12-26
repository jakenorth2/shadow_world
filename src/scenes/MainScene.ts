import * as Phaser from 'phaser';
import {
  GROUND_ROW,
  LANE_COUNT,
  LEVEL_HEIGHT,
  LEVEL_WIDTH,
  PLATFORM_TILES,
  PLATFORM_TOPS,
  PLAYER_START,
  ARCH_TOP,
  SCENERY_BASES,
  SCENERY_FRAMES,
  SCENERY_BRANCH_SHADOWS,
  SCENERY_SHADOWS,
  TREE_SPECKS,
  type SceneryName,
  type GroundArea,
} from '../levels/level1';
import {
  CREATURES,
  CREATURE_DEPTH,
  findCreature,
  type CreatureName,
  type CreaturePlacement,
} from '../levels/creatures';
import { CreatureRoute, type Obstacle, type Point } from '../levels/creatureRoutes';
import { Walk, findPath } from '../levels/findPath';
import { AirDash, SideWalk, type Position } from '../levels/sideMoves';
import {
  addDebugItem,
  createDebugItem,
  debugItemKey,
  expandDebugItem,
  isDebugMap,
  isNewer,
  loadDebugMap,
  parseDebugMap,
  saveDebugMap,
  type DebugItem,
  type DebugMap,
} from '../levels/debugMap';
import { isSharedMap, readMapSeed } from '../levels/mapSeed';
import { placeCampCello } from '../levels/campCello';
import { placeCampTent } from '../levels/campTent';
import { placeCemeteries } from '../levels/cemeteries';
import { INHABITANTS, placeInhabitant } from '../levels/inhabitants';
import { placeNeighborhoods, repairHouses } from '../levels/neighborhoods';
import { placePathArches, placePathFences } from '../levels/pathScenery';
import { createRandom, random, randomFloat, randomInteger, randomSign, seedRandom } from '../levels/random';
import { FIXED_SCENERY, WORLD } from '../levels/worlds';
import { GamepadKeys } from '../input/gamepadKeys';
import { TouchControls } from '../input/touchControls';
import {
  OVAL_FLATNESS,
  coverArea,
  coverPicture,
  findBases,
  flipPart,
  flipScenery,
  layGround,
  scatterFenceRows,
  scatterGrass,
  scatterPlatforms,
  scatterScenery,
  scatterTerrain,
  type PlatformPlacement,
  type SceneryPlacement,
  type TerrainPlacement,
} from '../levels/scatter';
import { FriendConnection, type ConnectionStatus } from '../multiplayer/connection';
import { FriendMotion } from '../multiplayer/friendMotion';
import {
  CHARACTERS,
  parsePlayerState,
  ANIMATION_FRAMES,
  type Character,
  type PlayerAnimation,
  type PlayerState,
} from '../multiplayer/playerState';
import {
  GRASS_PATCH_WIDTH,
  createFootShade,
  createOutlineBreaks,
  HEIGHT_FROM_ABOVE,
  drawMound,
  drawPlatform,
  measureMound,
  measurePlatform,
  type MoundShape,
  type PlatformShape,
} from './drawMound';
import {
  BACKGROUND_COLORS,
  BRIGHT_GRASS_COLOR,
  DIRT_COLOR,
  FRINGE_COLOR,
  GROUND_COLOR,
  GROUND_PATTERN_COLOR,
  HINT_COLOR,
  PIT_COLOR,
  SCENERY_COLORS,
  SPECK_COLORS,
  mixColors,
  toCss,
  DASH_COLOR,
  ORB_COLORS,
} from './palette';
import { Fire, drawLogs } from './bonfire';
import { MoundOutline } from './moundOutline';
import { MusicNote } from './musicNote';
import gameEventsText from '../gameEvents.txt?raw';
import { parseGameEvents, type Corner, type Instruction, type Side } from './gameEvents';
import type { Speaker } from './speakers';
import { PitShape } from './pitShape';
import { createBoards, createHorizontalBoards } from './createBoards';
import { DebugMenu } from './debugMenu';
import { createDirtTexture } from './dirtTexture';
import { FOOTING_ROOM, drawFooting, type Contact } from './drawFooting';
import {
  CELLO_SHADES,
  Friend,
  createBlueTexture,
  createCover,
  fadeCover,
  findLook,
  outlineTextureKey,
  playerTextureKey,
  type Look,
} from './friend';
import { createHoldingTexture } from './holdingCello';
import { watchTaps } from '../input/taps';
import { HANGING_ROOM, drawHangingDirt } from './hangingDirt';
import { loadCharacter, otherCharacter, saveCharacter } from './character';
import { PhoneZoom } from './phoneZoom';
import { createSittingTexture } from './sitting';
import { ScreenMessage } from './screenMessage';
import { ShockOrb } from './shockOrb';
import { Fireflies } from './fireflies';
import { GroundDirt, type PathArea } from './groundDirt';
import { Snow, type SnowView } from './snow';
import {
  SHADOW_ALPHA,
  SHADOW_MARGIN,
  crumble,
  drawBranchShadows,
  drawShadow,
  type BranchPoint,
  type ShadowOval,
} from './shadows';
import { drawCello } from './cello';
import { drawTent } from './tent';

const TILE = 16;
const WALK_SPEED = 110;
/** Speed while the Shift key is held down. */
const SPRINT_SPEED = 180;
const DASH_SPEED = 380;
/** Length of a dash (milliseconds). */
const DASH_TIME = 170;
/** Time from the start of a dash until the next dash, in milliseconds. A color on the player fades meanwhile. */
const DASH_COOLDOWN = 3000;
/** Time from one electric orb until the next one, in milliseconds. Another color fades meanwhile. */
const ORB_COOLDOWN = 3000;
/** Volume of the sounds of the friend, compared to the player's own sounds. */
const FRIEND_VOLUME = 0.5;
/** Two taps in the same direction within this time start a dash (milliseconds). */
const DOUBLE_TAP_TIME = 250;
const JUMP_SPEED = 330;
/** Used by the physics in the side view and by the jump in the top-down view. */
export const GRAVITY = 900;
/** Upward speed left when the jump key is released early, which makes a shorter jump. */
const SHORT_JUMP_SPEED = 120;
const MAX_FALL_SPEED = 380;
/** The player can still jump this long after walking off an edge (milliseconds). */
const COYOTE_TIME = 80;
/** A jump pressed this long before landing still counts (milliseconds). */
const JUMP_BUFFER = 100;

/** How much larger the player looks at the top of a jump in the top-down view. */
const JUMP_GROWTH = 0.25;
const JUMP_HEIGHT = JUMP_SPEED ** 2 / (2 * GRAVITY);
/** How often the player can jump again in the air: twice makes a triple jump. */
const AIR_JUMPS = 2;
/** Every jump in the air is as strong as the first. */
const FULL_JUMP_HEIGHT = (1 + AIR_JUMPS) * JUMP_HEIGHT;
/**
 * Scenery up to this height can be jumped over in the top-down view. Taller pieces would need the
 * very top of a jump, which leaves no time to get across.
 */
const LOW_SCENERY_HEIGHT = 0.75 * JUMP_HEIGHT;
/** Height at which the player clears the regular tree: too high for one jump, easy with two. */
const TREE_CLEARANCE = JUMP_HEIGHT + 1;
/** Speed at which the player slides off low scenery after coming down on top of the scenery. */
const SLIDE_OFF_SPEED = 120;

const PLAYER_ANIMATIONS: { key: PlayerAnimation; frameRate: number }[] = [
  { key: 'idle', frameRate: 3 },
  { key: 'walk', frameRate: 12 },
  { key: 'jump', frameRate: 1 },
  // Much slower than the breathing of the standing player. The game draws these pictures of Mack.
  { key: 'sit', frameRate: 1.25 },
];
/** How long the player stands still before the player sits down, in seconds. */
const SIT_DOWN_TIME = 15;
/** How long a creature that touches the electric orb stands still and flashes, in milliseconds. */
const SHOCK_TIME = 700;
/** Time between two changes of the color of a shocked creature, in milliseconds. */
const SHOCK_FLASH_TIME = 70;
/** Free room around the music note, in pixels. */
const NOTE_ROOM = 16;
/** How many random places the music note tries. */
const NOTE_ATTEMPTS = 3000;
/** The music notes in the order in which they appear, which are also the names of the sounds. */
const NOTE_PROGRESSION = [
  'c2', 'd2', 'e2', 'f2', 'g2', 'a2', 'b2',
  'c3', 'd3', 'e3', 'f3', 'g3', 'a3', 'b3',
  'c4',
] as const;
type NoteName = (typeof NOTE_PROGRESSION)[number];
/** What happens in the game, written in gameEvents.txt. */
const GAME_EVENTS = parseGameEvents(gameEventsText);
/** How long a message of a game event takes to appear and to disappear, and how long it stays at least (milliseconds). */
const EVENT_MESSAGE_TIME = { fadeIn: 800, stay: 5000, fadeOut: 800 };
/** Distance between the player and someone who comes to talk, in pixels. */
const TALK_DISTANCE = 18;
/** How high above the ground someone dashes in during a game event, in pixels. */
const AIR_DASH_HEIGHT = 50;
/** How far someone in a game event goes around things on the way, in pixels. */
const WALK_DETOUR = 60;
/** Speed at which the walking pictures of a wandering character fit, in pixels per second. */
const ACTOR_STEP_SPEED = 75;
/** How many words an average adult reads silently in a minute. */
const READING_SPEED = 238;
/** Extra time to notice a new message before reading (milliseconds). */
const NOTICE_MESSAGE_TIME = 1000;
/** How long an average adult needs to notice and read a text, in milliseconds. */
const readingTime = (text: string): number =>
  NOTICE_MESSAGE_TIME + (text.split(/\s+/).filter(Boolean).length / READING_SPEED) * 60_000;
/** The wandering character looks for a place with this much room for the way around, in pixels. */
const WANDERER_REACH = 80;
const WANDERER_ATTEMPTS = 300;
/** How far from the player the cello can stand after the player puts the cello down, in pixels. */
const CELLO_GAPS = [2, 5, 8, 11];
/** How close to the cello the player has to be to pick the cello up: every place from above is close enough. */
const CELLO_REACH = { x: 16, y: 14 };
/** How far to the north or the south of the player the cello can stand in the top-down view, in pixels. */
const CELLO_DETOURS = [0, 2, -2, 5, -5, 8, -8];
/** How far beside the cello or the player a tap still counts, in pixels. */
const TAP_MARGIN = 8;
const PLAYER_FRAME = { frameWidth: 64, frameHeight: 48 };
/** Area of the 64x48 frame that the character's body fills. */
const PLAYER_BODY = { x: 28, y: 31, width: 8, height: 17 };
/** In the top-down view only the feet collide, so the player can stand close behind things. */
const PLAYER_FEET = { x: 28, y: 43, width: 8, height: 5 };
/** How far the shadows of the scenery lie to the right, away from the light, in pixels. */
const SHADOW_SHIFT = 3;
/** How high the player can jump under an arch before the head hits the top of the arch, in pixels. */
const ARCH_HEADROOM = ARCH_TOP.bottom - PLAYER_BODY.height;
/** Height that takes the player over an arch from above: just out of reach of a single jump. */
const ARCH_CLEARANCE = Math.max(ARCH_TOP.top, JUMP_HEIGHT + 1);

/** Background layers from back to front. Higher scroll values look closer. */
const BACKGROUNDS = [
  { key: 'bg-1', file: 'bg_1.png', scroll: 0.05 },
  { key: 'bg-2', file: 'bg_2.png', scroll: 0.15 },
  { key: 'bg-3', file: 'bg_3.png', scroll: 0.3 },
  { key: 'bg-4', file: 'bg_4.png', scroll: 0.5 },
];

/** Tile numbers in tileset.png. */
const TILESET_COLUMNS = 27;
const GROUND_TILE = 109;
const LEFT_EDGE_TILE = 108;
const RIGHT_EDGE_TILE = 110;
const GRASS_TILES = WORLD.grassTiles;
/** Tiles of plain ground between two patterns in the ground: the smallest and the largest number. */
const PATTERN_GAP = { min: 2, max: 7 };
/** Width of the middle of a pattern in the ground, in tiles. */
const PATTERN_WIDTH = { min: 1, max: 4 };

const LEVEL_PIXEL_WIDTH = LEVEL_WIDTH * TILE;
const LEVEL_PIXEL_HEIGHT = LEVEL_HEIGHT * TILE;
/** The top-down map is a square that is as wide as the side-view level. */
const MAP_SIZE = LEVEL_PIXEL_WIDTH;
/** Height of a lane on the top-down map, in pixels. A lane is a little higher than the screen. */
const LANE_HEIGHT = MAP_SIZE / LANE_COUNT;

/** The number of the lane at a height on the top-down map, counted from 0 in the north. */
const laneAt = (y: number) => Phaser.Math.Clamp(Math.floor(y / LANE_HEIGHT), 0, LANE_COUNT - 1);

/** Size of the player's shadow on the ground, in pixels. */
const PLAYER_SHADOW = { width: 17, height: 8 };
/** Room around the grass in a grass picture for the specks of shadow, in pixels. */
const GRASS_SPECK_ROOM = 4;
/** Number of color steps of the scenery between the side view and the top-down view. */
const SCENERY_SHADES = 10;
/** Number of different drawings of the dirt around the foot of each kind of scenery. */
const FOOTING_VARIANTS = 4;
/** Gaps in the bottom of the scenery up to this width are covered by the same dirt, in pixels. */
const FOOTING_GAP = 6;
/** Share of the grass clumps that are missing along the front edge of a mound. */
const MOUND_GRASS_GAPS = 0.35;
/** Width of the boards that run from left to right on some of the platforms, in pixels. */
const BOARD_WIDTH = 4;
/** Opacity of a high platform while the player is hidden behind or under the platform. */
const PLATFORM_SEE_THROUGH = 0.5;
/** How long a platform takes to appear or disappear in the top-down view (milliseconds). */
const PLATFORM_FADE_TIME = 200;
/**
 * Upward speed at which the high platforms start to appear during a jump. The speed is just above
 * zero, so that the platforms are visible at the top of the jump, in time for the next jump.
 */
const REVEAL_SPEED = 150;
/** How far above a platform the jumps have to reach before the platform appears, in pixels. */
const REVEAL_MARGIN = 8;
/** Widest gap that the player can jump across to a higher platform, in pixels. */
const PLATFORM_REACH = 60;
/** Distance between two bright specks on the wall of a mound, on average, in pixels. */
const WALL_SPECK_SPACING = 40;
/** Clumps of dirt and grass around the foot of a mound, for each tile of its width. */
const FOOT_DIRT_PER_TILE = 5;
const FOOT_GRASS_PER_TILE = 0.7;
/**
 * Average heaps of dirt on each side of a mound, before they are made uneven. `x` is the distance from the end
 * of the mound in pixels. `height` is compared to the wall.
 */
const MOUND_HEAPS = [
  { x: 11, offset: 4, radius: 13, height: 0.5 },
  { x: -3, offset: 4, radius: 15, height: 0.75 },
  { x: -16, offset: 7, radius: 12, height: 0.4 },
];
/** How far pits, mounds and platforms outside the side view move away while the view changes. */
const TERRAIN_SLIDE = 400;
/** Width of the pits, mounds and platforms from the north when they reach the horizon: 1 is normal. */
const HORIZON_SIZE = 0.5;
/**
 * A pit in the north that reaches out of the window hangs on the horizon while the view changes. The
 * pit moves there during this first part of the way from the top-down view.
 */
const HORIZON_PIN_SHARE = 0.3;
/** How far down the picture of a pit the wall reaches its darkest color: 1 is the whole height. */
const PIT_WALL_SHARE = 0.8;
/** How long the player takes to disappear into a pit in the top-down view (milliseconds). */
const PIT_FALL_TIME = 500;
/** Outline that keeps the black player visible on the dark floor. */
const OUTLINE_COLOR = '#f4d873';
/** Length of the change between the side view and the top-down view (milliseconds). */
const VIEW_CHANGE_TIME = 1500;
/** Time in which the walls of the pits fade, right next to the side view (milliseconds). */
const PIT_WALL_FADE_TIME = 250;
/** Share of that time that a jump onto raised ground takes. The jump lands when the camera arrives. */
const VIEW_JUMP_SHARE = ((2 * JUMP_SPEED) / GRAVITY) * (1000 / VIEW_CHANGE_TIME);
/** Distance from the middle of the player frame to the feet. */
const FEET_OFFSET = PLAYER_FRAME.frameHeight / 2;
/** Scenery that stands lower than this in the window leaves the side view: the bottom third. */
const NEAR_SCENERY_TOP = (LEVEL_PIXEL_HEIGHT * 2) / 3;
/** How much that scenery grows on the way out, as if it comes towards the camera: 1 is double size. */
const NEAR_SCENERY_GROWTH = 1;

/** How fast the place on the map moves to the terrain that the player touches in the side view. */
const MAP_SLIDE_SPEED = 300;
/** Time in which the friend appears or disappears in the side view (milliseconds). */
const FRIEND_FADE_TIME = 250;
/** Depth in a pit at which the friend is out of sight from above, in pixels. */
const FRIEND_FALL_DEPTH = 70;
/**
 * Look of the friend in the side view from one lane and from two lanes away. Lanes to the north are
 * farther from the viewer, and lanes to the south are nearer. From more lanes away, the friend is
 * out of sight.
 */
const OTHER_LANE_LOOKS = [
  { alpha: 0.6, north: 0.8, south: 1.2 },
  { alpha: 0.3, north: 0.64, south: 1.4 },
];
/**
 * Scenery that hides a friend in another lane, with the part that touches the ground: the trunk of a
 * tree, the pillars of an arch, or the whole house. Everything else is too small or see-through.
 */
const HIDING_SCENERY: readonly SceneryName[] = [
  'house',
  'repairedHouse',
  'arch',
  'tree',
  'bigTree',
  'pine',
  'crookedTree',
  'tower',
  'leaningTower',
  'hangingTree',
  'smallPine',
  'pillar',
];
/** Scenery without the dirt around the foot in the top-down view. Add more names here. */
const SCENERY_WITHOUT_DIRT: readonly SceneryName[] = ['tent', 'cello'];
/** How far a piece sinks into the ground in the side view, which hides an uneven bottom, in pixels. */
const SIDE_VIEW_SINK: Partial<Record<SceneryName, number>> = { tent: 8, cello: 1 };
/** Size of the friend in the side view while the friend walks behind or in front of a pit. */
const PIT_DETOUR_SCALE = { behind: 0.7, inFront: 1.2 };
/** Distance over which the friend changes to that size at both ends of a pit, in pixels. */
const PIT_DETOUR_RAMP = 32;
/** How long a message about the friend stays on the screen (milliseconds). */
const NOTICE_TIME = 3000;
const NOTICES: Partial<Record<ConnectionStatus, string>> = {
  connected: 'Your friend is here',
  full: 'This map already has two players',
};

/** Color of the lines in debug mode: a cyan that nothing else in the game has. */
const DEBUG_COLOR = 0x00ffff;

/** Explanation of the controls at the start of the level. */
/** Whether the player can switch between Mack and Celia. */
const CAN_CHANGE_CHARACTER: boolean = false;
const HINTS = {
  keyboard: [
    'Arrows or WASD: walk',
    'Shift: sprint',
    'Left or right twice: dash, from above also up or down',
    'Up, W or Space: jump, up to twice more in the air',
    'E: electric orb',
    `Q: change view${CAN_CHANGE_CHARACTER ? ', X: change character' : ''}`,
  ],
  gamepad: [
    'Left stick or D-pad: walk',
    'X or a trigger: sprint',
    'B: dash',
    'A: jump, up to twice more in the air',
    'Shoulder buttons: electric orb',
    `Y: change view${CAN_CHANGE_CHARACTER ? ', small left button: change character' : ''}`,
  ],
  touch: [
    'Touch the bottom left: walk, twice: dash',
    `Above that: change view${CAN_CHANGE_CHARACTER ? ', on the right: change character' : ''}`,
    'Bottom right, inner half: run',
    'Bottom right, outer half: jump, up to 3 times',
    'Top right corner, held upright the middle: electric orb',
  ],
};
/** Drawing order. Scenery and the player are sorted by where they stand on the map. */
const DEPTH = {
  background: 0,
  farSnow: 0.5,
  floor: 1,
  groundDirt: 1.5,
  shadows: 2,
  groundLight: 2.5,
  groundPattern: 2.8,
  landedSnow: 2.9,
  // The pits cover the shadows, because there is no ground for a shadow to fall on.
  pits: 3,
  behindScenery: 9,
  standing: 10,
  tiles: 20,
  nearScenery: 25,
  sidePlayer: 30,
  snow: 35,
  debug: 40,
  notice: 41,
};

type Direction = 'up' | 'down' | 'left' | 'right';
/** Which way each direction points on the screen. */
const DIRECTIONS: Record<Direction, { x: number; y: number }> = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};
type View = 'side' | 'changing' | 'topDown' | 'falling';

/** Where something on the map is, compared to the band of the map that the side view shows. */
type Band = 'above' | 'inside' | 'below';

interface Terrain extends TerrainPlacement {
  image: Phaser.GameObjects.Image;
  band: Band;
}

interface Pit extends Terrain {
  shape: PitShape;
  texture: Phaser.Textures.CanvasTexture;
  /** The far wall of the pit in the side view. */
  wall: Phaser.GameObjects.Image;
}

interface Mound extends Terrain {
  shape: MoundShape;
  texture: Phaser.Textures.CanvasTexture;
  /** Camera tilt that the picture was last drawn for. */
  drawnTilt: number;
}

/** A platform that floats above the floor. The player can walk under and jump up through it. */
interface Platform extends PlatformPlacement {
  image: Phaser.GameObjects.Image;
  /** Shadow on the floor under the platform. */
  shadow: Phaser.GameObjects.Image;
  band: Band;
  shape: PlatformShape;
  texture: Phaser.Textures.CanvasTexture;
  /** Camera tilt that the picture was last drawn for. */
  drawnTilt: number;
}

interface SceneryPiece extends SceneryPlacement {
  image: Phaser.GameObjects.Image;
  shadow: Phaser.GameObjects.Image;
  /** Dirt that covers the flat bottom of the piece in the top-down view. */
  footing: Phaser.GameObjects.Image;
  /** Dirt that hangs below a piece over a pit in the side view. */
  hangingDirt?: Phaser.GameObjects.Image;
  zones: Phaser.GameObjects.Zone[];
  /** The one of the solid areas that the player can walk under. */
  archTop?: Phaser.GameObjects.Zone;
  /** The flame and the light of a bonfire. */
  fire?: Fire;
  /** How far the solid base reaches back from `floorY`. */
  baseDepth: number;
  band: Band;
}

/** A living thing. `x` and `floorY` change while the creature walks around. The player can walk through a creature. */
interface CreaturePiece extends CreaturePlacement {
  image: Phaser.GameObjects.Sprite;
  shadow: Phaser.GameObjects.Image;
  band: Band;
  /** The place where the creature was put, and the way around there. */
  home: CreaturePlacement;
  /** Decides about the way around, the same for all players. */
  seed: string;
  route?: { step(from: Point, time: number, seconds: number): Position };
  /** Height of the feet above the flat ground, for a character in a game event. */
  lift?: number;
  /** A character in a game event, who is in front of the scenery in the side view. */
  isActor?: boolean;
  /** When the electric shock of the creature ends, on the clock of the game. */
  shockEnd?: number;
}

/** The parts of the game that belong to one item on a debug map. */
interface DebugPieces {
  item: DebugItem;
  pits: Pit[];
  mounds: Mound[];
  floaters: Platform[];
  scenery: SceneryPiece[];
  creatures: CreaturePiece[];
}

const MAP_SIZES = { mapSize: MAP_SIZE, laneHeight: LANE_HEIGHT, tileSize: TILE };

/**
 * The world is a square map seen from above. The side view shows one band of the map, as high as
 * the screen, with everything in the band standing on the ground of the level. Only the scenery in
 * the bottom third of the band is left out, because that scenery is too close to the camera.
 */
export class MainScene extends Phaser.Scene {
  private player!: Phaser.Types.Physics.Arcade.SpriteWithDynamicBody;
  private outline!: Phaser.GameObjects.Image;
  private playerShadow!: Phaser.GameObjects.Image;
  /** Stands in for the player sprite while the player is above the top-down floor. */
  private raisedPlayer!: Phaser.GameObjects.Image;
  private dashCover!: Phaser.GameObjects.Image;
  private orbCover!: Phaser.GameObjects.Image;
  /** Height of the feet above the top-down floor, in side-view pixels. */
  private height = 0;
  private climbSpeed = 0;
  /** The mound or platform that the player stands on, or stood on before the current jump. */
  private standingOn?: Mound | Platform;
  /** Platforms up to this height appear, because the jumps that are left reach them. */
  private revealedHeight = 0;
  private jumpScale = 1;
  private cursors!: Phaser.Types.Input.Keyboard.CursorKeys;
  private wasd!: Record<Direction, Phaser.Input.Keyboard.Key>;
  private gamepad!: GamepadKeys;
  private touch!: TouchControls;
  /** Every key that jumps in the side view. */
  private jumpKeys: Phaser.Input.Keyboard.Key[] = [];
  private backgrounds: { image: Phaser.GameObjects.TileSprite; scroll: number }[] = [];
  private scenery: SceneryPiece[] = [];
  private creatures: CreaturePiece[] = [];
  /** The neighborhoods and the cemeteries. */
  private sceneryGroups: SceneryPlacement[][] = [];
  private note?: MusicNote;
  /** The collected notes that are still fading out. */
  private fadingNotes: MusicNote[] = [];
  private isFriendAtNote = false;
  /** The character that the player does not play, who wanders around while the player is alone. */
  private wanderer?: CreaturePiece;
  /** Whether the player has already met a friend, and so got a character. */
  private hasMetFriend = false;
  /** Solid areas of the scenery on the top-down map. */
  private bases: Phaser.GameObjects.Zone[] = [];
  private pits: Pit[] = [];
  private mounds: Mound[] = [];
  private floaters: Platform[] = [];
  /** Grass on the top-down floor. A blitter draws many small pictures at once. */
  /** Patches and paths of bare dirt on the floor of the top-down view. */
  private groundDirt?: Phaser.GameObjects.Image;
  private tufts: { image: Phaser.GameObjects.Image; footY: number }[] = [];
  /** The ground in the side view, with the pits and mounds in the current band. */
  private groundAreas: GroundArea[] = [];
  /** Top edge, on the map, of the window that the side view shows: in the middle of the lane. */
  private bandTop = 0;
  /** Top edge of the lane that the side view shows. */
  private laneTop = 0;
  /** Where the camera is in the top-down view at the start or the end of a change of the view. */
  private topDownScroll = 0;
  /** Where the feet are on the map while the player is in the side view. */
  private mapFeetY = 0;
  /** Lines on the top-down floor between the lanes, for debug mode. */
  private laneBorders: Phaser.GameObjects.Rectangle[] = [];
  /** Everything that only debug mode shows. */
  private debugLayer!: Phaser.GameObjects.Layer;
  private debugText!: Phaser.GameObjects.Text;
  /** Why the friend looks the way the friend does in the side view, for debug mode. */
  private friendNote = '';
  private seed = '';
  /** What the players have placed, if this is a debug map. */
  private debugMap?: DebugMap;
  private debugMenu?: DebugMenu;
  /** Everything from the debug map that exists in the game, by the key of the item. */
  private debugPieces = new Map<string, DebugPieces>();
  /** How far the bumps of the ground stick out from the edge tile, for each of its rows. */
  private bumps: number[] = [];
  /** Current camera tilt from 0 (side) to 1 (top-down). */
  private tilt = 0;
  /** Height above the flat ground at the start and the end of a change of the view. */
  private changeHeights = { from: 0, to: 0, progress: 0 };
  private friend!: Friend;
  /** Whether this player has the blue cape. The friend always has the other color. */
  private isBlue = false;
  /** The cello in the hands of the player, which is not on the map in the meantime. */
  private heldCello?: SceneryPiece;
  /** Shows how to pick up the cello that is near the player. */
  private celloHint!: Phaser.GameObjects.Text;
  /** What the pictures of the player show at the moment. */
  private shownLook: Look = 'mack';
  /** Who this player plays. */
  private character: Character = 'mack';
  private friendMotion = new FriendMotion();
  private orb!: ShockOrb;
  private friendOrb!: ShockOrb;
  /** How many orbs this player has cast. */
  private shocks = 0;
  /** The same for the friend, as far as this game has shown the orbs. */
  private friendShocks?: number;
  /** When the player can cast the next orb, and the same for the friend. */
  private orbReady = -Infinity;
  private friendOrbReady = -Infinity;
  private connectionStatus: ConnectionStatus = 'connecting';
  /** How well the friend is visible in the side view, from 0 to 1. */
  private friendSideAlpha = 0;
  /** Size of the friend in the side view, which changes smoothly between two lanes. */
  private friendSideScale = 1;
  /** Where the friend was drawn last, to see whether the friend moves. */
  private friendLastPlace = { x: 0, feetY: 0 };
  /** Height of the side-view ground under the friend, which changes smoothly. */
  private friendGround = 0;
  /** The mound or platform that the friend is on or above. */
  private friendLedge?: Mound | Platform;
  private notice!: Phaser.GameObjects.Text;
  private message!: ScreenMessage;
  /** True while the player walks behind the scenery in the side view. */
  private behindScenery = false;
  /** Pixels of the textures that were checked for overlap, by texture key. */
  private pixels = new Map<string, ImageData>();
  private hint!: Phaser.GameObjects.Text;
  private phoneZoom!: PhoneZoom;
  private snow?: Snow;
  private fireflies?: Fireflies;
  private floor!: Phaser.GameObjects.Graphics;
  /** Shows through the holes of the patterns in the ground of the side view. */
  private groundPattern?: Phaser.GameObjects.Rectangle;
  private ground!: Phaser.Tilemaps.TilemapLayer;
  private details!: Phaser.Tilemaps.TilemapLayer;
  /** Solid tiles of the platforms in the side view. The pictures of the floaters are shown instead. */
  private platforms!: Phaser.Tilemaps.TilemapLayer;
  /** Solid tiles of the raised areas in the side view. The pictures of the mounds are shown instead. */
  private raisedGround!: Phaser.Tilemaps.TilemapLayer;
  private groundCollider!: Phaser.Physics.Arcade.Collider;
  /** The low piece of scenery that the player is jumping over in the top-down view. */
  private crossing?: SceneryPiece;
  private sceneryCollider!: Phaser.Physics.Arcade.Collider;
  private view: View = 'side';
  /** The view that a game event asked for, until the camera is there. */
  private cameraTarget?: 'side' | 'topDown';
  /** Whether the player can control the character. A game event can turn this off. */
  private hasControls = true;
  /** What the game events wait for. */
  private conditions: { isTrue: () => boolean; resolve: () => void }[] = [];
  /** The characters who walked in during a game event, and the corners where they came from. */
  private readonly actors = new Map<Speaker, { piece: CreaturePiece; from: Corner }>();
  /** How long the player has been standing still, in seconds. */
  private stillTime = 0;
  private lastOnGround = -Infinity;
  private lastJumpPress = -Infinity;
  /** Direction of the current dash, if any. */
  private dash?: Direction;
  private dashEnd = -Infinity;
  /** When the player can dash again. */
  private dashReady = -Infinity;
  /** The same for the friend, whose dash this game only watches. */
  private friendDashReady = -Infinity;
  private friendWasDashing = false;
  /** Where the feet were at the start of the last dash step in the top-down view. */
  private dashFrom?: { x: number; y: number; direction: Direction };
  /** Whether the player can still dash once in the air. */
  private canAirDash = true;
  private lastTap: { direction?: Direction; time: number } = { time: -Infinity };
  /** How often the player can still jump in the air before landing. */
  private airJumps = AIR_JUMPS;

  constructor() {
    super('MainScene');
  }

  preload(): void {
    for (const { key, file } of BACKGROUNDS) {
      this.load.image(key, `assets/Backgrounds/${WORLD.backgroundFolder}/${file}`);
    }
    this.load.image('tileset', 'assets/Tilesets/tileset.png');
    this.load.image('scenery', 'assets/Tilesets/foreground.png');
    if (WORLD.neighborhoods) {
      this.load.image('repaired-house', 'assets/House/repaired_house.png');
    }

    this.load.audio('dash', 'assets/Sounds/dash.mp3');
    this.load.audio('orb', 'assets/Sounds/orb.mp3');
    for (const name of NOTE_PROGRESSION) {
      this.load.audio(name, `assets/Sounds/${name}.mp3`);
    }

    for (const { key } of PLAYER_ANIMATIONS) {
      if (key !== 'sit') {
        const path = `assets/Mack/Sprite Sheet/mack_${key}.png`;
        this.load.spritesheet(playerTextureKey('mack', key, false), path, PLAYER_FRAME);
      }
      const path = `assets/Celia/celia_${key}.png`;
      this.load.spritesheet(playerTextureKey('celia', key, false), path, PLAYER_FRAME);
    }
    // The debug maps can have every creature. The other maps only have the ones of the groups.
    const creatures = isDebugMap(readMapSeed())
      ? (Object.keys(CREATURES) as CreatureName[])
      : [...Object.values(INHABITANTS), ...CHARACTERS];
    for (const name of creatures) {
      const { folder = 'Enemies', file, frameWidth, frameHeight, walk } = findCreature(name);
      const load = (key: string, path: string, width: number) =>
        this.load.spritesheet(key, `assets/${folder}/${path}.png`, { frameWidth: width, frameHeight });
      load(`creature-${name}`, file, frameWidth);
      if (walk) {
        load(`creature-${name}-walk`, walk.file, walk.frameWidth ?? frameWidth);
      }
    }
  }

  create(): void {
    this.creatures = [];
    this.sceneryGroups = [];
    this.behindScenery = false;
    this.heldCello = undefined;
    this.stillTime = 0;
    this.mapFeetY = MAP_SIZE / 2 + LANE_HEIGHT / 2;
    const seed = readMapSeed();
    this.seed = seed;
    this.debugMap = isDebugMap(seed) ? loadDebugMap(seed, MAP_SIZES) : undefined;
    this.createBackgrounds();
    this.createSnow();
    this.createFireflies();
    // The floor stays with the screen vertically, so it fills the window anywhere on the map.
    this.floor = this.add.graphics().setDepth(DEPTH.floor).setScrollFactor(1, 0);
    // Each part has its own random numbers, so that a change to one part does not move the others.
    seedRandom(`${seed}/terrain`);
    this.createTerrain();
    seedRandom(`${seed}/grass`);
    this.createGrass();
    seedRandom(`${seed}/scenery`);
    this.createScenery();
    seedRandom(`${seed}/dirt`);
    this.createGroundDirt();
    seedRandom(`${seed}/creatures`);
    this.createInhabitants();
    this.createNote(0);
    // On a shared map, the first player starts as Mack. The second player gets the other character.
    this.character = isSharedMap(seed) || !CAN_CHANGE_CHARACTER ? 'mack' : loadCharacter();
    this.hasMetFriend = false;
    this.createWanderer();
    this.createDebugLayer();
    this.createTiles();
    this.selectLane(laneAt(this.mapFeetY));
    this.topDownScroll = this.bandTop;
    this.createPlayer();
    this.groundCollider = this.physics.add.collider(this.player, [
      this.ground,
      this.raisedGround,
      this.platforms,
    ]);
    this.sceneryCollider = this.physics.add.collider(
      this.player,
      this.bases,
      undefined,
      (_player, base) => !this.canCross(base as Phaser.GameObjects.Zone),
    );

    this.cameras.main.startFollow(this.player, true, 0.15, 0.15);

    this.phoneZoom = new PhoneZoom(this.scale);
    this.createControls();
    this.applyTilt(0);
    this.startView('side');
    this.connectFriend();
    // On a debug map, the player builds, and does not wait for a story.
    if (!this.debugMap) {
      void this.runInstructions(GAME_EVENTS.start);
    }
    this.showEventProblems();
    if (this.debugMap) {
      this.startDebugMap();
    }
  }

  update(time: number, delta: number): void {
    this.updateGamepad();
    this.updateEventEffects();
    this.updateDebugMap();
    // The legs keep up with the speed.
    this.player.anims.timeScale = this.moveSpeed / WALK_SPEED;
    if (this.view === 'side') {
      this.updateSideView(time, delta / 1000);
    } else if (this.view === 'topDown') {
      this.updateTopDownView(time, delta / 1000);
    }
    this.updateCreatures(delta / 1000);
    this.updateNote();
    this.updateCelloHint();

    for (const { image, scroll } of this.backgrounds) {
      image.tilePositionX = Math.round(this.cameras.main.scrollX * scroll);
    }
    this.updatePhoneZoom(delta / 1000);
    const view: SnowView = {
      tilt: this.tilt,
      scrollX: this.cameras.main.scrollX,
      floorTop: this.view === 'changing' ? this.topDownScroll : this.cameras.main.scrollY,
      groundY: this.bandTop + GROUND_ROW * TILE,
      isOverPit: (x, floorY) => this.isOverPit(x, floorY),
    };
    this.snow?.update(delta / 1000, view);
    this.fireflies?.update(delta / 1000, view);
  }

  /** Whether there is a pit instead of ground at a place in the current view. */
  private isOverPit(x: number, floorY: number): boolean {
    return this.pits.some((pit) =>
      this.tilt < 0.5
        ? pit.band === 'inside' && x > pit.x * TILE && x < (pit.x + pit.width) * TILE
        : this.isInsidePit(pit, x, floorY),
    );
  }

  /** Keeps the player in the window on a phone, and the texts at the edges of the window. */
  private updatePhoneZoom(delta: number): void {
    const { scrollX, scrollY } = this.cameras.main;
    this.phoneZoom.follow(this.player.x - scrollX, this.player.y - scrollY, delta);
    const { x, y, bottom, centerX } = this.phoneZoom.view;
    this.hint.y = Math.round(this.cameras.main.getBounds().y + y) + TILE;
    this.notice.setPosition(Math.round(centerX), Math.round(y) + 14);
    this.debugText.setPosition(Math.round(x) + 8, Math.round(bottom) - 8);
  }

  private createControls(): void {
    const keyboard = this.input.keyboard!;
    this.cursors = keyboard.createCursorKeys();
    this.wasd = keyboard.addKeys({ up: 'W', left: 'A', down: 'S', right: 'D' }) as Record<
      Direction,
      Phaser.Input.Keyboard.Key
    >;
    this.gamepad = new GamepadKeys(keyboard);
    this.touch = new TouchControls();
    this.events.once('shutdown', () => this.touch.destroy());
    const { jump, shock, changeView, changeCharacter, cello } = this.gamepad.keys;
    // Up on the stick does not jump, because that is easy to do by accident.
    this.jumpKeys = [this.cursors.up, this.cursors.space, this.wasd.up, jump];
    const onPress = (keys: Phaser.Input.Keyboard.Key[], action: () => void) =>
      keys.forEach((key) => key.on('down', () => this.hasControls && action()));
    onPress([shock, keyboard.addKey('E')], () => this.castOrb());
    onPress([changeView, keyboard.addKey('Q')], () => this.changeView());
    if (CAN_CHANGE_CHARACTER) {
      onPress([changeCharacter, keyboard.addKey('X')], () => this.changeCharacter());
    }
    onPress([cello, keyboard.addKey('C')], () => this.pickUpCello() || this.putDownCello());
    this.events.once('shutdown', watchTaps((x, y, isOnControls) => this.tapCello(x, y, isOnControls)));
    this.celloHint = this.add
      .text(0, 0, '', { fontFamily: 'monospace', fontSize: '10px', color: '#f4d873' })
      .setStroke('#000000', 3)
      .setOrigin(0.5, 1)
      .setDepth(DEPTH.notice)
      .setVisible(false);
    keyboard.addKey('B').on('down', () => this.debugLayer.setVisible(!this.debugLayer.visible));
    this.updateHint();
  }

  private updateHint(): void {
    const isTouch = this.touch.isAvailable && !this.gamepad.isConnected;
    let lines = isTouch ? HINTS.touch : HINTS.keyboard;
    if (this.gamepad.isConnected) {
      lines = HINTS.gamepad;
    }
    this.hint.setText(this.debugMap ? [...lines, 'Right click: place creatures, from above everything'] : lines);
  }

  private updateGamepad(): void {
    const wasConnected = this.gamepad.isConnected;
    this.gamepad.update(this.touch.read());
    if (this.gamepad.isConnected !== wasConnected) {
      // A controller such as the Backbone needs no buttons on the screen.
      this.touch.setVisible(!this.gamepad.isConnected);
      this.updateHint();
    }
  }

  /** Whether the player holds a direction, with the arrow keys, the WASD keys or a controller. */
  private isHeld(direction: Direction): boolean {
    return this.directionKeys(direction).some((key) => key.isDown);
  }

  private directionKeys(direction: Direction): Phaser.Input.Keyboard.Key[] {
    return [this.cursors[direction], this.wasd[direction], this.gamepad.keys[direction]];
  }

  /** Walking speed, or sprinting speed while the player holds a key or a button for sprinting. */
  private get moveSpeed(): number {
    const isSprinting = this.cursors.shift.isDown || this.gamepad.keys.sprint.isDown;
    return isSprinting ? SPRINT_SPEED : WALK_SPEED;
  }

  /** Starts a dash after a double tap or with the dash button of a controller, and stops the dash when time is up. */
  private updateDash(time: number, onGround: boolean, directions: readonly Direction[]): void {
    if (onGround) {
      this.canAirDash = true;
    }
    if (this.dash && time >= this.dashEnd) {
      this.dash = undefined;
    }
    const isReady = !this.dash && time >= this.dashReady;
    const canDash = isReady && (onGround || this.canAirDash);
    const startDash = (direction: Direction) => {
      this.dash = direction;
      this.dashEnd = time + DASH_TIME;
      this.dashReady = time + DASH_COOLDOWN;
      this.playSound('dash', 1);
      this.canAirDash = onGround;
      this.lastTap = { time: -Infinity };
    };
    if (Phaser.Input.Keyboard.JustDown(this.gamepad.keys.dash) && canDash) {
      const facing = this.player.flipX ? 'right' : 'left';
      startDash(directions.find((direction) => this.isHeld(direction)) ?? facing);
      return;
    }
    for (const direction of directions) {
      // Check every key, because JustDown also clears the key press.
      const taps = this.directionKeys(direction).filter((key) =>
        Phaser.Input.Keyboard.JustDown(key),
      );
      if (taps.length === 0) {
        continue;
      }
      const isDoubleTap =
        this.lastTap.direction === direction && time - this.lastTap.time <= DOUBLE_TAP_TIME;
      if (isDoubleTap && canDash && !this.dash) {
        startDash(direction);
      } else {
        this.lastTap = { direction, time };
      }
    }
  }

  private playSound(key: 'dash' | 'orb' | NoteName, volume: number): void {
    // Before the first key press or touch, a browser keeps sounds back and would play them later.
    if (!this.sound.locked) {
      this.sound.play(key, { volume });
    }
  }

  /** How much of a cooldown is left, from 1 at the start to 0 at the end. */
  private cooldownLeft(ready: number, cooldown: number): number {
    return Phaser.Math.Clamp((ready - this.time.now) / cooldown, 0, 1);
  }

  private stopDash(): void {
    this.dash = undefined;
  }

  /**
   * Moves the player back to the first solid scenery on the path of the last dash step. A dash can
   * be so fast that the physics engine misses a thin base, such as the base of a fence.
   */
  private stopDashAtScenery(): void {
    const { body } = this.player;
    const from = this.dashFrom;
    if (!from) {
      return;
    }
    const direction = DIRECTIONS[from.direction];
    const axis = direction.x !== 0 ? 'x' : 'y';
    const across = axis === 'x' ? 'y' : 'x';
    const size = { x: body.width, y: body.height };
    let moved = Math.abs(body.position[axis] - from[axis]);
    for (const base of this.bases) {
      const baseSize = { x: base.width, y: base.height };
      const isInPath =
        from[across] < base[across] + baseSize[across] && from[across] + size[across] > base[across];
      const gap =
        direction[axis] > 0
          ? base[axis] - from[axis] - size[axis]
          : from[axis] - base[axis] - baseSize[axis];
      // A gap just below zero is a rounding difference while the player touches the base.
      if (isInPath && gap > -0.1 && gap < moved && !this.canCross(base)) {
        moved = Math.max(gap, 0);
        body.position[axis] = from[axis] + direction[axis] * moved;
        body.updateCenter();
      }
    }
  }

  private updateSideView(time: number, seconds: number): void {
    const body = this.player.body;
    const onGround = body.blocked.down;

    const direction = this.horizontalInput();
    this.updateDash(time, onGround, ['left', 'right']);
    this.player.setVelocityX(direction * this.moveSpeed);
    if (this.dash) {
      // A dash goes straight ahead, also in the air.
      this.player.setVelocity(DIRECTIONS[this.dash].x * DASH_SPEED, 0);
    }

    if (onGround) {
      this.lastOnGround = time;
      this.airJumps = AIR_JUMPS;
    }
    // Check every key, because JustDown also clears the key press.
    const jumpPresses = this.jumpKeys.filter((key) => Phaser.Input.Keyboard.JustDown(key));
    if (jumpPresses.length > 0) {
      this.lastJumpPress = time;
    }
    if (time - this.lastJumpPress <= JUMP_BUFFER && time - this.lastOnGround <= COYOTE_TIME) {
      this.player.setVelocityY(-JUMP_SPEED);
      this.stopDash();
      this.lastJumpPress = -Infinity;
      this.lastOnGround = -Infinity;
    } else if (jumpPresses.length > 0 && this.airJumps > 0) {
      this.player.setVelocityY(-JUMP_SPEED);
      this.stopDash();
      this.lastJumpPress = -Infinity;
      this.airJumps--;
    } else if (!this.jumpKeys.some((key) => key.isDown) && body.velocity.y < -SHORT_JUMP_SPEED) {
      this.player.setVelocityY(-SHORT_JUMP_SPEED);
    }

    if (!onGround || body.velocity.y < 0 || this.dash) {
      this.stillTime = 0;
      this.player.play('jump', true);
    } else {
      this.playOnGround(direction !== 0, seconds);
    }

    // Once the player has walked out into full view, the player passes in front of the scenery.
    // In the air, gaps between branches do not count, so the player must be clear of every piece.
    const inTheOpen = onGround || this.sceneryAt(this.player.x).length === 0;
    if (this.behindScenery && direction !== 0 && inTheOpen && !this.isCoveredByScenery()) {
      this.behindScenery = false;
      this.player.setDepth(DEPTH.sidePlayer);
    }

    this.slideOverMap(seconds);
    if (this.player.y > this.bandTop + LEVEL_PIXEL_HEIGHT + PLAYER_FRAME.frameHeight) {
      this.respawn();
    }
  }

  /** Shows the player walking, standing, or sitting after standing still for a while. */
  private playOnGround(isWalking: boolean, seconds: number): void {
    this.stillTime = isWalking ? 0 : this.stillTime + seconds;
    const stillPose = this.stillTime >= SIT_DOWN_TIME ? 'sit' : 'idle';
    this.player.play(isWalking ? 'walk' : stillPose, true);
  }

  private updateTopDownView(time: number, seconds: number): void {
    this.stopDashAtScenery();
    const x = this.horizontalInput();
    const y = Number(this.isHeld('down')) - Number(this.isHeld('up'));
    const velocity = new Phaser.Math.Vector2(x, y).normalize().scale(this.moveSpeed);
    const onGround = this.height <= this.elevationOf(this.ledgeBelowPlayer());
    this.updateDash(time, onGround, ['left', 'right', 'up', 'down']);
    if (this.dash) {
      velocity.copy(DIRECTIONS[this.dash]).scale(DASH_SPEED);
    }
    const { position } = this.player.body;
    this.dashFrom = this.dash && { x: position.x, y: position.y, direction: this.dash };
    this.player.setVelocity(velocity.x, velocity.y);

    this.keepOffMounds();
    this.updateCrossing();
    const inAir = this.updateTopDownJump(time, seconds);
    if (inAir || this.dash) {
      this.stillTime = 0;
      this.player.play('jump', true);
    } else {
      this.playOnGround(x !== 0 || y !== 0, seconds);
    }
    this.sortPlayerByFeet();
    this.fadePlatforms(seconds);

    const { center } = this.player.body;
    const pit = this.pits.find((candidate) => this.isInsidePit(candidate, center.x, center.y));
    if (pit && this.height === 0 && !this.dash) {
      this.fallIntoPit(pit);
    }
  }

  /** Whether the player is high enough to pass over a solid area, or is already on the way across. */
  private canCross(base: Phaser.GameObjects.Zone): boolean {
    const piece = this.scenery.find(({ zones }) => zones.includes(base));
    if (!piece) {
      return false;
    }
    const isBelowArch = base === piece.archTop && this.height <= ARCH_HEADROOM;
    return isBelowArch || piece === this.crossing || this.isAboveScenery(piece);
  }

  /** Whether the player is high enough to pass over a piece of scenery that can be jumped over. */
  private isAboveScenery({ frame }: SceneryPiece): boolean {
    const { height } = SCENERY_FRAMES[frame];
    if (frame === 'arch') {
      return this.height >= ARCH_CLEARANCE;
    }
    if (frame === 'tree') {
      return this.height >= TREE_CLEARANCE;
    }
    return height <= LOW_SCENERY_HEIGHT && this.height >= height;
  }

  /** Whether the feet are in the opening of an arch, and not on the way over the arch. */
  private isInArch(): boolean {
    const { position, width, height } = this.player.body;
    return this.scenery.some(
      (piece) =>
        piece.archTop &&
        piece !== this.crossing &&
        position.x + width > piece.archTop.x &&
        position.x < piece.archTop.x + piece.archTop.width &&
        position.y + height > piece.archTop.y &&
        position.y < piece.archTop.y + piece.archTop.height,
    );
  }

  /** Follows a jump over low scenery, and moves a player who comes down too early off the piece. */
  private updateCrossing(): void {
    const { position, width, height, center } = this.player.body;
    const findBase = (piece?: SceneryPiece) =>
      piece?.zones.find(
        (base) =>
          position.x + width > base.x &&
          position.x < base.x + base.width &&
          position.y + height > base.y &&
          position.y < base.y + base.height,
      );
    if (!findBase(this.crossing)) {
      this.crossing = this.scenery.find(
        (piece) => this.isAboveScenery(piece) && findBase(piece),
      );
    }
    const base = findBase(this.crossing);
    if (this.crossing && base && !this.isAboveScenery(this.crossing)) {
      const isBehind = center.y < base.y + base.height / 2;
      this.player.setVelocityY(isBehind ? -SLIDE_OFF_SPEED : SLIDE_OFF_SPEED);
    }
  }

  /** Moves the player up and down above the top-down floor. Returns whether the player is in the air. */
  private updateTopDownJump(time: number, seconds: number): boolean {
    // The other jump keys walk up the map in this view.
    const jumpKeys = [this.cursors.space, this.gamepad.keys.jump];
    const ledge = this.ledgeBelowPlayer();
    const support = this.elevationOf(ledge);
    if (this.height <= support && this.climbSpeed <= 0) {
      this.lastOnGround = time;
      this.standingOn = ledge;
      this.revealedHeight = 0;
      this.airJumps = AIR_JUMPS;
    }
    // Check every key, because JustDown also clears the key press.
    const isJumpPressed =
      jumpKeys.filter((key) => Phaser.Input.Keyboard.JustDown(key)).length > 0;
    if (isJumpPressed) {
      this.lastJumpPress = time;
    }
    if (time - this.lastJumpPress <= JUMP_BUFFER && time - this.lastOnGround <= COYOTE_TIME) {
      this.climbSpeed = JUMP_SPEED;
      this.stopDash();
      this.lastJumpPress = -Infinity;
      this.lastOnGround = -Infinity;
    } else if (isJumpPressed && this.airJumps > 0) {
      this.climbSpeed = JUMP_SPEED;
      this.stopDash();
      this.lastJumpPress = -Infinity;
      this.airJumps--;
    } else if (!jumpKeys.some((key) => key.isDown) && this.climbSpeed > SHORT_JUMP_SPEED) {
      this.climbSpeed = SHORT_JUMP_SPEED;
    }

    // A dash in the air keeps the height.
    this.climbSpeed =
      this.dash ? 0 : Math.max(this.climbSpeed - GRAVITY * seconds, -MAX_FALL_SPEED);
    this.height += this.climbSpeed * seconds;
    if (this.height > ARCH_HEADROOM && this.isInArch()) {
      // The head hits the top of the arch.
      this.height = ARCH_HEADROOM;
      this.climbSpeed = Math.min(this.climbSpeed, 0);
    }
    const inAir = this.height > support;
    if (!inAir) {
      this.height = support;
      this.climbSpeed = 0;
    }

    // Follow the size smoothly, because the ground below changes suddenly at the edge of a mound.
    if (inAir && this.airJumps > 0 && this.climbSpeed < REVEAL_SPEED) {
      const reach = this.airJumps * JUMP_HEIGHT;
      const peak = this.height + Math.max(this.climbSpeed, 0) ** 2 / (2 * GRAVITY);
      this.revealedHeight = Math.max(this.revealedHeight, peak + reach - REVEAL_MARGIN);
    }

    const rise = Math.min(this.height - support, FULL_JUMP_HEIGHT);
    const size = 1 + (JUMP_GROWTH * rise) / JUMP_HEIGHT;
    this.jumpScale = Phaser.Math.Linear(this.jumpScale, size, Math.min(1, 15 * seconds));
    return inAir;
  }

  /** The highest mound or platform that the player stands on or is above, if any. */
  private ledgeBelowPlayer(): Mound | Platform | undefined {
    const ledges = [...this.mounds, ...this.floaters].filter(
      (ledge) => this.height >= this.elevationOf(ledge) && this.isPlayerWithin(ledge),
    );
    return ledges.sort((a, b) => a.top - b.top)[0];
  }

  /** Height of the top of a mound or a platform above the floor, or 0 for the floor itself. */
  private elevationOf(ledge?: Mound | Platform): number {
    return ledge ? (GROUND_ROW - ledge.top) * TILE : 0;
  }

  /** Whether the feet are inside the edge of a mound or a platform, at any height. */
  private isPlayerWithin(ledge: Mound | Platform): boolean {
    const { position } = this.player.body;
    const x = position.x + PLAYER_FEET.width / 2;
    const y = position.y + PLAYER_FEET.height / 2;
    return this.ledgeDistance(ledge, x, y) < 1;
  }

  /** How far up the screen the player appears because of the height above the top-down floor. */
  private get lift(): number {
    return this.height * HEIGHT_FROM_ABOVE;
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
    if (this.view === 'changing' || this.view === 'falling') {
      return;
    }
    const target = this.view === 'side' ? 'topDown' : 'side';
    this.view = 'changing';
    this.stillTime = 0;
    this.debugMenu?.close();
    this.touch.setView(target);
    this.stopDash();
    this.player.setVelocity(0, 0);
    this.player.body.enable = false;
    this.player.play('idle', true);

    const startY = this.player.y;
    const from = { x: this.player.x, y: startY, scale: 1 };
    let to: { x: number; y: number };
    let height = 0;
    let jumpTarget: Mound | undefined;
    if (target === 'topDown') {
      const ledge = this.sideLedgeBelow(from.x);
      this.standingOn = ledge;
      this.revealedHeight = 0;
      if (ledge) {
        // Someone who stands on raised ground or on a platform stays on top.
        const reach = ledge.shape.width / 2 - PLAYER_FEET.width;
        to = {
          x: Phaser.Math.Clamp(from.x, ledge.image.x - reach, ledge.image.x + reach),
          y: 0,
        };
        to.y = this.ledgeMiddleY(ledge, to.x) + PLAYER_FEET.height / 2 - FEET_OFFSET;
        height = this.elevationOf(ledge);
      } else {
        // Someone who is above a pit steps down next to the pit.
        const overPit = this.pits.some(
          ({ x, width, band }) =>
            band === 'inside' &&
            from.x > x * TILE - TILE / 2 &&
            from.x < (x + width) * TILE + TILE / 2,
        );
        to = this.findTopDownPosition(overPit ? this.nearestGroundPosition(from.x).x : from.x);
      }
      this.sortPlayerByFeet(to.y, ledge);
      this.changeHeights = { from: height, to: height, progress: 0 };
      this.mapFeetY = to.y + FEET_OFFSET;
      this.topDownScroll = Phaser.Math.Clamp(
        Math.round(to.y - LEVEL_PIXEL_HEIGHT / 2),
        0,
        MAP_SIZE - LEVEL_PIXEL_HEIGHT,
      );
    } else {
      this.topDownScroll = Math.round(this.cameras.main.scrollY);
      const ledge = this.ledgeBelowPlayer();
      // Raised ground and platforms can reach over a border, but belong to one lane.
      this.mapFeetY = ledge ? ledge.mapY : from.y + FEET_OFFSET;
      this.selectLane(laneAt(this.mapFeetY));
      to = this.nearestGroundPosition(from.x);
      if (ledge && this.floaters.includes(ledge as Platform) && ledge.band === 'inside') {
        // Someone who stands on a platform stays on top.
        const reach = ledge.shape.width / 2;
        to = {
          x: Phaser.Math.Clamp(from.x, ledge.image.x - reach, ledge.image.x + reach),
          y: this.bandTop + ledge.top * TILE - FEET_OFFSET,
        };
      } else if (ledge && this.floaters.includes(ledge as Platform)) {
        // The platform leaves the side view, so the player drops to the ground.
        this.player.play('jump', true);
      }
      // Someone in front of or behind raised ground jumps up to the top.
      const mound = this.mounds.find(
        ({ x, width, band }) =>
          band === 'inside' && to.x > x * TILE && to.x < (x + width) * TILE,
      );
      jumpTarget = ledge ? undefined : mound;
      this.changeHeights = {
        from: this.height,
        to: this.bandTop + GROUND_ROW * TILE - FEET_OFFSET - to.y,
        progress: 0,
      };
      const feetY = from.y + FEET_OFFSET;
      this.behindScenery = this.sceneryAt(to.x).some(({ floorY }) => floorY > feetY);
      this.sortPlayerByFeet();
      // Continue from where the player appears on the screen.
      from.scale = this.jumpScale;
      from.y = from.y + FEET_OFFSET - this.lift - FEET_OFFSET * from.scale;
      this.stopJump();
      this.player.setPosition(from.x, from.y).setScale(from.scale);
    }
    this.moveCamera(target === 'topDown' ? 0 : 1);
    // The jump starts from the flat ground, so the way there leaves out the raised ground.
    const jumpRise = this.elevationOf(jumpTarget);
    const end = { x: to.x, y: to.y - height * HEIGHT_FROM_ABOVE + jumpRise };

    this.tweens.addCounter({
      from: 0,
      to: 1,
      duration: VIEW_CHANGE_TIME,
      ease: 'Sine.easeInOut',
      onUpdate: (tween) => {
        const progress = tween.getValue() ?? 0;
        this.changeHeights.progress = progress;
        this.applyTilt(target === 'topDown' ? progress : 1 - progress);
        this.player.setPosition(
          Phaser.Math.Linear(from.x, end.x, progress),
          Phaser.Math.Linear(from.y, end.y, progress),
        );
        const jump = (tween.progress - 1 + VIEW_JUMP_SHARE) / VIEW_JUMP_SHARE;
        if (jumpTarget && jump > 0) {
          this.player.play('jump', true);
          this.player.y -= jumpRise * jump + (JUMP_HEIGHT / 2) * 4 * jump * (1 - jump);
          if (jump > 0.5 && !this.behindScenery) {
            // On the way down, the player is over the raised ground instead of behind it.
            this.sortPlayerByFeet(startY, jumpTarget);
          }
        }
        this.player.setScale(Phaser.Math.Linear(from.scale, 1, progress));
      },
      onComplete: () => {
        this.applyTilt(target === 'topDown' ? 1 : 0);
        this.player.setScale(1);
        this.startView(target);
        this.player.body.reset(to.x, to.y);
        this.height = height;
        this.player.body.enable = true;
      },
    });
  }

  private stopJump(): void {
    this.height = 0;
    this.climbSpeed = 0;
    this.jumpScale = 1;
    this.crossing = undefined;
  }

  /**
   * Moves the player's place on the map to the raised ground, platform or pit that the player
   * touches in the side view. Seen from above, the player is then really on top of it or inside it.
   */
  private slideOverMap(seconds: number): void {
    const { x, y } = this.player;
    const isInPit = y + FEET_OFFSET > this.bandTop + GROUND_ROW * TILE + 2;
    const ledge = this.sideLedgeBelow(x);
    const target =
      ledge ??
      this.pits.find(
        (pit) =>
          isInPit && pit.band === 'inside' && x > pit.x * TILE && x < (pit.x + pit.width) * TILE,
      );
    if (target) {
      const step = MAP_SLIDE_SPEED * seconds;
      const mapY = ledge
        ? Phaser.Math.Clamp(
            this.ledgeMiddleY(ledge, x),
            this.laneTop + 1,
            this.laneTop + LANE_HEIGHT - 1,
          )
        : target.mapY;
      this.mapFeetY += Phaser.Math.Clamp(mapY - this.mapFeetY, -step, step);
    }
  }

  /** The highest mound or platform that the player is on or above in the side view, if any. */
  private sideLedgeBelow(x: number): Mound | Platform | undefined {
    const feetY = this.player.y + FEET_OFFSET;
    const ledges = [...this.mounds, ...this.floaters].filter(
      (ledge) =>
        ledge.band === 'inside' &&
        Math.abs(x - ledge.image.x) < (ledge.shape.width + PLAYER_BODY.width) / 2 &&
        feetY < this.bandTop + ledge.top * TILE + 2,
    );
    return ledges.sort((a, b) => a.top - b.top)[0];
  }

  /** Switches the controls and physics to a view once the camera has arrived there. */
  private startView(view: 'side' | 'topDown'): void {
    const isSide = view === 'side';
    this.view = view;
    this.lastOnGround = -Infinity;
    this.lastJumpPress = -Infinity;
    // Forget a jump key that was pressed while the camera was moving.
    [...this.jumpKeys, this.gamepad.keys.dash].forEach((key) => key.reset());
    this.lastTap = { time: -Infinity };
    this.dashFrom = undefined;

    this.groundCollider.active = isSide;
    this.sceneryCollider.active = !isSide;
    this.player.body.setAllowGravity(isSide);
    const shape = isSide ? PLAYER_BODY : PLAYER_FEET;
    this.player.body.setSize(shape.width, shape.height, false);
    this.player.body.setOffset(shape.x, shape.y);
    if (isSide) {
      // The player can fall into pits and jump out of the window, so the bottom and the top are open.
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
  }

  /**
   * Chooses the lane of the map that the side view shows, and sorts everything into it. Scenery always
   * keeps its place from left to right and stands on the flat ground: in front of raised ground that
   * is farther north, behind raised ground that is farther south, and over pits.
   */
  private selectLane(lane: number): void {
    this.laneTop = lane * LANE_HEIGHT;
    this.bandTop = this.laneTop + (LANE_HEIGHT - LEVEL_PIXEL_HEIGHT) / 2;
    for (const feature of [...this.pits, ...this.mounds, ...this.floaters]) {
      feature.band = this.findBand(feature.mapY, this.laneTop + LANE_HEIGHT);
    }
    for (const creature of this.creatures) {
      creature.band = this.findBand(creature.floorY, this.laneTop + LANE_HEIGHT);
    }
    const pits = this.pits.filter(({ band }) => band === 'inside');
    for (const piece of this.scenery) {
      piece.band = this.findBand(piece.floorY, this.bandTop + NEAR_SCENERY_TOP);
      this.updateHangingDirt(piece, pits);
    }
    // A platform whose top scenery would cover leaves the side view through the top of the window.
    for (const platform of this.floaters) {
      if (platform.band === 'inside' && this.isCoveredInSideView(platform)) {
        platform.band = 'above';
      }
    }
    this.buildGround();
  }

  /** Where a place on the map is, compared to the part of the lane that ends at `bottom`. */
  private findBand(y: number, bottom: number): Band {
    if (y < this.laneTop) {
      return 'above';
    }
    return y < bottom ? 'inside' : 'below';
  }

  /** Gives a piece of scenery some dirt below, if the piece stands over a pit in the side view. */
  private updateHangingDirt(piece: SceneryPiece, pits: Pit[]): void {
    const { frame, x: left, floorY } = piece;
    const contacts = this.findContacts(frame).map((contact) => flipPart(piece, contact));
    const isOverPit =
      piece.band === 'inside' &&
      pits.some((pit) =>
        contacts.some(
          ({ x, width }) =>
            left + x < (pit.x + pit.width) * TILE && left + x + width > pit.x * TILE,
        ),
      );
    if (!isOverPit) {
      this.removeHangingDirt(piece);
      return;
    }
    if (piece.hangingDirt) {
      return;
    }
    const { side, top, bottom } = HANGING_ROOM;
    const key = `hanging-dirt-${frame}-${piece.x}-${floorY}`;
    const width = SCENERY_FRAMES[frame].width + 2 * side;
    const texture = this.textures.createCanvas(key, width, top + bottom)!;
    drawHangingDirt(texture.getContext(), contacts, piece.x * MAP_SIZE + floorY);
    texture.refresh();
    piece.hangingDirt = this.add.image(0, 0, key).setOrigin(0, top / (top + bottom));
  }

  private removeHangingDirt(piece: SceneryPiece): void {
    if (piece.hangingDirt) {
      const { texture } = piece.hangingDirt;
      piece.hangingDirt.destroy();
      piece.hangingDirt = undefined;
      this.textures.remove(texture);
    }
  }

  /**
   * Whether scenery that stands nearer than a platform would cover the top of the platform in the side
   * view, where the player stands. Lower scenery may stand in front of the platform.
   */
  private isCoveredInSideView({ x, width, top, mapY }: Platform): boolean {
    // The platforms in pits always stay, because the player needs them to get across.
    if (top === GROUND_ROW - 1) {
      return false;
    }
    return this.scenery.some(
      ({ image, x: left, floorY, band }) =>
        band === 'inside' &&
        floorY > mapY &&
        left < (x + width) * TILE &&
        left + image.width > x * TILE &&
        GROUND_ROW * TILE - image.height < top * TILE,
    );
  }

  /**
   * Moves the camera between the window of the lane (tilt 0) and the place of the camera in the
   * top-down view (tilt 1). Returns the top edge of what the camera shows.
   */
  private moveCamera(tilt: number): number {
    const top = Math.round(Phaser.Math.Linear(this.bandTop, this.topDownScroll, tilt));
    // The bounds are as high as the screen, so the camera cannot be anywhere else.
    this.cameras.main.setBounds(0, top, LEVEL_PIXEL_WIDTH, LEVEL_PIXEL_HEIGHT);
    return top;
  }

  /** Shows everything that is new on the map in the current view, without moving the camera. */
  private refreshView(): void {
    const camera = this.cameras.main;
    const { scrollX, scrollY } = camera;
    const { x, y, width, height } = camera.getBounds();
    this.applyTilt(this.tilt);
    camera.setBounds(x, y, width, height);
    // The bounds of the tilt can push the camera away.
    camera.setScroll(scrollX, scrollY);
  }

  /** Places everything except the player for a camera tilt from 0 (side) to 1 (top-down). */
  private applyTilt(tilt: number): void {
    const { height } = this.scale;
    const cameraTop = this.moveCamera(tilt);
    this.tilt = tilt;

    // The background leaves through the top of the screen, with the farthest layer first.
    for (const { image, scroll } of this.backgrounds) {
      image.y = Math.round(-height * tilt * (1.5 - scroll));
    }

    // The ground slides down.
    // The floor has to hold the whole lane, which can reach out of the window from above.
    const laneEnd = this.laneTop + LANE_HEIGHT - this.topDownScroll;
    const slide = Math.round((Math.max(LEVEL_PIXEL_HEIGHT, laneEnd) - GROUND_ROW * TILE) * tilt);
    for (const layer of [this.ground, this.details]) {
      layer.y = cameraTop + slide;
      layer.setVisible(tilt < 1);
    }
    // The far walls of the pits leave together with the ground, while the pits open up on the floor.
    // The camera starts and stops gently, so the time since the side view follows from the tilt.
    const sideTime = (Math.acos(1 - 2 * tilt) / Math.PI) * VIEW_CHANGE_TIME;
    const wallAlpha = Math.max(0, 1 - sideTime / PIT_WALL_FADE_TIME);
    for (const { wall, band } of this.pits) {
      wall
        .setY(cameraTop + GROUND_ROW * TILE + slide)
        .setAlpha(wallAlpha)
        .setVisible(band === 'inside' && tilt < 1);
    }
    // The color of the patterns in the ground fades in the same way.
    this.groundPattern
      ?.setY(cameraTop + GROUND_ROW * TILE + slide)
      .setAlpha(wallAlpha)
      .setVisible(tilt < 1);
    this.raisedGround.y = this.bandTop;
    this.platforms.y = this.bandTop;

    // The floor grows upwards from the top edge of the ground.
    this.floor.clear();
    const laneStart = Math.min(0, this.laneTop - this.topDownScroll);
    const farEdge = Math.round(Phaser.Math.Linear(GROUND_ROW * TILE, laneStart, tilt));
    if (tilt > 0) {
      // The floor goes on behind the ground, so that the walls of the pits fade into the floor.
      const nearEdge = Math.max(GROUND_ROW * TILE + slide, LEVEL_PIXEL_HEIGHT);
      // The black ground of the side view gets its brown color while the camera moves.
      const [red, green, blue] = mixColors([0, 0, 0], GROUND_COLOR, tilt);
      this.floor.fillStyle(Phaser.Display.Color.GetColor(red, green, blue));
      this.floor.fillRect(0, farEdge, MAP_SIZE, nearEdge - farEdge);
    }

    // Everything from the lanes farther north stays on the ground. On the way to the horizon, the
    // picture gets smaller, as flat as the floor, and fades out. What is above the window would only pass through the sky, so that stays hidden.
    const isFarther = ({ mapY }: Terrain | Platform) => mapY < this.laneTop;
    const farSize = Phaser.Math.Linear(HORIZON_SIZE, 1, tilt);
    const farAlpha = (nearEdge: number) =>
      nearEdge >= this.topDownScroll || tilt === 1 ? tilt : 0;
    for (const feature of [...this.pits, ...this.mounds, ...this.floaters]) {
      const { image, mapY, band } = feature;
      const halfDepth = (feature.width * TILE * OVAL_FLATNESS) / 2;
      if (isFarther(feature)) {
        image.setAlpha(farAlpha(mapY + halfDepth)).setScale(farSize, tilt);
      } else {
        image.setAlpha(1).setScale(1);
      }
      if (band === 'inside' || isFarther(feature)) {
        image.y = Math.round(Phaser.Math.Linear(this.bandTop + GROUND_ROW * TILE, mapY, tilt));
      } else {
        // The lanes farther south leave through the bottom, and hidden platforms through the top.
        const direction = band === 'above' ? -1 : 1;
        image.y = Math.round(mapY + direction * TERRAIN_SLIDE * (1 - tilt));
      }
      image.setVisible(tilt > 0);
    }
    this.pinPitsToHorizon(tilt, cameraTop + farEdge);
    for (const { image, band } of this.mounds) {
      // The pictures stay in the side view, so that they keep their place between the scenery.
      image.setVisible(tilt > 0 || band === 'inside');
    }
    for (const { image, band } of this.pits) {
      if (band === 'inside') {
        // The oval opens up from a flat line at the top edge of the ground.
        image.setScale(1, tilt);
      }
    }
    for (const platform of this.floaters) {
      // So far the picture is on the floor. Heights look shorter from above.
      const isFar = isFarther(platform);
      let shorten = HEIGHT_FROM_ABOVE;
      if (platform.band === 'inside') {
        shorten = 1 - (1 - HEIGHT_FROM_ABOVE) * tilt;
      } else if (isFar) {
        shorten *= tilt;
      }
      const floorY = platform.image.y;
      platform.image.y -= Math.round(this.elevationOf(platform) * shorten);
      // Platforms that are out of reach are hidden from above, so they fade while the camera moves.
      const isShown = this.isWithinReach(platform);
      if (!isShown) {
        platform.image.setAlpha(isFar ? 0 : 1 - tilt);
      }
      platform.shadow
        .setPosition(platform.image.x, floorY)
        .setScale(isFar ? farSize : 1, tilt)
        .setAlpha(isShown ? tilt * platform.image.alpha : 0)
        .setVisible(tilt > 0);
      // The pictures stay in the side view, so that they keep their place between the scenery.
      platform.image.setVisible(platform.band === 'inside' || tilt > 0);
      // Seen from above, anyone under the platform is behind the picture, so sort by the front edge.
      const reach = tilt === 1 ? platform.shape.length + PLAYER_FEET.height : 0;
      platform.image.setDepth(DEPTH.standing + (platform.mapY + reach) / 1000);
    }
    this.drawLedges(tilt);

    // The dirt lies flat on the floor. Farther north than the floor, there is only sky.
    const floorStart = tilt === 1 ? 0 : Math.max(0, Math.min(this.topDownScroll, this.laneTop));
    this.groundDirt
      ?.setY(Phaser.Math.Linear(this.bandTop + GROUND_ROW * TILE, 0, tilt))
      .setScale(1, tilt)
      .setCrop(0, floorStart, MAP_SIZE, MAP_SIZE - floorStart)
      .setAlpha(tilt)
      .setVisible(tilt > 0);

    // The grass spreads out with the floor, so only the part in the window may show on the way.
    const isInWindow = (y: number) =>
      y >= this.topDownScroll && y <= this.topDownScroll + LEVEL_PIXEL_HEIGHT;
    const showsOnFloor = (y: number) => tilt === 1 || (tilt > 0 && isInWindow(y));
    for (const [index, line] of this.laneBorders.entries()) {
      const borderY = (index + 1) * LANE_HEIGHT;
      line.setVisible(showsOnFloor(borderY)).setAlpha(tilt);
      line.y = Math.round(Phaser.Math.Linear(this.bandTop + GROUND_ROW * TILE, borderY, tilt));
    }
    for (const { image, footY } of this.tufts) {
      image.setVisible(showsOnFloor(footY));
      if (image.visible) {
        // Grass in front of near scenery stays in front while that scenery leaves.
        const isNear = tilt < 1 && footY > this.bandTop + NEAR_SCENERY_TOP;
        image.y = Math.round(Phaser.Math.Linear(this.bandTop + GROUND_ROW * TILE, footY, tilt));
        image.setAlpha(tilt);
        image.setDepth((isNear ? DEPTH.nearScenery : DEPTH.standing) + footY / 1000);
      }
    }

    const windowBottom = this.bandTop + LEVEL_PIXEL_HEIGHT;
    const shade = Math.round(tilt * SCENERY_SHADES);
    for (const piece of this.scenery) {
      const { frame, image, shadow, footing, x, floorY, band } = piece;
      image.setTexture(`scenery-${shade}`, frame);
      const sideY = this.bandTop + GROUND_ROW * TILE + (SIDE_VIEW_SINK[frame] ?? 0);
      let depth = DEPTH.standing;
      let scale = 1;
      let alpha = 1;
      if (band === 'inside') {
        image.x = x;
        image.y = Math.round(Phaser.Math.Linear(sideY, floorY, tilt));
      } else if (band === 'above') {
        // The same as the raised ground from there.
        image.x = x;
        image.y = Math.round(Phaser.Math.Linear(sideY, floorY, tilt));
        alpha = farAlpha(floorY);
      } else {
        // Near scenery leaves through the bottom.
        const progress = 1 - tilt;
        scale = 1 + NEAR_SCENERY_GROWTH * progress;
        // Grow evenly to the left and the right.
        const growth = image.width * (scale - 1);
        // The top leaves the window right at the end, so the growth stays in sight for long.
        const slide =
          Math.max(windowBottom - floorY, 0) + image.height * (1 + NEAR_SCENERY_GROWTH) + 2;
        image.setPosition(
          Math.round(x - growth / 2),
          Math.round(floorY + slide * progress),
        );
        if (tilt < 1) {
          depth = DEPTH.nearScenery;
        }
      }
      image.setScale(scale).setAlpha(alpha);
      image.setVisible(band === 'inside' || tilt > 0);
      image.setDepth(depth + floorY / 1000);
      shadow
        // A mirrored shadow would lie on the side of the light.
        .setPosition(
          image.x + (image.width / 2 + (piece.isFlipped ? 2 * SHADOW_SHIFT : 0)) * scale,
          image.y,
        )
        .setScale(scale, scale * tilt)
        .setAlpha(Math.min(alpha, tilt))
        .setVisible(tilt > 0);
      // The dirt rises from the ground line, right in front of the piece. Only the round stones of
      // the bonfire stay in front of the dirt.
      footing
        .setPosition(image.x + (image.width * scale) / 2, image.y)
        .setScale(scale, scale * tilt)
        .setAlpha(Math.min(alpha, tilt))
        .setDepth(image.depth + (frame === 'bonfire' ? -0.0003 : 0.0002))
        .setVisible(tilt > 0 && !SCENERY_WITHOUT_DIRT.includes(frame));
      // The ground of the side view covers the dirt beside the pit.
      piece.hangingDirt
        ?.setPosition(image.x - HANGING_ROOM.side, image.y)
        .setAlpha(1 - tilt)
        .setDepth(image.depth + 0.0003)
        .setVisible(tilt < 1);
      piece.fire?.follow(image, tilt);
    }
    this.creatures.forEach((creature) => this.showCreature(creature));
    this.showNote();
    this.hint.setAlpha(1 - tilt);
    this.outline.setAlpha(tilt);
  }

  /**
   * Keeps the pits of the lanes farther north below the horizon while the view changes. The top edge of
   * a pit that would rise into the sky stays on the horizon, and a platform in the pit comes along.
   */
  private pinPitsToHorizon(tilt: number, horizon: number): void {
    const share = Math.min(1, (1 - tilt) / HORIZON_PIN_SHARE);
    const pinning = share * share * (3 - 2 * share);
    for (const { image, shape, x, width, mapY } of this.pits) {
      image.setCrop();
      if (mapY >= this.laneTop || tilt === 0 || tilt === 1) {
        continue;
      }
      const above = horizon - (image.y + shape.top * tilt);
      if (above > 0) {
        const shift = Math.round(above * pinning);
        image.y += shift;
        for (const platform of this.floaters) {
          if (platform.mapY === mapY && platform.x >= x && platform.x < x + width) {
            platform.image.y += shift;
          }
        }
      }
      // Nothing of the pit shows in the sky: no cracks, and no edge that is still on the way.
      const hidden = Math.ceil((horizon - image.y) / tilt + shape.height / 2);
      if (hidden > 0) {
        image.setCrop(0, hidden, shape.width, Math.max(0, shape.height - hidden));
      }
    }
  }

  /** Draws the mounds and platforms in the current band again for a new camera tilt. */
  private drawLedges(tilt: number): void {
    const { scrollX, width } = this.cameras.main;
    const needsDrawing = ({ image, band, drawnTilt }: Mound | Platform) => {
      const halfWidth = image.width / 2;
      const onScreen = image.x + halfWidth > scrollX && image.x - halfWidth < scrollX + width;
      const newTilt = band === 'inside' ? tilt : 1;
      return drawnTilt !== newTilt && (onScreen || newTilt === 0 || newTilt === 1);
    };
    for (const mound of this.mounds.filter(needsDrawing)) {
      mound.drawnTilt = mound.band === 'inside' ? tilt : 1;
      drawMound(mound.texture.getContext(), mound.shape, mound.drawnTilt);
      mound.texture.refresh();
    }
    for (const platform of this.floaters.filter(needsDrawing)) {
      platform.drawnTilt = platform.band === 'inside' ? tilt : 1;
      drawPlatform(platform.texture.getContext(), platform.shape, platform.drawnTilt);
      platform.texture.refresh();
    }
  }

  /** Whether the player can reach a platform with one jump, or with the jumps that are left in the air. */
  private isWithinReach(platform: Platform): boolean {
    // A platform with the friend on top stays visible, so that the friend does not float in the air.
    if (platform === this.friendLedge || this.elevationOf(platform) <= this.revealedHeight) {
      return true;
    }
    const from = this.standingOn;
    if (this.elevationOf(platform) > this.elevationOf(from) + JUMP_HEIGHT) {
      return false;
    }
    if (!from || this.elevationOf(platform) <= JUMP_HEIGHT) {
      return true;
    }
    // A high platform also has to be close to the mound or platform that the player stands on.
    const gapX =
      Math.abs(platform.image.x - from.image.x) - (platform.shape.width + from.shape.width) / 2;
    const gapY = Math.abs(platform.mapY - from.mapY) - platform.shape.length - from.shape.length;
    return Math.hypot(Math.max(gapX, 0), Math.max(gapY, 0)) <= PLATFORM_REACH;
  }

  /**
   * Hides the high platforms that are out of reach in the top-down view, and makes a high platform
   * see-through while the platform covers the player.
   */
  private fadePlatforms(seconds: number): void {
    const { x, depth } = this.player;
    const feetY = this.player.y + FEET_OFFSET - this.lift;
    const step = (seconds * 1000) / PLATFORM_FADE_TIME;
    for (const platform of this.floaters) {
      const { image } = platform;
      const top = image.y - image.displayOriginY;
      const isCovering =
        image.depth > depth &&
        Math.abs(x - image.x) < (image.width + PLAYER_BODY.width) / 2 &&
        feetY > top &&
        feetY - PLAYER_BODY.height < top + image.height;
      // Low platforms, which a normal jump reaches from the ground, always stay solid.
      const isHigh = this.elevationOf(platform) > JUMP_HEIGHT;
      let alpha = isHigh && isCovering ? PLATFORM_SEE_THROUGH : 1;
      if (!this.isWithinReach(platform)) {
        alpha = 0;
      }
      image.setAlpha(image.alpha + Phaser.Math.Clamp(alpha - image.alpha, -step, step));
      // The shadow only gives a platform away once the platform itself appears.
      platform.shadow.setAlpha(Math.min(1, image.alpha / PLATFORM_SEE_THROUGH));
    }
  }

  /** Finds where the player should stand in the side view, avoiding pits. */
  private nearestGroundPosition(x: number): { x: number; y: number } {
    const margin = PLAYER_BODY.width;
    const spots = this.groundAreas.map((area) => ({
      x: Phaser.Math.Clamp(x, area.x * TILE + margin, (area.x + area.width) * TILE - margin),
      y: this.bandTop + area.top * TILE - FEET_OFFSET,
    }));
    return spots.reduce((best, spot) =>
      Math.abs(spot.x - x) < Math.abs(best.x - x) ? spot : best,
    );
  }

  private isInsidePit({ image, mapY, shape }: Pit, x: number, y: number): boolean {
    return shape.contains(x - image.x, y - mapY);
  }

  /**
   * How far a point is from the middle of a mound or a platform: below 1, feet at that point touch
   * the edge. Physics has no such shapes, so the scene checks the mounds and platforms itself.
   */
  private ledgeDistance({ image, mapY, shape }: Mound | Platform, x: number, y: number): number {
    const dx = (x - image.x) / ((shape.width + PLAYER_FEET.width) / 2);
    const dy = (y - mapY) / (shape.length + PLAYER_FEET.height / 2);
    return 'outline' in shape ? shape.outline.distance(dx, dy) : Math.hypot(dx, dy);
  }

  /** The middle of the top at a place from left to right, on the top-down map. */
  private ledgeMiddleY({ image, mapY, shape }: Mound | Platform, x: number): number {
    return 'outline' in shape
      ? mapY + shape.outline.middleAt(x - image.x + shape.width / 2)
      : mapY;
  }

  /** Pushes the player out to the edge of a mound, so that the player slides around the mound. */
  private keepOffMounds(): void {
    const { body } = this.player;
    for (const mound of this.mounds) {
      if (this.height >= mound.shape.wall) {
        continue;
      }
      const x = body.position.x + body.halfWidth;
      const y = body.position.y + body.halfHeight;
      const distance = this.ledgeDistance(mound, x, y);
      if (distance > 0 && distance < 1) {
        body.position.x += (x - mound.image.x) * (1 / distance - 1);
        body.position.y += (y - mound.mapY) * (1 / distance - 1);
        body.updateCenter();
      }
    }
  }

  /** Lets the player drop into a pit, and then return to the left edge of the map. */
  private fallIntoPit({ image, mapY }: Pit): void {
    this.view = 'falling';
    this.stillTime = 0;
    this.stopJump();
    this.player.setVelocity(0, 0);
    this.player.body.enable = false;
    this.player.play('jump', true);

    const from = { x: this.player.x, y: this.player.y };
    // Drift a little towards the middle, so the player does not vanish on the edge of the pit.
    const drift = new Phaser.Math.Vector2(
      image.x - from.x,
      mapY - (from.y + FEET_OFFSET),
    ).limit(12);
    // The character fills only the lower part of the frame, so shrink towards the character.
    const characterOffset = FEET_OFFSET - PLAYER_BODY.height / 2;

    this.tweens.addCounter({
      from: 0,
      to: 1,
      duration: PIT_FALL_TIME,
      ease: 'Quad.easeIn',
      onUpdate: (tween) => {
        const progress = tween.getValue() ?? 0;
        this.player.setScale(1 - progress);
        this.player.setPosition(
          from.x + drift.x * progress,
          from.y + (drift.y + characterOffset) * progress,
        );
      },
      onComplete: () => {
        const start = this.findFreeFloor(PLAYER_START.x * TILE, mapY + FEET_OFFSET, 4);
        this.player.setScale(1);
        this.player.body.reset(start.x, start.y);
        this.player.body.enable = true;
        this.player.play('idle', true);
        this.sortPlayerByFeet();
        this.view = 'topDown';
      },
    });
  }

  /**
   * Finds where the player should stand on the top-down map: as far north or south as before the
   * side view, but behind the scenery that covers the player in the side view, or otherwise in front
   * of the scenery that the player covers.
   */
  private findTopDownPosition(x: number): { x: number; y: number } {
    const pieces = this.sceneryAt(x);
    const covering = this.behindScenery
      ? pieces.filter(({ image }) => image.depth > this.player.depth)
      : [];

    let feetY: number;
    let step: number;
    if (covering.length > 0) {
      feetY = Math.min(
        this.mapFeetY,
        ...covering.map(({ floorY, baseDepth }) => floorY - baseDepth - 2),
      );
      // Stay in the lane, so that the side view is still the same afterwards.
      feetY = Math.max(feetY, this.laneTop);
      step = -4;
    } else {
      feetY = Math.max(
        this.mapFeetY,
        ...pieces.map(({ floorY }) => floorY + PLAYER_FEET.height + 2),
      );
      step = 4;
    }

    return this.findFreeFloor(x, feetY, step);
  }

  /**
   * Moves up or down the map, first in steps of `step`, until the player has room to stand. The
   * player only leaves the lane if the lane has no room.
   */
  private findFreeFloor(x: number, feetY: number, step: number): { x: number; y: number } {
    const lane = laneAt(feetY);
    for (const isInRange of [(y: number) => laneAt(y) === lane, () => true]) {
      for (const direction of [step, -step]) {
        for (
          let y = feetY;
          y >= PLAYER_BODY.height && y <= MAP_SIZE && isInRange(y);
          y += direction
        ) {
          if (this.isFloorFree(x, y)) {
            return { x, y: y - FEET_OFFSET };
          }
        }
      }
    }
    return { x, y: feetY - FEET_OFFSET };
  }

  private isFloorFree(x: number, feetY: number): boolean {
    const left = x - PLAYER_FEET.width / 2;
    const right = x + PLAYER_FEET.width / 2;
    const top = feetY - PLAYER_FEET.height;
    const onScenery = this.bases.some(
      (base) =>
        right > base.x &&
        left < base.x + base.width &&
        feetY > base.y &&
        top < base.y + base.height &&
        // The opening of an arch is free to stand in.
        !this.scenery.some(({ archTop }) => archTop === base),
    );
    const onPit = this.pits.some(({ image, mapY, shape }) =>
      shape.touches(left - image.x, right - image.x, top - mapY, feetY - mapY),
    );
    const onMound = this.mounds.some(
      (mound) => this.ledgeDistance(mound, x, feetY - PLAYER_FEET.height / 2) < 1,
    );
    return !onScenery && !onPit && !onMound;
  }

  /** Finds the scenery that the player's body overlaps horizontally in the side view. */
  private sceneryAt(x: number): SceneryPiece[] {
    const halfWidth = PLAYER_BODY.width / 2;
    return this.scenery.filter(
      ({ image, x: left, band }) =>
        band === 'inside' && x + halfWidth > left && x - halfWidth < left + image.width,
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
            this.isPixelVisible(
              image.frame,
              image.flipX ? image.width - 1 - (x - image.x) : x - image.x,
              y - imageTop,
            )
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
  private sortPlayerByFeet(y = this.player.y, ledge = this.ledgeBelowPlayer()): void {
    // On top of a mound or a platform, the player is in front of all of it.
    const ledgeY = ledge ? (ledge.image.depth - DEPTH.standing) * 1000 : 0;
    // The same goes for low scenery during a jump over the piece.
    const feetY = Math.max(y + FEET_OFFSET, ledgeY, this.crossing?.floorY ?? 0);
    // While the camera moves, near scenery is drawn in front of the ground. A player who stands
    // that near moves along, to stay in front of the scenery that is farther away.
    const isNear = this.view === 'changing' && feetY > this.bandTop + NEAR_SCENERY_TOP;
    this.player.setDepth((isNear ? DEPTH.nearScenery : DEPTH.standing) + (feetY + 0.5) / 1000);
  }

  private createBackgrounds(): void {
    const { width, height } = this.scale;
    BACKGROUNDS.forEach(({ key }, index) => this.createBackgroundTexture(key, index === 0));
    this.backgrounds = BACKGROUNDS.map(({ key, scroll }) => ({
      image: this.add
        .tileSprite(0, 0, width, height, `${key}-colored`)
        .setOrigin(0)
        .setScrollFactor(0)
        .setDepth(DEPTH.background),
      scroll,
    }));
  }

  private createSnow(): void {
    const { width, height } = this.scale;
    this.snow =
      WORLD.snow &&
      new Snow(
        this,
        WORLD.snow,
        { width, height, ground: GROUND_ROW * TILE },
        { far: DEPTH.farSnow, near: DEPTH.snow, landed: DEPTH.landedSnow },
      );
  }

  private createFireflies(): void {
    const { width, height } = this.scale;
    this.fireflies =
      WORLD.fireflies &&
      new Fireflies(
        this,
        WORLD.fireflies,
        { width, height },
        { behind: DEPTH.behindScenery, near: DEPTH.snow },
      );
  }

  /**
   * Copies a background layer in the colors of this world. A sky with a sun is copied twice, the
   * second time without the sun.
   */
  private createBackgroundTexture(source: string, isSky: boolean): void {
    const key = `${source}-colored`;
    if (this.textures.exists(key)) {
      return;
    }
    const picture = this.textures.get(source).getSourceImage() as HTMLImageElement;
    const { width, height } = picture;
    const sun = isSky ? WORLD.sun : undefined;
    const texture = this.textures.createCanvas(key, sun ? 2 * width : width, height)!;
    const context = texture.getContext();
    context.drawImage(picture, 0, 0);
    if (sun) {
      context.drawImage(picture, width, 0);
      context.fillStyle = sun.sky;
      context.fillRect(width + sun.x, sun.y, sun.width, sun.height);
    }
    const pixels = context.getImageData(0, 0, texture.width, height);
    for (let index = 0; index < pixels.data.length; index += 4) {
      const match = BACKGROUND_COLORS.find(({ art }) =>
        art.every((value, channel) => value === pixels.data[index + channel]),
      );
      if (match) {
        pixels.data.set(match.color, index);
      }
    }
    context.putImageData(pixels, 0, 0);
    texture.refresh();
  }

  /** Scatters pits, mounds and platforms over the map, with the same bumps as the side-view ground. */
  private createTerrain(): void {
    // Read how far the bumps stick out from the edge tile, for each of its 16 rows.
    const tileset = this.textures.getFrame('tileset');
    const tileX = (LEFT_EDGE_TILE % TILESET_COLUMNS) * TILE;
    const tileY = Math.floor(LEFT_EDGE_TILE / TILESET_COLUMNS) * TILE;
    this.bumps = Array.from({ length: TILE }, (_, row) => {
      let size = 0;
      for (let column = 0; column < TILE; column++) {
        size += Number(this.isPixelVisible(tileset, tileX + column, tileY + row));
      }
      return size;
    });

    this.createPitWallTexture();
    if (this.debugMap) {
      return;
    }
    const terrain = scatterTerrain(MAP_SIZE, LANE_HEIGHT, TILE);
    this.pits = terrain.pits.map((placement) => this.createPit(placement));
    this.mounds = terrain.mounds.map((placement, index) =>
      this.createMound(placement, `mound-${index}`),
    );
    this.floaters = scatterPlatforms(
      MAP_SIZE,
      LANE_HEIGHT,
      TILE,
      this.pits,
      this.mounds,
    ).map((placement, index, all) => {
      // Of every type, one platform gets grass, the next one gets boards, and so on.
      const earlier = all.slice(0, index).filter(({ type }) => type === placement.type);
      return this.createFloater(placement, `platform-${index}`, earlier.length % 2 === 0);
    });
  }

  private createPit(placement: TerrainPlacement): Pit {
    const { x, width, mapY } = placement;
    const middle = (x + width / 2) * TILE;
    // The shape has its own random numbers, so the rest of the map does not depend on the shape.
    const key = `pit-${x}-${mapY}`;
    const holeWidth = width * TILE;
    const shape = new PitShape(holeWidth, holeWidth * OVAL_FLATNESS, `${this.seed}/${key}`);
    if (this.textures.exists(key)) {
      this.textures.remove(key);
    }
    const texture = this.textures.createCanvas(key, shape.width, shape.height)!;
    shape.draw(texture.getContext());
    texture.refresh();
    const image = this.add.image(middle, mapY, key).setDepth(DEPTH.pits);
    const wall = this.add
      .image(middle, 0, 'pit-wall')
      .setOrigin(0.5, 0)
      // A little wider than the pit, to fill the gaps in the rough edges of the ground.
      .setDisplaySize((width + 1) * TILE, LEVEL_PIXEL_HEIGHT - GROUND_ROW * TILE)
      .setDepth(DEPTH.pits);
    return { ...placement, shape, texture, image, wall, band: 'inside' };
  }

  /** Scatters grass over the top-down floor. Most of the grass is dark, and a little is bright. */
  private createGrass(): void {
    const colors = { 'bright-grass': BRIGHT_GRASS_COLOR, 'dark-grass': DIRT_COLOR };
    for (const [key, color] of Object.entries(colors)) {
      if (this.textures.exists(key)) {
        continue;
      }
      const tileset = this.textures.get('tileset').getSourceImage() as HTMLImageElement;
      const room = GRASS_SPECK_ROOM;
      const frameWidth = TILE + 2 * room;
      const frameHeight = TILE + room;
      const texture = this.textures.createCanvas(key, GRASS_TILES.length * frameWidth, frameHeight)!;
      const context = texture.getContext();
      GRASS_TILES.forEach((tile, index) => {
        const tileX = (tile % TILESET_COLUMNS) * TILE;
        const tileY = Math.floor(tile / TILESET_COLUMNS) * TILE;
        const left = index * frameWidth;
        context.drawImage(tileset, tileX, tileY, TILE, TILE, left + room, 0, TILE, TILE);
        texture.add(index, 0, left, 0, frameWidth, frameHeight);
      });
      context.globalCompositeOperation = 'source-in';
      context.fillStyle = toCss(color);
      context.fillRect(0, 0, texture.width, texture.height);
      // Specks of shadow behind the grass, close to the foot.
      context.globalCompositeOperation = 'destination-over';
      context.fillStyle = `rgba(0, 0, 0, ${SHADOW_ALPHA})`;
      for (let x = 0; x < texture.width; x++) {
        for (let y = TILE - 3; y < frameHeight; y++) {
          const across = Math.abs((x % frameWidth) + 0.5 - frameWidth / 2) / (frameWidth / 2);
          const down = Math.abs(y + 0.5 - TILE) / room;
          if (crumble(x, y) > 0.35 + 0.65 * Math.hypot(across, down)) {
            context.fillRect(x, y, 1, 1);
          }
        }
      }
      texture.refresh();
    }

    if (this.debugMap) {
      return;
    }
    this.tufts = scatterGrass(MAP_SIZE, TILE, [...this.pits, ...this.mounds]).map(
      ({ x, footY, isBright }) => {
        const frame = randomInteger(0, GRASS_TILES.length - 1);
        const image = this.add.image(x - GRASS_SPECK_ROOM, footY, isBright ? 'bright-grass' : 'dark-grass', frame);
        return { image: image.setOrigin(0, TILE / (TILE + GRASS_SPECK_ROOM)), footY };
      },
    );
  }

  /** Draws patches and paths of dirt that lead around everything else, and thins out the grass there. */
  private createGroundDirt(): void {
    if (this.debugMap) {
      return;
    }
    const coverImage = ({ image }: { image: Phaser.GameObjects.Image }): PathArea => {
      const { left, right, top, bottom } = image.getBounds();
      return { left, right, top, bottom };
    };
    // Some platforms, such as the stone vaults, reach down to the ground.
    const standing = this.floaters.filter((platform) => platform.shape.drop >= this.elevationOf(platform));
    const dirt = new GroundDirt(MAP_SIZE, {
      blocked: [
        ...[...this.pits, ...this.mounds, ...standing].map(({ x, width, mapY }) => ({
          left: x * TILE,
          right: (x + width) * TILE,
          top: mapY - (width * TILE * OVAL_FLATNESS) / 2,
          bottom: mapY + (width * TILE * OVAL_FLATNESS) / 2,
        })),
        ...this.scenery.map((piece) => ({
          left: piece.x + Math.min(...findBases(piece).map((base) => base.x)),
          right: piece.x + Math.max(...findBases(piece).map((base) => base.x + base.width)),
          top: piece.floorY - piece.baseDepth,
          bottom: piece.floorY,
        })),
      ],
      covered: [...this.mounds, ...this.scenery].map(coverImage),
    });
    const key = 'ground-dirt';
    if (this.textures.exists(key)) {
      this.textures.remove(key);
    }
    const texture = this.textures.createCanvas(key, MAP_SIZE, MAP_SIZE)!;
    dirt.draw(texture.getContext());
    texture.refresh();
    this.groundDirt = this.add.image(0, 0, key).setOrigin(0).setDepth(DEPTH.groundDirt);

    this.tufts = this.tufts.filter(({ image, footY }) => {
      const isBare = dirt.isBare(image.x + image.width / 2, footY - 2);
      if (isBare) {
        image.destroy();
      }
      return !isBare;
    });
    this.createPathScenery(dirt);
  }

  /** Adds a few arches over the paths, and a few fences beside the paths. */
  private createPathScenery(dirt: GroundDirt): void {
    const terrain = [...this.pits, ...this.mounds, ...this.floaters];
    const startX = PLAYER_START.x * TILE;
    const surroundings = {
      isBare: (x: number, y: number) => dirt.isBare(x, y),
      occupied: [
        ...terrain.map((feature) => coverArea(feature, TILE)),
        ...this.scenery.map(coverPicture),
        // The place where the player starts.
        { left: startX, right: startX + TILE, top: this.mapFeetY - TILE, bottom: this.mapFeetY },
      ],
      mapSize: MAP_SIZE,
    };
    const arches = placePathArches(dirt.paths, { ...surroundings, seed: `${this.seed}/path-arches` });
    const fences = placePathFences(dirt.paths, {
      ...surroundings,
      occupied: [...surroundings.occupied, ...arches.map(coverPicture)],
      seed: `${this.seed}/path-fences`,
    });
    const pieces = [...arches, ...fences].map((placement) => this.createSceneryPiece(placement));
    this.scenery.push(...pieces);
    this.bases.push(...pieces.flatMap(({ zones }) => zones));
  }

  /** Creates the things that only debug mode shows: bright lines between the lanes, and some facts. */
  private createDebugLayer(): void {
    this.laneBorders = Array.from({ length: LANE_COUNT - 1 }, (_, index) =>
      this.add.rectangle(0, (index + 1) * LANE_HEIGHT, MAP_SIZE, 2, DEBUG_COLOR).setOrigin(0, 0.5),
    );
    this.debugText = this.add
      .text(8, LEVEL_PIXEL_HEIGHT - 8, '', { fontFamily: 'monospace', fontSize: '10px', color: '#00ffff' })
      .setStroke('#000000', 3)
      .setOrigin(0, 1)
      .setScrollFactor(0);
    this.debugLayer = this.add
      .layer([...this.laneBorders, this.debugText])
      .setDepth(DEPTH.debug)
      .setVisible(false);
  }

  /** Draws the far wall of a pit for the side view, in the same colors as the pits in the top-down view. */
  private createPitWallTexture(): void {
    const key = 'pit-wall';
    const height = LEVEL_PIXEL_HEIGHT - GROUND_ROW * TILE;
    if (!this.textures.exists(key)) {
      const texture = this.textures.createCanvas(key, 1, height)!;
      const context = texture.getContext();
      for (let y = 0; y < height; y++) {
        const depth = Math.min(1, y / (height * PIT_WALL_SHARE));
        context.fillStyle = toCss(mixColors(FRINGE_COLOR, PIT_COLOR, depth));
        context.fillRect(0, y, 1, 1);
      }
      texture.refresh();
    }
  }

  private createMound(placement: TerrainPlacement, key: string): Mound {
    const { x, width, top, mapY } = placement;
    // Every mound gets at least one gap, away from the ends where the edge is hard to see.
    const firstGap = randomInteger(1, width - 2);
    const frontGaps: boolean[] = Array.from({ length: width }, (_, column) => column === firstGap);
    // Two gaps are never side by side, so the grass is only missing one clump at a time.
    for (let column = 0; column < width; column++) {
      if (!frontGaps[column - 1] && !frontGaps[column + 1] && random() < MOUND_GRASS_GAPS) {
        frontGaps[column] = true;
      }
    }
    // Every speck has its own stretch of the wall, so the specks are spread out but not in a row.
    const speckCount = Math.round((width * TILE) / WALL_SPECK_SPACING);
    const wallSpecks = Array.from({ length: speckCount }, (_, index) => ({
      x: Math.floor(((index + randomFloat(0.1, 0.9)) / speckCount) * width * TILE),
      position: randomFloat(0.12, 0.6),
      height: randomInteger(2, 3),
    }));
    // Most of the clumps are close to the wall, and the ones farther away are smaller.
    const footDirt = Array.from({ length: width * FOOT_DIRT_PER_TILE }, () => {
      const distance = random() ** 1.5;
      return {
        x: randomInteger(0, width * TILE - 1),
        offset: Math.round(distance * 12),
        radius: randomFloat(1, 4 - 2.5 * distance),
      };
    });
    const footGrass = Array.from({ length: Math.round(width * FOOT_GRASS_PER_TILE) }, () => ({
      x: randomInteger(0, (width - 1) * TILE),
      offset: randomInteger(3, 11),
    }));
    const wall = (GROUND_ROW - top) * TILE;
    // One side gets clearly more dirt than the other, and every heap leans its own way.
    const sideSizes = [randomFloat(1.05, 1.35), randomFloat(0.55, 0.8)];
    if (random() < 0.5) {
      sideSizes.reverse();
    }
    // Even next to a low wall, a heap is high enough to be visible.
    const wallHeight = Math.max(wall * HEIGHT_FROM_ABOVE, 14);
    const heaps = sideSizes.flatMap((size, side) =>
      MOUND_HEAPS.map((heap) => {
        const distance = Math.round(heap.x * size) + randomInteger(-4, 4);
        const height = heap.height * size * randomFloat(0.7, 1.2);
        return {
          x: side === 0 ? distance : width * TILE - 1 - distance,
          offset: heap.offset + randomInteger(-2, 4),
          radius: Math.round(heap.radius * size * randomFloat(0.8, 1.2)),
          height: wallHeight * Math.min(height, 0.9),
          peak: randomSign() * randomFloat(0.25, 0.6),
        };
      }),
    );
    const sizes = { width: width * TILE, length: (width * TILE * OVAL_FLATNESS) / 2, wall };
    const size = measureMound(sizes);
    const shape: MoundShape = {
      ...sizes,
      // The outline has its own random numbers, so the rest of the map does not depend on it.
      outline: new MoundOutline(sizes.width, sizes.length, `${this.seed}/mound-${x}-${mapY}`),
      outlineBreaks: createOutlineBreaks(`${this.seed}/mound-breaks-${x}-${mapY}`),
      heaps,
      frontGaps,
      footDirt,
      footGrass,
      wallSpecks,
      dirtTexture: createDirtTexture(size.width, size.height),
      footShade: createFootShade(sizes.width),
      bumps: this.bumps,
      hasGrass: this.grassFrom(x),
    };

    if (this.textures.exists(key)) {
      this.textures.remove(key);
    }
    const texture = this.textures.createCanvas(key, size.width, size.height)!;
    const image = this.add
      .image((x + width / 2) * TILE, mapY, key)
      .setOrigin(0.5, size.baseY / size.height)
      .setDepth(DEPTH.standing + mapY / 1000);
    return { ...placement, image, band: 'inside', shape, texture, drawnTilt: -1 };
  }

  private createFloater(
    placement: PlatformPlacement,
    key: string,
    isGrassy: boolean,
  ): Platform {
    const { type, x, width, mapY } = placement;
    const tiles: number[][] = PLATFORM_TILES[type];
    const shape: PlatformShape = {
      width: width * TILE,
      length: (width * TILE * OVAL_FLATNESS) / 2,
      drop: tiles.length * TILE,
      outlineBreaks: createOutlineBreaks(`${this.seed}/platform-breaks-${x}-${mapY}`),
      hasDirt: (dirtX, dirtY) =>
        this.isTilePixelVisible(
          tiles[Math.floor(dirtY / TILE)][Math.floor(dirtX / TILE)],
          dirtX % TILE,
          dirtY % TILE,
        ),
      hasGrass: this.grassFrom(x),
    };
    // Boards have a notch between them in the top edge of the artwork.
    const top = PLATFORM_TOPS[type];
    const seams = Array.from({ length: shape.width }, (_, column) => column).filter(
      (column) => !top && !shape.hasDirt(column, 0),
    );
    if (seams.length > 0) {
      shape.boards = createBoards(shape.width, 2 * shape.length, seams);
    } else if (top ? top === 'stone' : isGrassy) {
      // One patch for every two tiles, each somewhere in its own part of the platform.
      const share = 2 * TILE;
      shape.grass = Array.from({ length: shape.width / share }, (_, index) => ({
        x: index * share + randomInteger(3, share - GRASS_PATCH_WIDTH - 3),
        position: randomFloat(0, 0.6),
      }));
    } else {
      const rows = 2 * shape.length;
      const lines = Array.from({ length: rows / BOARD_WIDTH - 1 }, (_, i) => (i + 1) * BOARD_WIDTH);
      shape.boards = createHorizontalBoards(shape.width, rows, lines);
    }

    if (this.textures.exists(key)) {
      this.textures.remove(key);
    }
    const size = measurePlatform(shape);
    const texture = this.textures.createCanvas(key, size.width, size.height)!;
    const image = this.add
      .image((x + width / 2) * TILE, mapY, key)
      .setOrigin(0.5, size.topY / size.height);
    const shadow = this.createShadow(`shadow-${type}`, [
      { x: 0, y: 0, width: shape.width, height: 2 * shape.length },
    ]);
    return { ...placement, image, shadow, band: 'inside', shape, texture, drawnTilt: -1 };
  }

  /** Adds a shadow for ovals and branches that are measured from the position of the shadow. */
  private createShadow(
    key: string,
    ovals: ShadowOval[],
    branches: BranchPoint[][] = [],
  ): Phaser.GameObjects.Image {
    if (!this.textures.exists(key)) {
      const points = branches.flat();
      const reachX = Math.max(
        ...ovals.map(({ x, width }) => Math.abs(x) + width / 2),
        ...points.map(({ x, thickness }) => Math.abs(x) + thickness / 2),
      );
      const reachY = Math.max(
        ...ovals.map(({ y, height }) => Math.abs(y) + height / 2),
        ...points.map(({ y, thickness }) => Math.abs(y) + thickness / 2),
      );
      const middleX = Math.ceil(reachX) + SHADOW_MARGIN;
      const middleY = Math.ceil(reachY) + SHADOW_MARGIN;
      const texture = this.textures.createCanvas(key, 2 * middleX, 2 * middleY)!;
      drawShadow(
        texture.getContext(),
        ovals.map((oval) => ({ ...oval, x: oval.x + middleX, y: oval.y + middleY })),
      );
      drawBranchShadows(
        texture.getContext(),
        branches.map((branch) =>
          branch.map((point) => ({ ...point, x: point.x + middleX, y: point.y + middleY })),
        ),
      );
      texture.refresh();
    }
    return this.add.image(0, 0, key).setDepth(DEPTH.shadows);
  }

  /** Adds the dirt around the foot of a piece of scenery, in one of a few different drawings. */
  private createFooting(name: SceneryName): Phaser.GameObjects.Image {
    const key = `footing-${name}-${randomInteger(1, FOOTING_VARIANTS)}`;
    const { side, top, bottom } = FOOTING_ROOM;
    if (!this.textures.exists(key)) {
      const { width } = SCENERY_FRAMES[name];
      const texture = this.textures.createCanvas(key, width + 2 * side, top + bottom)!;
      drawFooting(texture.getContext(), this.findContacts(name), this.grassFrom(0));
      texture.refresh();
    }
    return this.add.image(0, 0, key).setOrigin(0.5, top / (top + bottom));
  }

  /** Finds where the bottom row of a piece of scenery touches the ground. */
  private findContacts(name: SceneryName): Contact[] {
    const frame = this.textures.getFrame('scenery-0', name);
    const contacts: Contact[] = [];
    for (let x = 0; x < frame.width; x++) {
      if (!this.isPixelVisible(frame, x, frame.height - 1)) {
        continue;
      }
      const last = contacts[contacts.length - 1];
      if (last && x - last.x - last.width <= FOOTING_GAP) {
        last.width = x + 1 - last.x;
      } else {
        contacts.push({ x, width: 1 });
      }
    }
    return contacts;
  }

  /** Looks up the pixels of the grass that starts at a column of the level. */
  private grassFrom(column: number): (x: number, y: number) => boolean {
    return (x, y) =>
      this.isTilePixelVisible(this.grassTile(column + Math.floor(x / TILE)), x % TILE, TILE - 1 - y);
  }

  private isTilePixelVisible(tile: number, x: number, y: number): boolean {
    const tileX = (tile % TILESET_COLUMNS) * TILE;
    const tileY = Math.floor(tile / TILESET_COLUMNS) * TILE;
    return this.isPixelVisible(this.textures.getFrame('tileset'), tileX + x, tileY + y);
  }

  private grassTile(column: number): number {
    return GRASS_TILES[(column * 5) % GRASS_TILES.length];
  }

  /** Copies the scenery with its colors between the side view (0) and the top-down view (1). */
  private createSceneryTexture(key: string, share: number): void {
    const source = this.textures.get('scenery').getSourceImage() as HTMLImageElement;
    // Only the pieces of this world, so that the other worlds do not change the size of the picture.
    const names = [
      ...FIXED_SCENERY.map(({ frame }) => frame),
      ...(Object.keys(WORLD.sceneryCounts) as SceneryName[]),
      'cello' as const,
      ...(WORLD.neighborhoods ? (['repairedHouse'] as const) : []),
    ];
    const areas = names.map((name) => SCENERY_FRAMES[name]);
    const width = Math.max(...areas.map((area) => area.x + area.width));
    const height = Math.max(...areas.map((area) => area.y + area.height));
    const texture = this.textures.createCanvas(key, width, height)!;
    const context = texture.getContext();
    context.drawImage(source, -WORLD.sceneryLeft, 0);
    if (WORLD.neighborhoods) {
      const house = this.textures.get('repaired-house').getSourceImage() as HTMLImageElement;
      const { x, y } = SCENERY_FRAMES.repairedHouse;
      // The windows have colors that no other scenery has, so they shine the same in both views.
      context.clearRect(x, y, house.width, house.height);
      context.drawImage(house, x, y);
    }
    drawLogs(context, SCENERY_FRAMES.bonfire.x, SCENERY_FRAMES.bonfire.y);
    for (const [name, specks] of Object.entries(TREE_SPECKS)) {
      const area = SCENERY_FRAMES[name as SceneryName];
      for (const shade of ['bright', 'dark'] as const) {
        context.fillStyle = toCss(SPECK_COLORS[shade]);
        for (const [x, y, markWidth, markHeight] of specks[shade]) {
          context.fillRect(area.x + x, area.y + y, markWidth, markHeight);
        }
      }
    }

    const pixels = context.getImageData(0, 0, width, height);
    for (let index = 0; index < pixels.data.length; index += 4) {
      const color = SCENERY_COLORS.find(({ art }) =>
        art.every((value, channel) => value === pixels.data[index + channel]),
      );
      if (color) {
        pixels.data.set(mixColors(color.side, color.topDown, share), index);
      }
    }
    context.putImageData(pixels, 0, 0);
    drawTent(context, SCENERY_FRAMES.tent.x, SCENERY_FRAMES.tent.y, share);
    drawCello(context, SCENERY_FRAMES.cello.x, SCENERY_FRAMES.cello.y, share);
    texture.refresh();
    for (const name of names) {
      const { x, y, width: areaWidth, height: areaHeight } = SCENERY_FRAMES[name];
      texture.add(name, 0, x, y, areaWidth, areaHeight);
    }
  }

  private createScenery(): void {
    for (let shade = 0; shade <= SCENERY_SHADES; shade++) {
      if (!this.textures.exists(`scenery-${shade}`)) {
        this.createSceneryTexture(`scenery-${shade}`, shade / SCENERY_SHADES);
      }
    }
    if (!this.debugMap) {
      const terrain = [...this.pits, ...this.mounds, ...this.floaters];
      const camp = placeCampTent(TILE, LANE_HEIGHT, terrain, `${this.seed}/camp`);
      const neighborhoods = placeNeighborhoods(
        MAP_SIZE,
        TILE,
        terrain,
        camp,
        `${this.seed}/neighborhoods`,
      );
      const cemeteries = placeCemeteries(
        MAP_SIZE,
        TILE,
        terrain,
        [...camp, ...neighborhoods.flat()],
        `${this.seed}/cemeteries`,
      );
      this.sceneryGroups = [...neighborhoods, ...cemeteries];
      const groups = [...camp, ...this.sceneryGroups.flat()];
      const placements = flipScenery(
        scatterScenery(MAP_SIZE, TILE, terrain, groups),
        `${this.seed}/flips`,
      );
      const pieces = [...camp, ...repairHouses(this.sceneryGroups, `${this.seed}/repairs`)];
      this.scenery = [...placements, ...pieces].map((placement) => this.createSceneryPiece(placement));
      seedRandom(`${this.seed}/fences`);
      const fences = scatterFenceRows(MAP_SIZE, TILE, terrain, placements, groups);
      const scenery = [...placements, ...groups, ...fences];
      const cello = placeCampCello(TILE, LANE_HEIGHT, terrain, camp, scenery);
      for (const placement of [...fences, ...cello]) {
        this.scenery.push(this.createSceneryPiece(placement));
      }
    }
    this.bases = this.scenery.flatMap(({ zones }) => zones);

    this.hint = this.add.text(16, 16, '', {
      fontFamily: 'monospace',
      fontSize: '10px',
      color: toCss(HINT_COLOR),
    });
    this.hint.setDepth(DEPTH.standing);
  }

  private createSceneryPiece(placement: SceneryPlacement): SceneryPiece {
    const middle = SCENERY_FRAMES[placement.frame].width / 2;
    const piece: SceneryPiece = {
      ...placement,
      zones: this.createSceneryBases(placement),
      shadow: this.createShadow(
        `shadow-${placement.frame}`,
        SCENERY_SHADOWS[placement.frame]?.map((oval) => ({
          ...oval,
          // A little to the right, away from the light.
          x: oval.x + SHADOW_SHIFT - middle,
        })) ??
        SCENERY_BASES[placement.frame].map(({ x, width, depth }) => ({
          // Wider than the base, and a little to the right, away from the light.
          x: x + width / 2 + SHADOW_SHIFT - middle,
          y: 2 - depth / 2,
          width: width * 1.15 + 14,
          height: depth + 11,
        })),
        SCENERY_BRANCH_SHADOWS[placement.frame]?.map((branch) =>
          branch.map(([x, y, thickness]) => ({ x: x - middle, y, thickness })),
        ),
      ),
      footing: this.createFooting(placement.frame),
      image: this.add.image(placement.x, placement.floorY, 'scenery-0', placement.frame).setOrigin(0, 1),
      baseDepth: Math.max(...SCENERY_BASES[placement.frame].map(({ depth }) => depth)),
      band: 'inside',
    };
    if (piece.frame === 'arch') {
      const { x, width, depth } = flipPart(piece, ARCH_TOP);
      piece.archTop = this.createSolidZone(piece.x + x, piece.floorY - depth, width, depth);
      piece.zones.push(piece.archTop);
    }
    if (piece.frame === 'bonfire') {
      piece.fire = new Fire(this, DEPTH.groundLight);
    }
    for (const image of [piece.image, piece.shadow, piece.footing]) {
      image.setFlipX(piece.isFlipped ?? false);
    }
    return piece;
  }

  /** Creates the animations of a kind of creature, if they do not exist yet. */
  private createCreatureAnimations(creature: CreatureName): void {
    const { frameRate, walk } = findCreature(creature);
    const key = `creature-${creature}`;
    if (!this.anims.exists(key)) {
      const frames = this.anims.generateFrameNumbers(key);
      this.anims.create({ key, frames, frameRate, repeat: -1 });
      if (walk) {
        this.anims.create({
          key: `${key}-walk`,
          frames: this.anims.generateFrameNumbers(`${key}-walk`),
          frameRate: walk.frameRate,
          repeat: -1,
        });
      }
    }
  }

  private createCreature(placement: CreaturePlacement, seed: string): CreaturePiece {
    const { creature, x, floorY } = placement;
    const { frameWidth, middle, width, shadow: shadowSize } = findCreature(creature);
    const key = `creature-${creature}`;
    this.createCreatureAnimations(creature);
    const image = this.add.sprite(x, floorY, key).setOrigin(middle / frameWidth, 1);
    // Two creatures of the same kind do not move in step.
    image.play({ key, startFrame: randomInteger(0, this.anims.get(key)!.frames.length - 1) });
    const shadow = this.createShadow(`shadow-${key}`, [
      { x: 1, y: 0, ...(shadowSize ?? { width: width + 8, height: CREATURE_DEPTH + 3 }) },
    ]);
    return { ...placement, image, shadow, band: 'inside', home: placement, seed };
  }

  /** Places a creature in every neighborhood and in every cemetery. */
  private createInhabitants(): void {
    const obstacles = this.findCreatureObstacles();
    this.sceneryGroups.forEach((group, index) => {
      const seed = `${this.seed}/inhabitant-${index}`;
      const inhabitant = placeInhabitant(
        group,
        LANE_HEIGHT,
        (placement) => this.planRoute(placement, seed, obstacles).reach,
        seed,
      );
      if (inhabitant) {
        this.creatures.push(this.createCreature(inhabitant, seed));
      }
    });
    this.planCreatureRoutes();
  }

  /** Finds the ways around for all creatures, past everything that is on the map now. */
  private planCreatureRoutes(): void {
    const obstacles = this.findCreatureObstacles();
    for (const piece of this.creatures) {
      piece.route = this.planRoute(piece.home, piece.seed, obstacles);
    }
  }

  /** The raised ground and the scenery that creatures walk around. */
  private findCreatureObstacles(): Obstacle[] {
    return [
      ...this.mounds.map(({ image, mapY, shape }) => ({
        left: image.x - shape.width / 2,
        right: image.x + shape.width / 2,
        top: mapY - shape.length,
        bottom: mapY + shape.length,
      })),
      ...this.scenery.flatMap((piece) =>
        findBases(piece).map((base) => ({
          left: piece.x + base.x,
          right: piece.x + base.x + base.width,
          top: piece.floorY - base.depth,
          bottom: piece.floorY,
        })),
      ),
    ];
  }

  private planRoute(home: CreaturePlacement, seed: string, obstacles: Obstacle[]): CreatureRoute {
    const { width, height, hover = 0 } = findCreature(home.creature);
    // A creature never leaves the lane, so that the creature stays in the side view.
    const lane = laneAt(home.floorY);
    const top = lane * LANE_HEIGHT;
    return new CreatureRoute(home, seed, {
      obstacles,
      pits: this.pits
        .filter(({ mapY }) => laneAt(mapY) === lane)
        .map((pit) => ({ left: pit.x * TILE, right: (pit.x + pit.width) * TILE })),
      area: {
        left: width / 2,
        right: MAP_SIZE - width / 2,
        top: Math.max(top + CREATURE_DEPTH, height + hover),
        bottom: top + LANE_HEIGHT - CREATURE_DEPTH,
      },
    });
  }

  /** Lets the creatures walk around. */
  private updateCreatures(seconds: number): void {
    const time = Date.now() / 1000;
    for (const piece of this.creatures) {
      const { creature, image, x, floorY, route } = piece;
      if (this.showShock(piece)) {
        this.showCreature(piece);
        continue;
      }
      if (!route) {
        continue;
      }
      const next = route.step({ x, y: floorY }, time, seconds);
      const isWalking = next.x !== x || next.y !== floorY;
      piece.x = next.x;
      piece.floorY = next.y;
      piece.lift = next.lift;
      if (next.x !== x) {
        image.setFlipX(next.x > x);
      }
      if (next.isInAir) {
        // Only the characters can jump, with the same picture as the player.
        image.stop();
        image.setTexture(playerTextureKey(creature as Character, 'jump', false), 0).setOrigin(0.5, 1);
        this.showCreature(piece);
        continue;
      }
      const { frameWidth, middle, walk } = findCreature(creature);
      const usesWalk = walk !== undefined && isWalking;
      image.play(`creature-${creature}${usesWalk ? '-walk' : ''}`, true);
      // A picture is mirrored around its own middle, which is not the middle of the body.
      const origin = usesWalk
        ? (walk.middle ?? middle) / (walk.frameWidth ?? frameWidth)
        : middle / frameWidth;
      image.setOrigin(image.flipX ? 1 - origin : origin, 1);
      this.showCreature(piece);
    }
  }

  /**
   * Lets a creature that touches an electric orb stand still and flash. Returns whether the creature
   * is shocked. Afterwards, the creature catches up with the way around.
   */
  private showShock(piece: CreaturePiece): boolean {
    const { creature, image, band } = piece;
    const { now } = this.time;
    const { width, height } = findCreature(creature);
    const area = {
      left: image.x - width / 2,
      right: image.x + width / 2,
      top: image.y - height,
      bottom: image.y,
    };
    const isInReach = image.visible && (band === 'inside' || this.tilt === 1);
    if (isInReach && [this.orb, this.friendOrb].some((orb) => orb.touches(area))) {
      piece.shockEnd = now + SHOCK_TIME;
    }
    if (piece.shockEnd === undefined) {
      return false;
    }
    const left = piece.shockEnd - now;
    if (left <= 0) {
      piece.shockEnd = undefined;
      image.clearTint().setTintMode(Phaser.TintModes.MULTIPLY).anims.resume();
      return false;
    }
    const isLit = Math.floor(left / SHOCK_FLASH_TIME) % 2 === 0;
    const color = isLit ? ORB_COLORS.spark : ORB_COLORS.edge;
    image.setTint(Phaser.Display.Color.GetColor(...color)).setTintMode(Phaser.TintModes.FILL).anims.pause();
    return true;
  }

  /** Places the picture and the shadow of a creature for the current camera tilt. */
  private showCreature({ creature, image, shadow, x, floorY, band, lift = 0, isActor }: CreaturePiece): void {
    const { tilt } = this;
    // The same as the raised ground: the lanes farther south leave through the bottom.
    const groundY =
      band === 'below'
        ? floorY + TERRAIN_SLIDE * (1 - tilt)
        : Phaser.Math.Linear(this.bandTop + GROUND_ROW * TILE, floorY, tilt);
    const { hover = 0 } = findCreature(creature);
    const isInSight = band !== 'above' || tilt === 1 || floorY >= this.topDownScroll;
    const alpha = band === 'above' ? (isInSight ? tilt : 0) : 1;
    const isNear = tilt > 0 && tilt < 1 && floorY > this.bandTop + NEAR_SCENERY_TOP;
    image
      .setPosition(
        Math.round(x),
        Math.round(groundY - (hover + lift) * Phaser.Math.Linear(1, HEIGHT_FROM_ABOVE, tilt)),
      )
      .setAlpha(alpha)
      .setDepth(
        isActor && tilt === 0
          ? DEPTH.sidePlayer - 0.005
          : (isNear ? DEPTH.nearScenery : DEPTH.standing) + floorY / 1000,
      )
      .setVisible(band === 'inside' || tilt > 0);
    shadow
      .setPosition(Math.round(x), Math.round(groundY) - 1)
      .setScale(1, tilt)
      .setAlpha(Math.min(alpha, tilt))
      .setVisible(tilt > 0);
  }

  /** Lets the character that the player does not play wander around somewhere on the map. */
  private createWanderer(): void {
    this.wanderer = undefined;
    // On a debug map, only the player places things. On a shared map, the friend is the company.
    if (this.debugMap || isSharedMap(this.seed)) {
      return;
    }
    const seed = `${this.seed}/wanderer`;
    const random = createRandom(seed);
    const obstacles = this.findCreatureObstacles();
    let best: { placement: CreaturePlacement; reach: number } | undefined;
    for (let attempt = 0; attempt < WANDERER_ATTEMPTS && (best?.reach ?? 0) < WANDERER_REACH; attempt++) {
      const placement = {
        creature: otherCharacter(this.character),
        x: Math.round(random() * MAP_SIZE),
        floorY: Math.round(random() * MAP_SIZE),
      };
      if (this.isFloorFree(placement.x, placement.floorY)) {
        const { reach } = this.planRoute(placement, seed, obstacles);
        if (reach > (best?.reach ?? 0)) {
          best = { placement, reach };
        }
      }
    }
    if (best) {
      this.wanderer = this.createCreature(best.placement, seed);
      this.wanderer.route = this.planRoute(best.placement, seed, obstacles);
      this.creatures.push(this.wanderer);
    }
  }

  /**
   * Places a music note of the progression at a random free spot, the same one for everybody on this map.
   * There is one note at a time, and none after the end of the progression.
   */
  private createNote(step: number): void {
    this.note = undefined;
    this.isFriendAtNote = false;
    // On a debug map, only the player places things.
    if (this.debugMap || step >= NOTE_PROGRESSION.length) {
      return;
    }
    const random = createRandom(`${this.seed}/note${step || ''}`);
    const between = (min: number, max: number) => Math.round(min + random() * (max - min));
    for (let attempt = 0; attempt < NOTE_ATTEMPTS; attempt++) {
      const x = between(NOTE_ROOM, MAP_SIZE - NOTE_ROOM);
      const lane = Math.floor(random() * (MAP_SIZE / LANE_HEIGHT));
      const floorY = lane * LANE_HEIGHT + between(NOTE_ROOM, LANE_HEIGHT - NOTE_ROOM);
      if (this.isFloorFree(x, floorY) && this.isInFullView(x, floorY)) {
        const shadow = this.createShadow('shadow-note', [{ x: 1, y: 0, width: 10, height: 5 }]);
        this.note = new MusicNote(this, x, floorY, step, shadow, OUTLINE_COLOR);
        return;
      }
    }
  }

  /** Whether something small at a place on the ground is easy to see and to reach in both views. */
  private isInFullView(x: number, floorY: number): boolean {
    const isInLane = (y: number) => laneAt(y) === laneAt(floorY);
    const isBesideTerrain = [...this.pits, ...this.mounds, ...this.floaters].every(
      (feature) =>
        !isInLane(feature.mapY) ||
        x < feature.x * TILE - NOTE_ROOM ||
        x > (feature.x + feature.width) * TILE + NOTE_ROOM,
    );
    // The side view shows all the scenery of a lane at once.
    const isBesideScenery = this.scenery.every(({ frame, x: left, floorY: bottom }) => {
      const { width, height } = SCENERY_FRAMES[frame];
      const isBeside = x < left - NOTE_ROOM / 2 || x > left + width + NOTE_ROOM / 2;
      return isBeside || (!isInLane(bottom) && (bottom < floorY || bottom - height > floorY));
    });
    return isBesideTerrain && isBesideScenery;
  }

  /** Lets the music note float, and starts the event of the note when the player walks over the note. */
  private updateNote(): void {
    const { note, player } = this;
    this.showNote();
    if (!note) {
      return;
    }
    const isSide = this.view === 'side';
    if (!isSide && this.view !== 'topDown') {
      return;
    }
    const isInLane = !isSide || laneAt(note.floorY) === laneAt(this.laneTop);
    const visitor = isSide
      ? { x: player.x, height: this.bandTop + GROUND_ROW * TILE - FEET_OFFSET - player.y }
      : { x: player.x, feetY: player.y + FEET_OFFSET, height: this.height };
    if (note.touch(isInLane && note.isTouchedBy(visitor, PLAYER_BODY.width))) {
      void this.runInstructions(GAME_EVENTS.collect.get(note.step + 1) ?? GAME_EVENTS.collectOther, note);
    }
  }

  /**
   * Follows the instructions of an event in gameEvents.txt. The note is the one that the player collected,
   * if any.
   */
  private async runInstructions(instructions: Instruction[], note?: MusicNote): Promise<void> {
    // Someone who comes to the player is someone else. On a shared map, both characters have a player.
    const isForOther = instructions.some(
      (instruction) =>
        (instruction.kind === 'walkOn' || instruction.kind === 'dashOn') && instruction.target !== this.character,
    );
    if (isForOther && !isSharedMap(this.seed)) {
      this.swapCharacter();
    }
    let lastMessage: Promise<void> | undefined;
    for (let index = 0; index < instructions.length; index++) {
      const instruction = instructions[index];
      if (instruction.kind === 'if') {
        await this.untilStill();
        index += this.view === instruction.view ? 0 : instruction.length;
        continue;
      }
      if (instruction.kind === 'message') {
        // Without a timeout in between, the next message waits until the player has read the last one.
        await lastMessage;
      }
      const end = this.followInstruction(instruction, note);
      if (instruction.kind === 'message') {
        lastMessage = end;
      }
      if (instruction.kind === 'timeout') {
        lastMessage = undefined;
      }
      if (instruction.isAwaited || instruction.kind === 'timeout') {
        await end;
      }
    }
  }

  /** Starts one instruction. The result ends when the instruction has finished. */
  private async followInstruction(instruction: Instruction, note?: MusicNote): Promise<void> {
    switch (instruction.kind) {
      case 'disappear':
        note?.destroy();
        if (this.note === note) {
          this.note = undefined;
        }
        return;
      case 'fadeOut':
        return this.fadeOutNote(instruction.seconds, note);
      case 'play': {
        const name = note && NOTE_PROGRESSION[note.step];
        if (name) {
          this.playSound(name, 1);
          await this.wait((this.cache.audio.get(name) as AudioBuffer | undefined)?.duration ?? 0);
        }
        return;
      }
      case 'spawnNext':
        if (note) {
          this.note?.destroy();
          this.createNote(note.step + 1);
          this.showNote();
        }
        return;
      case 'message':
        this.showEventMessage(instruction.text, instruction.speaker);
        return this.wait((EVENT_MESSAGE_TIME.fadeIn + readingTime(instruction.text)) / 1000);
      case 'timeout':
        return this.wait(instruction.seconds);
      case 'camera':
        this.cameraTarget = instruction.view;
        return this.until(() => !this.cameraTarget);
      case 'controls':
        this.hasControls = instruction.isEnabled;
        return;
      case 'walkOn':
        return this.walkOn(instruction);
      case 'dashOn':
        return this.dashOn(instruction);
      case 'walkOff':
        return this.walkOff(instruction.walker, instruction.to);
    }
  }

  /** Lets a collected note fade out. Nobody can collect the note again in the meantime. */
  private async fadeOutNote(seconds: number, note?: MusicNote): Promise<void> {
    if (!note || this.note !== note) {
      return;
    }
    this.note = undefined;
    this.fadingNotes.push(note);
    await note.fadeOut(seconds);
    this.fadingNotes = this.fadingNotes.filter((other) => other !== note);
    note.destroy();
  }

  private wait(seconds: number): Promise<void> {
    return new Promise((resolve) => this.time.delayedCall(seconds * 1000, resolve));
  }

  /** Waits until a condition is true at the start of a frame. */
  private until(isTrue: () => boolean): Promise<void> {
    return new Promise((resolve) => this.conditions.push({ isTrue, resolve }));
  }

  /** Waits until the camera does not move, because the window has no fixed place on the map before that. */
  private async untilStill(): Promise<void> {
    const isStill = () => !this.cameraTarget && (this.view === 'side' || this.view === 'topDown');
    if (!isStill()) {
      await this.until(isStill);
    }
  }

  /** Lets a character walk from outside a corner of the window to the side of the player. */
  private async walkOn({ walker, from, side }: Extract<Instruction, { kind: 'walkOn' }>): Promise<void> {
    await this.untilStill();
    const piece = this.enterStage(walker, this.outsideCorner(from), from);
    await this.walkTo(piece, this.placeBesidePlayer(side));
    this.lookAtPlayer(piece, side);
  }

  /** Lets a character dash through the air into the window, and land beside the player. */
  private async dashOn({ walker, from, side }: Extract<Instruction, { kind: 'dashOn' }>): Promise<void> {
    await this.untilStill();
    const corner: Corner = { vertical: 'bottom', horizontal: from };
    const place = this.placeBesidePlayer(side);
    const speeds = { dash: DASH_SPEED, fall: WALK_SPEED, gravity: GRAVITY };
    const dash = new AirDash(place.x, this.actorGround(place.x) ?? 0, AIR_DASH_HEIGHT, speeds);
    const edge = this.outsideCorner(corner).x;
    const x = from === 'left' ? Math.min(edge, place.x - dash.length) : Math.max(edge, place.x + dash.length);
    const piece = this.enterStage(walker, { x, y: place.y }, corner);
    piece.route = dash;
    this.playSound('dash', 1);
    await dash.end;
    this.lookAtPlayer(piece, side);
  }

  /** Lets a character leave, to one side or through the corner where the character came from. */
  private async walkOff(walker: Speaker, to?: Side): Promise<void> {
    await this.untilStill();
    const actor = this.actors.get(walker);
    if (!actor) {
      return;
    }
    const { piece, from } = actor;
    const place = to
      ? { x: this.outsideCorner({ vertical: 'bottom', horizontal: to }).x, y: piece.floorY }
      : this.outsideCorner(from);
    await this.walkTo(piece, place);
    if (this.actors.get(walker) === actor) {
      this.leaveStage(walker);
    }
  }

  /** Puts a character of a game event on the map. */
  private enterStage(walker: Speaker, { x, y }: Point, from: Corner): CreaturePiece {
    this.leaveStage(walker);
    const piece = this.createCreature({ creature: walker, x, floorY: y }, walker);
    piece.isActor = true;
    this.actors.set(walker, { piece, from });
    // The same character does not wander around at the same time.
    if (this.wanderer?.creature === walker) {
      const { image, shadow } = this.wanderer;
      this.creatures = this.creatures.filter((creature) => creature !== this.wanderer);
      image.setVisible(false);
      shadow.setVisible(false);
    }
    this.addCreature(piece);
    return piece;
  }

  /** The nearest free place at one side of the player. */
  private placeBesidePlayer(side: Side): Point {
    const direction = side === 'right' ? 1 : -1;
    const { x } = this.player;
    if (this.view === 'side') {
      return { x: this.nearestGroundPosition(x + direction * TALK_DISTANCE).x, y: this.mapFeetY };
    }
    const place = { x: x + direction * TALK_DISTANCE, y: this.player.y + FEET_OFFSET };
    for (let extra = 0; extra < 2 * TILE && !this.isFloorFree(place.x, place.y); extra += 2) {
      place.x = x + direction * (TALK_DISTANCE + extra);
    }
    return place;
  }

  private lookAtPlayer(piece: CreaturePiece, side: Side): void {
    if (this.creatures.includes(piece)) {
      // The artwork faces left.
      piece.image.setFlipX(side === 'left');
    }
  }

  /** How high the ground is for a character in a game event. A pit in the side view has no ground. */
  private actorGround(x: number): number | undefined {
    if (this.view !== 'side' || x < 0 || x > LEVEL_PIXEL_WIDTH) {
      return 0;
    }
    const tops = this.groundAreas
      .filter((area) => x >= area.x * TILE && x <= (area.x + area.width) * TILE)
      .map(({ top }) => (GROUND_ROW - top) * TILE);
    return tops.length > 0 ? Math.max(...tops) : undefined;
  }

  private async walkTo(piece: CreaturePiece, place: Point): Promise<void> {
    const walk = this.view === 'side' ? this.planSideWalk(piece, place) : this.planWalk(piece, place);
    piece.route = walk;
    // The legs keep up with the speed.
    piece.image.anims.timeScale = WALK_SPEED / ACTOR_STEP_SPEED;
    await walk.end;
    if (piece.route === walk) {
      piece.image.anims.timeScale = 1;
    }
  }

  /** A way over pits and raised ground, for the side view. */
  private planSideWalk({ x, lift }: CreaturePiece, place: Point): SideWalk {
    return new SideWalk(place.x, lift ?? this.actorGround(x) ?? 0, WALK_SPEED, (at) => this.actorGround(at), {
      gravity: GRAVITY,
      jumpSpeed: JUMP_SPEED,
    });
  }

  /** A way around everything on the map, for the view from above. */
  private planWalk({ x, floorY }: CreaturePiece, place: Point): Walk {
    const area = {
      left: Math.min(x, place.x) - WALK_DETOUR,
      right: Math.max(x, place.x) + WALK_DETOUR,
      top: Math.max(Math.min(floorY, place.y) - WALK_DETOUR, PLAYER_BODY.height),
      bottom: Math.min(Math.max(floorY, place.y) + WALK_DETOUR, MAP_SIZE),
    };
    const path = findPath({ x, y: floorY }, place, area, (left, top) => this.isFloorFree(left, top));
    return new Walk(path, WALK_SPEED);
  }

  /** A place on the map just outside a corner of the window. In the side view, everybody is in the lane. */
  private outsideCorner({ vertical, horizontal }: Corner): Point {
    const { scrollX, scrollY } = this.cameras.main;
    const { view } = this.phoneZoom;
    const x = scrollX + (horizontal === 'left' ? view.x - TILE : view.right + TILE);
    if (this.view === 'side') {
      return { x, y: this.mapFeetY };
    }
    const top = this.view === 'topDown' ? scrollY : this.topDownScroll;
    return { x, y: top + (vertical === 'top' ? view.y + 2 * TILE : view.bottom - TILE / 2) };
  }

  /** Takes a character of a game event off the map, and lets the character wander around again. */
  private leaveStage(walker: Speaker): void {
    const actor = this.actors.get(walker);
    if (!actor) {
      return;
    }
    this.actors.delete(walker);
    this.creatures = this.creatures.filter((creature) => creature !== actor.piece);
    actor.piece.image.destroy();
    actor.piece.shadow.destroy();
    if (this.wanderer && !this.creatures.includes(this.wanderer)) {
      this.addCreature(this.wanderer);
    }
  }

  /** Adds a creature to the current view. */
  private addCreature(piece: CreaturePiece): void {
    const isNorth = piece.floorY < this.laneTop;
    piece.band = isNorth ? 'above' : piece.floorY < this.laneTop + LANE_HEIGHT ? 'inside' : 'below';
    this.creatures = [...this.creatures, piece];
    this.showCreature(piece);
  }

  /** Moves the camera for a game event, and keeps the keys up while the player has no controls. */
  private updateEventEffects(): void {
    if (this.cameraTarget === this.view) {
      this.cameraTarget = undefined;
    } else if (this.cameraTarget) {
      // Does nothing while the view still changes or the player falls, so the next frame tries again.
      this.changeView();
    }
    const { conditions } = this;
    this.conditions = [];
    for (const condition of conditions) {
      if (condition.isTrue()) {
        condition.resolve();
      } else {
        this.conditions.push(condition);
      }
    }
    if (!this.hasControls) {
      const keys = [this.cursors, this.wasd, this.gamepad.keys].flatMap((group) => Object.values(group));
      keys.forEach((key: Phaser.Input.Keyboard.Key) => key.reset());
    }
  }

  private showEventMessage(text: string, speaker?: Speaker): void {
    // Both are at the top of the screen.
    this.tweens.killTweensOf(this.notice);
    this.notice.setAlpha(0);
    const stay = Math.max(EVENT_MESSAGE_TIME.stay, readingTime(text));
    this.message.show(text, { ...EVENT_MESSAGE_TIME, stay }, speaker);
  }

  /** Tells the writer of gameEvents.txt which lines the game does not understand. */
  private showEventProblems(): void {
    const { problems } = GAME_EVENTS;
    if (problems.length > 0) {
      console.error(`Mistakes in the game events:\n${problems.join('\n')}`);
      const more = problems.length > 1 ? `\n(and ${problems.length - 1} more)` : '';
      this.showEventMessage(`${problems[0]}${more}`);
    }
  }

  /** Places the music note for the current camera tilt, in the same way as a creature. */
  private showNote(): void {
    [...this.fadingNotes, ...(this.note ? [this.note] : [])].forEach((note) => this.placeNote(note));
  }

  private placeNote(note: MusicNote): void {
    const { tilt } = this;
    const { floorY } = note;
    const isAbove = floorY < this.laneTop;
    const isInside = !isAbove && floorY < this.laneTop + LANE_HEIGHT;
    const isInSight = !isAbove || tilt === 1 || floorY >= this.topDownScroll;
    const isNear = tilt > 0 && tilt < 1 && floorY > this.bandTop + NEAR_SCENERY_TOP;
    note.show({
      groundY:
        isAbove || isInside
          ? Phaser.Math.Linear(this.bandTop + GROUND_ROW * TILE, floorY, tilt)
          : floorY + TERRAIN_SLIDE * (1 - tilt),
      heightShare: Phaser.Math.Linear(1, HEIGHT_FROM_ABOVE, tilt),
      tilt,
      alpha: isAbove ? (isInSight ? tilt : 0) : 1,
      depth: (isNear ? DEPTH.nearScenery : DEPTH.standing) + floorY / 1000,
      isVisible: isInside || tilt > 0,
    });
  }

  /** Creates the invisible solid areas that a piece of scenery covers on the top-down floor. */
  private createSceneryBases(placement: SceneryPlacement): Phaser.GameObjects.Zone[] {
    const { x, floorY } = placement;
    return findBases(placement).map((base) =>
      this.createSolidZone(x + base.x, floorY - base.depth, base.width, base.depth),
    );
  }

  private createSolidZone(
    x: number,
    y: number,
    width: number,
    height: number,
  ): Phaser.GameObjects.Zone {
    const zone = this.add.zone(x, y, width, height).setOrigin(0);
    this.physics.add.existing(zone, true);
    return zone;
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
    this.details = createLayer('details');
    this.ground = createLayer('ground');
    this.platforms = createLayer('platforms').setVisible(false);
    this.raisedGround = createLayer('raised').setVisible(false);
    if (WORLD.groundPatterns) {
      const [red, green, blue] = GROUND_PATTERN_COLOR;
      const height = (LEVEL_HEIGHT - GROUND_ROW) * TILE;
      this.groundPattern = this.add
        .rectangle(0, 0, LEVEL_PIXEL_WIDTH, height, Phaser.Display.Color.GetColor(red, green, blue))
        .setOrigin(0)
        .setDepth(DEPTH.groundPattern);
    }
  }

  /** Builds the side-view ground again, with the pits and mounds in the current band. */
  private buildGround(): void {
    const { ground, raisedGround, details, platforms } = this;
    for (const layer of [ground, raisedGround, details, platforms]) {
      layer.fill(-1);
    }

    const pits = this.pits.filter(({ band }) => band === 'inside');
    const mounds = this.mounds.filter(({ band }) => band === 'inside');
    this.groundAreas = layGround(pits, mounds);
    for (const { x, width, top } of this.groundAreas) {
      ground.fill(GROUND_TILE, x, GROUND_ROW, width, LEVEL_HEIGHT - GROUND_ROW);
      const isRaised = top < GROUND_ROW;
      if (isRaised) {
        raisedGround.fill(GROUND_TILE, x, top, width, GROUND_ROW - top);
        continue;
      }
      for (let column = x; column < x + width; column++) {
        details.putTileAt(this.grassTile(column), column, top - 1);
      }
    }
    this.addGroundPatterns(pits);
    ground.setCollision([
      GROUND_TILE,
      ...(WORLD.groundPatterns ?? []).flatMap((pattern) => Object.values(pattern)),
    ]);
    raisedGround.setCollision(GROUND_TILE);

    // Rough edges on the sides of the pits.
    for (const { x, width } of pits) {
      for (let row = GROUND_ROW; row < LEVEL_HEIGHT; row++) {
        details.putTileAt(RIGHT_EDGE_TILE, x, row);
        details.putTileAt(LEFT_EDGE_TILE, x + width - 1, row);
      }
    }

    for (const { type, x, top: y } of this.floaters.filter(({ band }) => band === 'inside')) {
      platforms.putTilesAt(PLATFORM_TILES[type], x, y);
      // Only the top edge is solid, so the player can jump up through the platform.
      PLATFORM_TILES[type][0].forEach((_, column) => {
        platforms.getTileAt(x + column, y)!.setCollision(false, false, true, false);
      });
    }
  }

  /** Puts patches of stones and masonry into the ground between the pits, the same in every visit. */
  private addGroundPatterns(pits: Pit[]): void {
    const patterns = WORLD.groundPatterns;
    if (!patterns) {
      return;
    }
    seedRandom(`${this.seed}/ground-${laneAt(this.laneTop)}`);
    // The mounds stand on the ground, so only the pits interrupt the patterns.
    for (const { x: start, width } of layGround(pits, [])) {
      const last = start + width - PATTERN_GAP.min;
      let x = start + randomInteger(PATTERN_GAP.min, PATTERN_GAP.max);
      while (true) {
        const { middle, left, right, top } = patterns[randomInteger(0, patterns.length - 1)];
        const middleWidth = randomInteger(PATTERN_WIDTH.min, PATTERN_WIDTH.max);
        const end = x + middleWidth + 2;
        if (end > last) {
          break;
        }
        // The pattern starts either at the surface or one row deeper.
        const topRow = randomInteger(GROUND_ROW, LEVEL_HEIGHT - 2);
        this.ground.fill(top, x + 1, topRow, middleWidth, 1);
        for (let row = topRow + 1; row < LEVEL_HEIGHT; row++) {
          this.ground.putTileAt(left, x, row);
          this.ground.fill(middle, x + 1, row, middleWidth, 1);
          this.ground.putTileAt(right, end - 1, row);
        }
        x = end + randomInteger(PATTERN_GAP.min, PATTERN_GAP.max);
      }
    }
  }

  private createPlayer(): void {
    if (!this.anims.exists('idle')) {
      createSittingTexture(this, playerTextureKey('mack', 'sit', false), PLAYER_FRAME);
      for (const { key, frameRate } of PLAYER_ANIMATIONS) {
        for (const character of CHARACTERS) {
          this.createOutlineTexture(character, key);
          createBlueTexture(this, character, key, PLAYER_FRAME);
          for (const shade of CELLO_SHADES) {
            const look: Look = `${character}Cello${shade}`;
            createHoldingTexture(this, character, key, shade, PLAYER_FRAME);
            this.createOutlineTexture(look, key);
            createBlueTexture(this, look, key, PLAYER_FRAME);
          }
        }
        this.anims.create({
          key,
          frames: this.anims.generateFrameNumbers(playerTextureKey('mack', key, false)),
          frameRate,
          repeat: -1,
        });
      }
    }

    this.player = this.physics.add.sprite(0, 0, playerTextureKey('mack', 'idle', false));
    this.player.setMaxVelocity(DASH_SPEED, MAX_FALL_SPEED);
    this.player.setCollideWorldBounds(true);
    this.player.setFlipX(true);
    this.player.play('idle');
    this.respawn();

    // The outline pictures have one extra row of pixels below the feet.
    const { frameHeight } = PLAYER_FRAME;
    this.outline = this.add
      .image(0, 0, outlineTextureKey('mack', 'idle'), 0)
      .setOrigin(0.5, (frameHeight + 1) / (frameHeight + 2));
    this.playerShadow = this.createShadow('shadow-player', [{ x: 1, y: 0, ...PLAYER_SHADOW }]).setAlpha(0);
    this.raisedPlayer = this.add
      .image(0, 0, playerTextureKey('mack', 'idle', false), 0)
      .setOrigin(0.5, 1)
      .setVisible(false);
    this.dashCover = createCover(this, DASH_COLOR);
    this.orbCover = createCover(this, ORB_COLORS.edge);
    this.orb = new ShockOrb(this);
    this.friendOrb = new ShockOrb(this);
    this.stopJump();
    this.setLook(this.character, false);
    // Runs after the physics step, so the outline never lags behind the player.
    this.events.on('postupdate', this.updateOutline, this);
    this.events.once('shutdown', () => this.events.off('postupdate', this.updateOutline, this));
  }

  /** Draws a copy of each animation frame, grown by one pixel and filled with the outline color. */
  private createOutlineTexture(look: Look, key: string): void {
    const { frameWidth, frameHeight } = PLAYER_FRAME;
    const source = this.textures
      .get(playerTextureKey(look, key, false))
      .getSourceImage() as HTMLImageElement;
    const frameCount = source.width / frameWidth;
    // One pixel of space on every side, because the feet touch the edge of the original frame.
    const width = frameWidth + 2;
    const height = frameHeight + 2;

    const texture = this.textures.createCanvas(
      outlineTextureKey(look, key),
      frameCount * width,
      height,
    )!;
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

  /** Shows the player at the right height, with the outline directly behind in the same pose. */
  private updateOutline(): void {
    const { player } = this;
    if (this.shownLook !== this.look) {
      this.setLook(this.character, this.isBlue);
    }
    const isRaised = this.view === 'topDown' && (this.height > 0 || this.jumpScale > 1.001);
    const scale = isRaised ? this.jumpScale : player.scale;
    // Both pictures grow from the feet, so that the feet stay on the ground.
    const feetY = player.y + FEET_OFFSET * player.scale - (isRaised ? this.lift : 0);

    player.setVisible(!isRaised);
    this.raisedPlayer
      .setVisible(isRaised)
      .setTexture(player.texture.key, player.frame.name)
      .setPosition(player.x, feetY)
      .setFlipX(player.flipX)
      .setScale(scale)
      .setDepth(player.depth);
    this.outline
      .setTexture(outlineTextureKey(this.shownLook, this.animationName), player.frame.name)
      .setPosition(player.x, feetY)
      .setFlipX(player.flipX)
      .setScale(scale)
      .setDepth(player.depth - 0.0001);
    for (const [cover, wait] of [
      [this.dashCover, this.cooldownLeft(this.dashReady, DASH_COOLDOWN)],
      [this.orbCover, this.cooldownLeft(this.orbReady, ORB_COOLDOWN)],
    ] as const) {
      cover
        .setTexture(player.texture.key, player.frame.name)
        .setPosition(player.x, feetY)
        .setFlipX(player.flipX)
        .setScale(scale);
      fadeCover(cover, wait, player.alpha, player.depth);
    }
    this.orb.follow(
      player.x,
      feetY - (PLAYER_BODY.height / 2) * scale,
      scale,
      1,
      player.depth + 0.0001,
    );
    this.updatePlayerShadow();
  }

  /** Surrounds the player with an electric orb for a moment, in both views. */
  private castOrb(): void {
    const canCast = this.view !== 'changing' && this.view !== 'falling' && this.time.now >= this.orbReady;
    if (canCast && this.orb.cast()) {
      this.orbReady = this.time.now + ORB_COOLDOWN;
      this.playSound('orb', 1);
      this.shocks++;
      this.stillTime = 0;
    }
  }

  /** Keeps the player's shadow on the floor, mound or platform below the player. */
  private updatePlayerShadow(): void {
    const { player, playerShadow } = this;
    const { x, y } = player.body.center;
    const ledge = this.view === 'topDown' ? this.ledgeBelowPlayer() : undefined;
    const isOverPit = !ledge && this.pits.some((pit) => this.isInsidePit(pit, x, y));
    const target = this.view === 'topDown' && !isOverPit ? 1 : 0;
    const step = this.game.loop.delta / PLATFORM_FADE_TIME;
    const rise = (this.height - this.elevationOf(ledge)) / FULL_JUMP_HEIGHT;
    playerShadow
      .setPosition(
        player.x,
        player.y + FEET_OFFSET - 1 - this.elevationOf(ledge) * HEIGHT_FROM_ABOVE,
      )
      // The shadow gets smaller while the player is high above the ground.
      .setScale(1 - 0.4 * Phaser.Math.Clamp(rise, 0, 1))
      .setAlpha(playerShadow.alpha + Phaser.Math.Clamp(target - playerShadow.alpha, -step, step))
      .setDepth(ledge ? player.depth - 0.0002 : DEPTH.shadows);
  }

  /** Looks for another player on the shared map, and shows that player from then on. */
  private connectFriend(): void {
    const shadow = this.createShadow('shadow-player', [{ x: 1, y: 0, ...PLAYER_SHADOW }]);
    this.friend = new Friend(this, PLAYER_FRAME.frameHeight, shadow);
    this.message = new ScreenMessage(this.game.canvas, this.scale.width);
    this.events.once('shutdown', () => this.message.destroy());
    this.notice = this.add
      .text(this.scale.width / 2, 14, '', { fontFamily: 'monospace', fontSize: '10px', color: '#f4d873' })
      .setStroke('#000000', 3)
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(DEPTH.notice)
      .setAlpha(0);

    this.events.on('postupdate', this.updateFriend, this);
    this.events.once('shutdown', () => this.events.off('postupdate', this.updateFriend, this));
    if (!isSharedMap(this.seed)) {
      return;
    }
    const connection = new FriendConnection(this.seed, {
      onStatus: (status) => this.setConnectionStatus(status),
      onMessage: (message, isFromFirst) => {
        const state = parsePlayerState(message);
        if (state) {
          // The first player keeps the character, and the second player starts as the other one.
          if (isFromFirst && !this.hasMetFriend) {
            this.setLook(otherCharacter(state.character), this.isBlue);
          }
          this.hasMetFriend = true;
          // The same for the color, which always stays different.
          if (isFromFirst && this.isBlue === state.isBlue) {
            this.setLook(this.character, !state.isBlue);
          }
          this.friendMotion.add(state, performance.now());
        }
        this.receiveDebugMap(message);
      },
      getMessage: () => ({ ...this.describePlayer(), debugMap: this.debugMap }),
    });
    this.events.once('shutdown', () => connection.close());
  }

  private setConnectionStatus(status: ConnectionStatus): void {
    const wasConnected = this.connectionStatus === 'connected';
    if (status !== this.connectionStatus) {
      const text = wasConnected && status !== 'full' ? 'Your friend has left' : NOTICES[status];
      if (text) {
        this.showNotice(text);
      }
    }
    this.connectionStatus = status;
    this.friendMotion.clear();
  }

  private showNotice(text: string): void {
    this.message.hide();
    this.tweens.killTweensOf(this.notice);
    this.notice.setText(text).setAlpha(1);
    this.tweens.add({ targets: this.notice, alpha: 0, delay: NOTICE_TIME, duration: 500 });
  }

  /** Lets the player place things on the map with a right click. */
  private startDebugMap(): void {
    this.debugLayer.setVisible(true);
    const menu = new DebugMenu();
    this.debugMenu = menu;
    const { canvas } = this.game;
    const openMenu = (event: MouseEvent) => {
      event.preventDefault();
      const isSide = this.view === 'side';
      if (!isSide && this.view !== 'topDown') {
        return;
      }
      const area = canvas.getBoundingClientRect();
      const { scrollX, scrollY } = this.cameras.main;
      const x = scrollX + ((event.clientX - area.left) / area.width) * this.scale.width;
      const y = scrollY + ((event.clientY - area.top) / area.height) * this.scale.height;
      const item = this.debugItemAt(x, y);
      menu.open(event.clientX, event.clientY, {
        onlyCreatures: isSide,
        onPlace: (kind) =>
          isSide ? this.placeCreatureInLane(kind, x) : this.placeDebugItem(kind, x, y),
        removable: item && {
          label: item.kind.replace('/', ', ').toLowerCase(),
          onRemove: () =>
            this.changeDebugMap((items) =>
              items.filter((other) => debugItemKey(other) !== debugItemKey(item)),
            ),
        },
        onClear: isSide ? undefined : () => this.changeDebugMap(() => []),
      });
    };
    canvas.addEventListener('contextmenu', openMenu);
    this.events.once('shutdown', () => {
      canvas.removeEventListener('contextmenu', openMenu);
      menu.destroy();
      this.debugPieces.clear();
    });
  }

  /**
   * The item whose picture is on top at a point on the top-down map. In the side view, only creatures
   * count.
   */
  private debugItemAt(x: number, y: number): DebugItem | undefined {
    const isTopDown = this.view === 'topDown';
    const hits = [...this.debugPieces.values()].flatMap(({ item, ...pieces }) => [
      ...(isTopDown ? pieces.pits : [])
        .filter((pit) => this.isInsidePit(pit, x, y))
        .map(({ image }) => ({ item, depth: image.depth })),
      ...(isTopDown ? [...pieces.mounds, ...pieces.floaters, ...pieces.scenery] : [])
        .filter(({ image }) => image.getBounds().contains(x, y))
        .map(({ image }) => ({ item, depth: image.depth })),
      // The frames of the creatures are much larger than the creatures.
      ...pieces.creatures
        .filter(({ creature, image }) => {
          const { width, height } = findCreature(creature);
          return image.visible && Math.abs(x - image.x) <= width / 2 && y <= image.y && y >= image.y - height;
        })
        .map(({ image }) => ({ item, depth: image.depth })),
    ]);
    return hits.sort((a, b) => b.depth - a.depth)[0]?.item;
  }

  private placeDebugItem(kind: string, x: number, y: number): void {
    const item = createDebugItem(kind, x, y, MAP_SIZES);
    const items = addDebugItem(this.debugMap!.items, item, MAP_SIZES);
    if (items) {
      this.changeDebugMap(() => items);
    } else {
      this.showNotice('No room here in this lane');
    }
  }

  /**
   * Places a creature on the ground of the side view. On the map, the creature stands as near as the
   * player or nearer, in front of everything that would hide the creature.
   */
  private placeCreatureInLane(kind: string, x: number): void {
    const end = this.laneTop + LANE_HEIGHT - 1;
    const obstacles = [
      ...this.scenery
        .filter(({ image, band }) => band === 'inside' && x > image.x && x < image.x + image.width)
        .map(({ floorY }) => floorY),
      ...this.mounds
        .filter(({ image, band }) => band === 'inside' && Math.abs(x - image.x) < image.width / 2)
        .map(({ mapY, shape }) => mapY + shape.length),
    ];
    const front = Math.min(end, Math.max(this.mapFeetY, ...obstacles.map((y) => y + CREATURE_DEPTH + 1)));
    const spots: number[] = [];
    for (let y = front; y <= end; y += CREATURE_DEPTH) {
      spots.push(y);
    }
    for (let y = front - CREATURE_DEPTH; y > this.laneTop; y -= CREATURE_DEPTH) {
      spots.push(y);
    }
    const free = spots.find((y) => {
      const item = createDebugItem(kind, x, y, MAP_SIZES);
      return laneAt(item.y) === laneAt(this.laneTop) && addDebugItem(this.debugMap!.items, item, MAP_SIZES);
    });
    // Without a free spot, this shows why nothing happens.
    this.placeDebugItem(kind, x, free ?? front);
  }

  private changeDebugMap(change: (items: DebugItem[]) => DebugItem[]): void {
    const { revision, items } = this.debugMap!;
    // The newest change wins, also after a player was away.
    this.debugMap = { revision: Math.max(Date.now(), revision + 1), items: change(items) };
    saveDebugMap(this.seed, this.debugMap);
  }

  /** Takes over the map of the friend, if that map is newer. */
  private receiveDebugMap(message: unknown): void {
    if (!this.debugMap || typeof message !== 'object' || message === null) {
      return;
    }
    const { debugMap } = message as { debugMap?: Partial<DebugMap> };
    // Most messages bring the map that is already here.
    if (!debugMap || !(debugMap.revision! >= this.debugMap.revision)) {
      return;
    }
    const map = parseDebugMap(debugMap, MAP_SIZES);
    if (map && isNewer(map, this.debugMap)) {
      this.debugMap = map;
      saveDebugMap(this.seed, map);
    }
  }

  /** Adds and removes parts of the game until everything is as the debug map says. */
  private updateDebugMap(): void {
    // Everything has to stay in place while the camera or the player is on the way.
    if (!this.debugMap || this.view === 'changing' || this.view === 'falling') {
      return;
    }
    const items = new Map(this.debugMap.items.map((item) => [debugItemKey(item), item]));
    const removed = [...this.debugPieces].filter(([key]) => !items.has(key));
    const added = [...items].filter(([key]) => !this.debugPieces.has(key));
    if (removed.length === 0 && added.length === 0) {
      return;
    }
    for (const [key, pieces] of removed) {
      this.removeDebugPieces(pieces);
      this.debugPieces.delete(key);
    }
    for (const [key, item] of added) {
      // The same item gets the same random details for both players.
      seedRandom(key);
      const { pits, mounds, platforms, scenery, creatures } = expandDebugItem(item);
      this.debugPieces.set(key, {
        item,
        pits: pits.map((placement) => this.createPit(placement)),
        mounds: mounds.map((placement) => this.createMound(placement, `debug-${key}`)),
        floaters: platforms.map((placement) =>
          this.createFloater(placement, `debug-${key}`, random() < 0.5),
        ),
        scenery: scenery.map((placement) => this.createSceneryPiece(placement)),
        creatures: creatures.map((placement) => this.createCreature(placement, key)),
      });
    }

    const all = [...this.debugPieces.values()];
    this.pits = all.flatMap(({ pits }) => pits);
    this.mounds = all.flatMap(({ mounds }) => mounds);
    this.floaters = all.flatMap(({ floaters }) => floaters);
    this.scenery = all.flatMap(({ scenery }) => scenery).filter((piece) => piece !== this.heldCello);
    this.creatures = all.flatMap(({ creatures }) => creatures);
    this.planCreatureRoutes();
    this.updateBases();
    this.selectLane(laneAt(this.laneTop));
    this.refreshView();
    if (added.length > 0) {
      this.makeRoomForPlayer();
    }
  }

  private removeDebugPieces({ pits, mounds, floaters, scenery, creatures }: DebugPieces): void {
    for (const { image, shadow } of creatures) {
      image.destroy();
      shadow.destroy();
    }
    for (const { image, wall, texture } of pits) {
      image.destroy();
      wall.destroy();
      this.textures.remove(texture);
    }
    for (const ledge of [...mounds, ...floaters]) {
      ledge.image.destroy();
      this.textures.remove(ledge.texture);
      if (this.standingOn === ledge) {
        this.standingOn = undefined;
      }
    }
    for (const { shadow } of floaters) {
      shadow.destroy();
    }
    for (const piece of scenery) {
      this.removeHangingDirt(piece);
      for (const part of [piece.image, piece.shadow, piece.footing, piece.fire, ...piece.zones]) {
        part?.destroy();
      }
      if (this.crossing === piece) {
        this.crossing = undefined;
      }
      if (this.heldCello === piece) {
        this.heldCello = undefined;
      }
    }
  }

  /** Moves the player away from something new that has appeared on top of the player. */
  private makeRoomForPlayer(): void {
    const { x, y, body } = this.player;
    if (this.view === 'topDown') {
      const feetY = y + FEET_OFFSET;
      if (this.height === 0 && !this.isFloorFree(x, feetY)) {
        const spot = this.findFreeFloor(x, feetY, 4);
        body.reset(spot.x, spot.y);
      }
      return;
    }
    const tops = this.groundAreas
      .filter(
        (area) =>
          x + PLAYER_BODY.width / 2 > area.x * TILE &&
          x - PLAYER_BODY.width / 2 < (area.x + area.width) * TILE,
      )
      .map(({ top }) => this.bandTop + top * TILE - FEET_OFFSET);
    const highest = Math.min(...tops);
    if (tops.length > 0 && y > highest) {
      body.reset(x, highest);
    }
  }

  private changeCharacter(): void {
    this.swapCharacter();
    // On a shared map, the characters depend on who comes first.
    if (!isSharedMap(this.seed)) {
      saveCharacter(this.character);
    }
  }

  /** Swaps the character of the player and the one who wanders around. */
  private swapCharacter(): void {
    if (this.wanderer) {
      this.wanderer.creature = this.character;
      this.createCreatureAnimations(this.character);
    }
    this.setLook(otherCharacter(this.character), this.isBlue);
  }

  /** Changes the character and the cape in every picture of the player. */
  private setLook(character: Character, isBlue: boolean): void {
    this.character = character;
    this.isBlue = isBlue;
    const { look } = this;
    this.shownLook = look;
    for (const { key } of PLAYER_ANIMATIONS) {
      const textureKey = playerTextureKey(look, key, isBlue);
      for (const [index, frame] of this.anims.get(key)!.frames.entries()) {
        frame.textureKey = textureKey;
        frame.frame = this.textures.getFrame(textureKey, index);
      }
    }
    // The animation only changes the picture at the next frame.
    const { name } = this.player.frame;
    this.player.setTexture(playerTextureKey(look, this.animationName, isBlue), name);
  }

  /** What the player should look like now. The colors of the cello depend on the view. */
  private get look(): Look {
    return findLook(this.character, this.heldCello !== undefined, this.tilt);
  }

  /** The cello that the player can pick up from here, if any. */
  private findCelloInReach(): SceneryPiece | undefined {
    const { x, y } = this.player;
    const isSide = this.view === 'side';
    if (this.heldCello || (!isSide && this.view !== 'topDown')) {
      return undefined;
    }
    const height = isSide ? this.bandTop + GROUND_ROW * TILE - FEET_OFFSET - y : this.height;
    const distance = ({ x: left, frame }: SceneryPiece) =>
      Math.max(left - x, x - left - SCENERY_FRAMES[frame].width, 0);
    return this.scenery
      .filter(
        (piece) =>
          piece.frame === 'cello' &&
          Math.abs(height) < PLAYER_BODY.height &&
          distance(piece) <= CELLO_REACH.x &&
          (isSide
            ? piece.band === 'inside'
            : Math.abs(piece.floorY - y - FEET_OFFSET) <= CELLO_REACH.y),
      )
      .sort((a, b) => distance(a) - distance(b))[0];
  }

  /** Shows the key for the cello above a cello that is near the player. */
  private updateCelloHint(): void {
    const piece = this.hasControls ? this.findCelloInReach() : undefined;
    this.celloHint.setVisible(piece !== undefined);
    if (piece) {
      const isTouch = this.touch.isAvailable && !this.gamepad.isConnected;
      const { image } = piece;
      this.celloHint
        .setText(this.gamepad.isConnected ? 'Menu' : isTouch ? 'Tap' : 'C')
        .setPosition(Math.round(image.x + image.width / 2), image.y - image.height - 1);
    }
  }

  /** Takes the cello from the ground into the hands of the player. Returns whether a cello was near. */
  private pickUpCello(): boolean {
    const piece = this.findCelloInReach();
    if (!piece) {
      return false;
    }
    this.heldCello = piece;
    this.stillTime = 0;
    this.scenery = this.scenery.filter((other) => other !== piece);
    this.updateBases();
    if (this.crossing === piece) {
      this.crossing = undefined;
    }
    this.removeHangingDirt(piece);
    for (const image of [piece.image, piece.shadow, piece.footing]) {
      image.setVisible(false);
    }
    return true;
  }

  /** Puts the cello on the flat ground beside the player, if there is room. */
  private putDownCello(): void {
    const piece = this.heldCello;
    const place = piece && this.findPlaceForCello();
    if (!piece || !place) {
      return;
    }
    this.heldCello = undefined;
    this.stillTime = 0;
    Object.assign(piece, place);
    for (const image of [piece.image, piece.shadow, piece.footing]) {
      image.setFlipX(place.isFlipped);
    }
    for (const [index, base] of findBases(piece).entries()) {
      const zone = piece.zones[index];
      (zone.body as Phaser.Physics.Arcade.StaticBody).reset(piece.x + base.x, piece.floorY - base.depth);
    }
    this.scenery.push(piece);
    this.updateBases();
    piece.band = this.findBand(piece.floorY, this.bandTop + NEAR_SCENERY_TOP);
    this.updateHangingDirt(piece, this.pits.filter(({ band }) => band === 'inside'));
    this.refreshView();
  }

  /** Looks for free ground beside the player, first on the side that the player looks at. */
  private findPlaceForCello(): { x: number; floorY: number; isFlipped: boolean } | undefined {
    const { player } = this;
    const { width } = SCENERY_FRAMES.cello;
    const isSide = this.view === 'side';
    const groundY = this.bandTop + GROUND_ROW * TILE - FEET_OFFSET;
    const isOnGround = isSide
      ? player.body.blocked.down && Math.abs(player.y - groundY) < 2
      : this.view === 'topDown' && this.height === 0 && !this.ledgeBelowPlayer();
    if (!isOnGround) {
      return undefined;
    }
    const feetY = Math.round(isSide ? this.mapFeetY : player.y + FEET_OFFSET);
    const rows = CELLO_DETOURS.map((detour) => feetY + detour);
    if (isSide) {
      // The side view shows no depth, so any place in the lane is fine that the side view shows.
      for (let distance = 12; distance < LANE_HEIGHT; distance += 4) {
        rows.push(feetY + distance, feetY - distance);
      }
    }
    const isRowVisible = (floorY: number) =>
      !isSide || (floorY >= this.laneTop && floorY < this.bandTop + NEAR_SCENERY_TOP);
    const isCovered = (x: number, floorY: number) =>
      isSide &&
      this.scenery.some(
        (piece) =>
          piece.band === 'inside' &&
          piece.floorY >= floorY &&
          x < piece.x + piece.image.width &&
          x + width > piece.x,
      );
    // The bow lies on the side away from the player.
    const sides = player.flipX ? [false, true] : [true, false];
    for (const canBeCovered of isSide ? [false, true] : [true]) {
      for (const floorY of rows.filter(isRowVisible)) {
        for (const isFlipped of sides) {
          for (const gap of CELLO_GAPS) {
            const reach = PLAYER_FEET.width / 2 + gap;
            const x = Math.round(isFlipped ? player.x - reach - width : player.x + reach);
            if (this.isFreeForCello(x, floorY) && (canBeCovered || !isCovered(x, floorY))) {
              return { x, floorY, isFlipped };
            }
          }
        }
      }
    }
    return undefined;
  }

  /** Whether the cello and the bow have flat and free ground at a place, given by the left edge. */
  private isFreeForCello(left: number, floorY: number): boolean {
    const { width, height } = SCENERY_FRAMES.cello;
    const right = left + width;
    if (left < 0 || right > MAP_SIZE || floorY < height || floorY > MAP_SIZE) {
      return false;
    }
    const { depth } = SCENERY_BASES.cello[0];
    const step = PLAYER_FEET.width / 2;
    for (let x = left + step; x <= right - step; x += step / 2) {
      // The feet of a player need more depth than the cello, so there is also room to walk past.
      if (!this.isFloorFree(x, floorY) || (this.view === 'side' && this.actorGround(x) !== 0)) {
        return false;
      }
    }
    return this.scenery.every(({ image, floorY: bottom, x }) => {
      const isBeside = right <= x || left >= x + image.width;
      return isBeside || Math.abs(bottom - floorY) >= depth;
    });
  }

  /** Picks the cello up after a tap on the cello, or puts the cello down after a tap on the player. */
  private tapCello(clientX: number, clientY: number, isOnControls: boolean): void {
    if (!this.hasControls || (this.view !== 'side' && this.view !== 'topDown')) {
      return;
    }
    const area = this.game.canvas.getBoundingClientRect();
    const { scrollX, scrollY } = this.cameras.main;
    const x = scrollX + ((clientX - area.left) / area.width) * this.scale.width;
    const y = scrollY + ((clientY - area.top) / area.height) * this.scale.height;
    const isInside = (left: number, bottom: number, width: number, height: number) =>
      x >= left - TAP_MARGIN &&
      x <= left + width + TAP_MARGIN &&
      y >= bottom - height - TAP_MARGIN &&
      y <= bottom + TAP_MARGIN;
    const image = this.findCelloInReach()?.image;
    if (image && isInside(image.x, image.y, image.width, image.height)) {
      this.pickUpCello();
      return;
    }
    // Near the edges of the map, the player is below the areas for walking and jumping.
    const { player } = this;
    const { width, height } = PLAYER_BODY;
    if (!isOnControls && isInside(player.x - width / 2, player.y + FEET_OFFSET, width, height)) {
      this.putDownCello();
    }
  }

  /** Refreshes the solid areas of the scenery. The collider keeps looking at the same list. */
  private updateBases(): void {
    this.bases.splice(0, this.bases.length, ...this.scenery.flatMap(({ zones }) => zones));
  }

  /** The animation that the current picture of the player belongs to. */
  private get animationName(): PlayerAnimation {
    return this.player.texture.key.split('-')[1] as PlayerAnimation;
  }

  /**
   * Whether a house, a pillar, a tree trunk or raised ground in this player's lane hides the player
   * from someone in the lane to the south or to the north. In the top-down view and while the view changes, the
   * scenery is where the map has it.
   */
  private isHiddenInLane(x: number, feetY: number, from: 'south' | 'north'): boolean {
    const isSide = this.view === 'side';
    // Whether something at a place is between the player and the one who looks.
    const isBetween = (place: number, own: number) =>
      from === 'south' ? place > own : place < own;
    const lane = laneAt(feetY);
    const isBehindScenery = this.scenery.some((piece) => {
      const isInTheWay = isSide
        ? piece.band === 'inside' && isBetween(piece.image.depth, this.player.depth)
        : laneAt(piece.floorY) === lane && isBetween(piece.floorY, feetY);
      return (
        isInTheWay &&
        HIDING_SCENERY.includes(piece.frame) &&
        findBases(piece).some(
          (base) => x > piece.x + base.x && x < piece.x + base.x + base.width,
        )
      );
    });
    if (isBehindScenery || this.view !== 'topDown') {
      return isBehindScenery;
    }
    // Someone on top of the raised ground is not behind the raised ground.
    const ledge = this.ledgeBelowPlayer();
    return this.mounds.some(
      (mound) =>
        mound !== ledge &&
        laneAt(mound.mapY) === lane &&
        isBetween(mound.mapY, feetY) &&
        Math.abs(x - mound.image.x) < mound.shape.width / 2,
    );
  }

  /** The pose of a friend in another lane, who never jumps: idle, walking or dashing. */
  private otherLanePose(state: PlayerState): Pick<PlayerState, 'animation' | 'frame'> {
    const { x, feetY } = this.friendLastPlace;
    const isMoving = Math.hypot(state.x - x, state.feetY - feetY) > 0.2;
    if (state.animation !== 'jump' || state.isDashing) {
      return state;
    }
    const animation = isMoving ? 'walk' : 'idle';
    const { frameRate } = PLAYER_ANIMATIONS.find(({ key }) => key === animation)!;
    const step = Math.floor((performance.now() / 1000) * frameRate);
    return { animation, frame: step % ANIMATION_FRAMES[animation] };
  }

  /** What the game of the friend needs to know to draw this player in either view. */
  private describePlayer(): PlayerState {
    const { player } = this;
    const { frame } = player;
    const state = {
      time: performance.now(),
      x: player.x,
      animation: this.animationName,
      frame: Number(frame.name),
      facesRight: player.flipX,
      character: this.character,
      isBlue: this.isBlue,
      size: 1,
      feetY: this.mapFeetY,
      sortY: this.mapFeetY,
      lane: laneAt(this.laneTop),
      isInSideView: this.view === 'side',
      isInFront: this.view === 'side' && !this.behindScenery,
      isCoveredFromSouth: this.isHiddenInLane(player.x, this.mapFeetY, 'south'),
      isCoveredFromNorth: this.isHiddenInLane(player.x, this.mapFeetY, 'north'),
      isDashing: this.dash !== undefined,
      shocks: this.shocks,
      hasCello: this.heldCello !== undefined,
    };
    if (this.view === 'side') {
      const height = this.bandTop + GROUND_ROW * TILE - FEET_OFFSET - player.y;
      const sortY = this.behindScenery ? (player.depth - DEPTH.standing) * 1000 : this.mapFeetY;
      return { ...state, height, sortY };
    }
    if (this.view === 'changing') {
      const { from, to, progress } = this.changeHeights;
      return { ...state, height: Phaser.Math.Linear(from, to, progress) };
    }
    const feetY = player.y + FEET_OFFSET * player.scale;
    return {
      ...state,
      feetY,
      isCoveredFromSouth: this.isHiddenInLane(player.x, feetY, 'south'),
      isCoveredFromNorth: this.isHiddenInLane(player.x, feetY, 'north'),
      sortY: (player.depth - DEPTH.standing) * 1000,
      height: this.height,
      lane: laneAt(this.ledgeBelowPlayer()?.mapY ?? feetY),
      size: player.scale,
    };
  }

  /**
   * Size of a friend who walks around a pit in the top-down view, as seen from the side. The friend
   * looks smaller behind the pit and larger in front of the pit, instead of walking on air.
   */
  private pitDetourScale(x: number, feetY: number): number {
    const reach = ({ shape }: Pit) => shape.holeWidth / 2 + PIT_DETOUR_RAMP / 2;
    const pit = this.pits.find(
      (candidate) => candidate.band === 'inside' && Math.abs(x - candidate.image.x) < reach(candidate),
    );
    if (!pit) {
      return 1;
    }
    const share = Phaser.Math.Easing.Sine.InOut(
      Math.min(1, (reach(pit) - Math.abs(x - pit.image.x)) / PIT_DETOUR_RAMP),
    );
    // From -1 behind the pit to 1 in front, and in between beside the pit.
    const side = Phaser.Math.Clamp((feetY - pit.mapY) / (pit.shape.holeHeight / 2), -1, 1);
    const { behind, inFront } = PIT_DETOUR_SCALE;
    return 1 + share * (side < 0 ? (1 - behind) * side : (inFront - 1) * side);
  }

  /** Draws the friend in the view of this game, whatever view the friend is in. */
  private updateFriend(): void {
    const ownY = this.view === 'side' ? this.mapFeetY : this.player.y + FEET_OFFSET;
    const ownLane = laneAt(this.view === 'side' ? this.laneTop : ownY) + 1;
    this.debugText.setText([
      `map ${this.seed} | ${isSharedMap(this.seed) ? `friend: ${this.connectionStatus}` : 'single player'}`,
      `you: lane ${ownLane}, x ${Math.round(this.player.x)}, y ${Math.round(ownY)}${this.behindScenery ? ', behind scenery' : ''}`,
      this.friendNote,
    ]);
    this.friendNote = '';
    const state = this.friendMotion.at(performance.now());
    if (!state) {
      this.friend.hide();
      this.friendOrb.follow(0, 0, 1, 0, 0);
      this.friendShocks = undefined;
      this.friendOrbReady = -Infinity;
      this.friendDashReady = -Infinity;
      this.friendWasDashing = false;
      this.friendLedge = undefined;
      this.friendSideAlpha = 0;
      return;
    }
    const { delta } = this.game.loop;
    const { x, feetY, height } = state;
    // The height is a little off while the friend moves between two messages.
    const ledge = [...this.mounds, ...this.floaters]
      .filter(
        (candidate) =>
          height + 2 >= this.elevationOf(candidate) &&
          this.ledgeDistance(candidate, x, feetY - PLAYER_FEET.height / 2) < 1,
      )
      .sort((a, b) => a.top - b.top)[0];
    this.friendLedge = ledge;
    const support = this.elevationOf(ledge);

    // From above.
    const rise = Phaser.Math.Clamp(height - support, 0, FULL_JUMP_HEIGHT);
    const fall = Phaser.Math.Clamp(1 + height / FRIEND_FALL_DEPTH, 0, 1);
    const topDownScale = state.size * fall * (1 + (JUMP_GROWTH * rise) / JUMP_HEIGHT);
    const topDownY = feetY - Math.max(height, 0) * HEIGHT_FROM_ABOVE;
    const ledgeY = ledge ? (ledge.image.depth - DEPTH.standing) * 1000 : 0;
    const sortY = Math.max(feetY, state.sortY, ledgeY);

    // From the side. A friend who walks in front of or behind raised ground appears on top of it.
    const mound = this.mounds.find(
      ({ image, shape, band }) =>
        band === 'inside' && Math.abs(x - image.x) < (shape.width + PLAYER_BODY.width) / 2,
    );
    // A friend in another lane is always on the flat ground: without jumps, raised ground, platforms
    // and falls.
    const lane = laneAt(this.laneTop);
    const lanesAway = Math.abs(state.lane - lane);
    const isInOtherLane = lanesAway > 0;
    const side = state.lane < lane ? 'north' : 'south';
    // While fading out of sight, the friend keeps the size of the last visible lane.
    const look = OTHER_LANE_LOOKS[Math.min(lanesAway, OTHER_LANE_LOOKS.length) - 1];
    const smooth = Math.min(1, delta / 60);
    const ground = state.isInSideView || isInOtherLane ? 0 : this.elevationOf(mound);
    this.friendGround = Phaser.Math.Linear(this.friendGround, ground, smooth);
    const nearHeight =
      state.isInSideView && !isInOtherLane ? height : Math.max(height, this.friendGround);
    this.friendSideScale = Phaser.Math.Linear(
      this.friendSideScale,
      look?.[side] ?? 1,
      smooth,
    );
    // From 0 in this lane to 1 in the next lane and beyond.
    const nextScale = OTHER_LANE_LOOKS[0][this.friendSideScale < 1 ? 'north' : 'south'];
    const distance = Math.min(1, (this.friendSideScale - 1) / (nextScale - 1));
    const sideY = this.bandTop + GROUND_ROW * TILE - nearHeight * (1 - distance);
    const detour =
      state.isInSideView || ledge || isInOtherLane ? 1 : this.pitDetourScale(x, feetY);
    const sideScale = (isInOtherLane ? 1 : state.size) * this.friendSideScale * detour;
    let visibility = 1;
    let reason = 'same lane';
    if (isInOtherLane) {
      const isFalling = state.size < 1 || height < -4;
      const isCovered = side === 'north' ? state.isCoveredFromSouth : state.isCoveredFromNorth;
      const isInSight = lanesAway <= OTHER_LANE_LOOKS.length && !isFalling && !isCovered;
      visibility = isInSight ? look.alpha : 0;
      reason = `${lanesAway} to the ${side}`;
      if (lanesAway <= OTHER_LANE_LOOKS.length && !isInSight) {
        reason += isFalling ? ', falling' : ', covered';
      }
    }
    const fadeStep = delta / FRIEND_FADE_TIME;
    this.friendSideAlpha += Phaser.Math.Clamp(
      visibility - this.friendSideAlpha,
      -fadeStep,
      fadeStep,
    );

    const { tilt } = this;
    const alpha = Phaser.Math.Linear(this.friendSideAlpha, 1, tilt);
    let depth = DEPTH.standing + (sortY + 0.4) / 1000;
    if (tilt === 0 && isInOtherLane) {
      // Behind or in front of everything in this lane.
      depth = side === 'north' ? DEPTH.standing - 0.01 : DEPTH.sidePlayer + 0.01;
    } else if (tilt === 0) {
      // Behind scenery and platforms that are nearer than the friend, and otherwise in front of
      // everything.
      if (state.isInSideView) {
        // Both players are in the side view, so keep to what the friend sees.
        depth = DEPTH.standing + state.sortY / 1000;
      }
      const platforms = this.floaters.filter(
        ({ image, shape, band }) =>
          band === 'inside' && Math.abs(x - image.x) < (shape.width + PLAYER_BODY.width) / 2,
      );
      const isBehind =
        !state.isInFront &&
        [...this.sceneryAt(x), ...platforms].some(({ image }) => image.depth > depth);
      depth = isBehind ? depth : DEPTH.sidePlayer - 0.01;
      reason += isBehind ? ', behind' : '';
    } else if (tilt < 1 && sortY > this.bandTop + NEAR_SCENERY_TOP) {
      depth += DEPTH.nearScenery - DEPTH.standing;
    }
    this.friendNote =
      `friend: lane ${state.lane + 1}, y ${Math.round(feetY)}, ` +
      `${state.isInSideView ? 'side view' : 'from above'}, ${reason}, ` +
      `${Math.round(this.friendSideAlpha * 100)}%`;
    const pose = tilt < 1 && isInOtherLane ? this.otherLanePose(state) : state;
    this.friendLastPlace = { x, feetY };
    const y = Phaser.Math.Linear(sideY, topDownY, tilt);
    const scale = Phaser.Math.Linear(sideScale, topDownScale, tilt);
    const isOnScreen = alpha > 0.5 && this.cameras.main.worldView.contains(x, y);
    // The orbs from before the connection do not count.
    const { shocks = 0 } = state;
    if (shocks !== (this.friendShocks ?? shocks)) {
      this.friendOrb.cast();
      this.friendOrbReady = this.time.now + ORB_COOLDOWN;
      if (isOnScreen) {
        this.playSound('orb', FRIEND_VOLUME);
      }
    }
    this.friendShocks = shocks;
    this.friendOrb.follow(x, y - (PLAYER_BODY.height / 2) * scale, scale, alpha, depth + 0.0001);
    if (state.isDashing && !this.friendWasDashing) {
      this.friendDashReady = this.time.now + DASH_COOLDOWN;
      if (isOnScreen) {
        this.playSound('dash', FRIEND_VOLUME);
      }
    }
    this.friendWasDashing = state.isDashing;
    const { note } = this;
    const isAtNote =
      note !== undefined &&
      state.lane === laneAt(note.floorY) &&
      note.isTouchedBy({ x, height, feetY: state.isInSideView ? undefined : feetY }, PLAYER_BODY.width);
    if (isAtNote && !this.isFriendAtNote && isOnScreen) {
      this.playSound(NOTE_PROGRESSION[note.step], FRIEND_VOLUME);
    }
    this.isFriendAtNote = isAtNote;
    this.friend.show({ ...state, ...pose }, {
      x,
      y,
      scale,
      alpha,
      depth,
      outlineAlpha: alpha * tilt,
      look: findLook(state.character, state.hasCello ?? false, tilt),
      isBlue: !this.isBlue,
      dashWait: this.cooldownLeft(this.friendDashReady, DASH_COOLDOWN),
      orbWait: this.cooldownLeft(this.friendOrbReady, ORB_COOLDOWN),
    });
    const isOverPit = !ledge && this.pits.some((pit) => this.isInsidePit(pit, x, feetY - 2));
    this.friend.shadow
      .setVisible(tilt > 0 && !isOverPit)
      .setPosition(
        x,
        Phaser.Math.Linear(sideY, feetY - 1 - support * HEIGHT_FROM_ABOVE, tilt),
      )
      .setScale(1 - (0.4 * rise) / FULL_JUMP_HEIGHT)
      .setAlpha(tilt * alpha)
      .setDepth(ledge ? depth - 0.0002 : DEPTH.shadows);
  }

  private respawn(): void {
    this.behindScenery = false;
    this.player.setDepth(DEPTH.sidePlayer);
    this.player.body.reset(PLAYER_START.x * TILE, this.bandTop + PLAYER_START.y * TILE);
  }
}
