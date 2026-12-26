import * as Phaser from 'phaser';

const ACTIONS = ['up', 'down', 'left', 'right', 'jump', 'dash', 'sprint', 'shock', 'changeView', 'changeCharacter', 'cello'] as const;
export type Action = (typeof ACTIONS)[number];

/** Button numbers of the standard gamepad layout, which the Backbone and most others use. */
const BUTTONS: Record<Action, readonly number[]> = {
  up: [12],
  down: [13],
  left: [14],
  right: [15],
  /** A, or the cross. */
  jump: [0],
  /** B, or the circle. */
  dash: [1],
  /** X or the square, and both triggers. */
  sprint: [2, 6, 7],
  /** Both shoulder buttons, above the triggers. */
  shock: [4, 5],
  /** Y, or the triangle. */
  changeView: [3],
  /** The small button on the left of the middle: View, Share or Options. */
  changeCharacter: [8],
  /** The small button on the right of the middle: Menu or Options. */
  cello: [9],
};
/** Which way the left stick points for each direction. */
const STICK: Partial<Record<Action, { axis: 0 | 1; sign: 1 | -1 }>> = {
  up: { axis: 1, sign: -1 },
  down: { axis: 1, sign: 1 },
  left: { axis: 0, sign: -1 },
  right: { axis: 0, sign: 1 },
};
/** How far the stick has to move to count, and how far back to stop counting, from 0 to 1. */
const STICK_ON = 0.4;
const STICK_OFF = 0.3;
/** How far a trigger has to be pulled, from 0 to 1. */
const TRIGGER_ON = 0.3;

/**
 * Makes the buttons of a game controller and the touch controls look like keys of the keyboard, so
 * that the game can treat all of them in the same way.
 */
export class GamepadKeys {
  readonly keys: Record<Action, Phaser.Input.Keyboard.Key>;
  /** Whether a controller is connected. A browser only reports one after the first button press. */
  isConnected = false;
  private readonly held = new Set<Action>();

  constructor(keyboard: Phaser.Input.Keyboard.KeyboardPlugin) {
    // These keys are not registered, so the keyboard itself never presses them.
    this.keys = Object.fromEntries(
      ACTIONS.map((action) => [action, new Phaser.Input.Keyboard.Key(keyboard, 0)]),
    ) as GamepadKeys['keys'];
  }

  /**
   * Reads the controllers. Has to run once per frame, because a browser sends no button events.
   * `touched` has the actions of the touch controls, and whether a new tap started each of them.
   */
  update(touched: ReadonlyMap<Action, boolean>): void {
    // Browsers without support, or without a secure address, may not have the function.
    const pads = (navigator.getGamepads?.() ?? []).filter((pad) => pad?.connected) as Gamepad[];
    this.isConnected = pads.length > 0;
    for (const action of ACTIONS) {
      const isHeld = touched.has(action) || pads.some((pad) => this.isPressed(pad, action));
      if (isHeld === this.held.has(action)) {
        continue;
      }
      const type = isHeld ? 'keydown' : 'keyup';
      const event = new KeyboardEvent(type);
      if (isHeld) {
        this.held.add(action);
        this.keys[action].onDown(event);
        if (touched.get(action) === false) {
          // Reading the key press also clears it, so that a slide does not count as a tap.
          Phaser.Input.Keyboard.JustDown(this.keys[action]);
        }
      } else {
        this.held.delete(action);
        this.keys[action].onUp(event);
      }
    }
  }

  private isPressed({ buttons, axes }: Gamepad, action: Action): boolean {
    const stick = STICK[action];
    const limit = this.held.has(action) ? STICK_OFF : STICK_ON;
    return (
      BUTTONS[action].some((index) => buttons[index]?.pressed || buttons[index]?.value > TRIGGER_ON) ||
      (stick !== undefined && (axes[stick.axis] ?? 0) * stick.sign > limit)
    );
  }
}
