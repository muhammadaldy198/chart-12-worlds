// Keyboard, mouse and touch input. Held keys become a steering state each
// frame; single presses are queued as named commands for the main loop.
import { FIELD } from './config.js';

// On-screen touch pads drawn in the bottom bar; render.js draws these exact
// rectangles and this file hit-tests them, so they can never drift apart.
export const TOUCH_PADS = [
  { id: 'left', label: '◀', x: 330, y: 662, w: 52, h: 44 },
  { id: 'thrust', label: '▲', x: 390, y: 662, w: 52, h: 44 },
  { id: 'right', label: '▶', x: 450, y: 662, w: 52, h: 44 },
  { id: 'brake', label: '▼', x: 510, y: 662, w: 52, h: 44 },
  { id: 'scan', label: 'SCAN', x: 578, y: 662, w: 76, h: 44 },
  { id: 'act', label: 'LAND', x: 662, y: 662, w: 76, h: 44 },
];

const COMMAND_KEYS = {
  KeyE: 'action', Enter: 'action', Tab: 'target', KeyN: 'nav',
  KeyP: 'pause', Escape: 'pause', KeyH: 'help', KeyM: 'mute', KeyR: 'restart',
  Digit1: 'choice1', Digit2: 'choice2', Digit3: 'choice3', Digit4: 'choice4',
  Digit5: 'choice5', Digit6: 'choice6', Digit7: 'choice7',
};

export class Input {
  constructor(canvas, onFirstGesture) {
    this.canvas = canvas;
    this.keys = new Set();
    this.commands = [];
    this.pointer = { x: 0, y: 0, down: false, clicked: null };
    this.touchHeld = new Set();
    this.onFirstGesture = onFirstGesture;
    this.bind();
  }

  bind() {
    window.addEventListener('keydown', (event) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Tab'].includes(event.code)) {
        event.preventDefault();
      }
      this.onFirstGesture();
      if (!event.repeat && COMMAND_KEYS[event.code]) this.commands.push(COMMAND_KEYS[event.code]);
      this.keys.add(event.code);
    });
    window.addEventListener('keyup', (event) => this.keys.delete(event.code));
    window.addEventListener('blur', () => { this.keys.clear(); this.touchHeld.clear(); });

    const toLogical = (event) => {
      const rect = this.canvas.getBoundingClientRect();
      return {
        x: ((event.clientX - rect.left) / rect.width) * FIELD.width,
        y: ((event.clientY - rect.top) / rect.height) * FIELD.height,
      };
    };
    this.canvas.addEventListener('pointerdown', (event) => {
      this.onFirstGesture();
      const pos = toLogical(event);
      this.pointer = { ...pos, down: true, clicked: pos };
      for (const pad of TOUCH_PADS) {
        if (pos.x >= pad.x && pos.x <= pad.x + pad.w && pos.y >= pad.y && pos.y <= pad.y + pad.h) {
          if (pad.id === 'act') this.commands.push('action');
          else this.touchHeld.add(pad.id);
        }
      }
      this.canvas.setPointerCapture(event.pointerId);
    });
    this.canvas.addEventListener('pointermove', (event) => {
      const pos = toLogical(event);
      this.pointer.x = pos.x;
      this.pointer.y = pos.y;
    });
    const release = () => {
      this.pointer.down = false;
      this.touchHeld.clear();
    };
    this.canvas.addEventListener('pointerup', release);
    this.canvas.addEventListener('pointercancel', release);
  }

  steering() {
    const held = (code) => this.keys.has(code);
    const turn = (held('KeyA') || held('ArrowLeft') || this.touchHeld.has('left') ? -1 : 0)
      + (held('KeyD') || held('ArrowRight') || this.touchHeld.has('right') ? 1 : 0);
    return {
      turn,
      thrust: held('KeyW') || held('ArrowUp') || this.touchHeld.has('thrust'),
      brake: held('KeyS') || held('ArrowDown') || this.touchHeld.has('brake'),
      scan: held('KeyF') || held('Space') || this.touchHeld.has('scan'),
    };
  }

  takeCommands() {
    const commands = this.commands;
    this.commands = [];
    return commands;
  }

  takeClick() {
    const click = this.pointer.clicked;
    this.pointer.clicked = null;
    return click;
  }
}
