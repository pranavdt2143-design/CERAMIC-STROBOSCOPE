/**
 * Unified keyboard, mouse, and touch input manager using virtual canvas coordinates.
 */
export class InputManager {
  constructor(canvasManager) {
    this.canvasManager = canvasManager;
    this.canvas = canvasManager.canvas;

    this._keysDown = new Set();
    this._keysPressed = new Set();
    this._keysReleased = new Set();

    this.pointer = {
      x: 0,
      y: 0,
      isDown: false,
      justPressed: false,
      justReleased: false,
      button: -1,
    };

    this._preventDefaultKeys = new Set([
      'ArrowUp',
      'ArrowDown',
      'ArrowLeft',
      'ArrowRight',
      'Space',
    ]);

    this._onKeyDown = (e) => {
      if (this._preventDefaultKeys.has(e.code)) {
        e.preventDefault();
      }
      if (!this._keysDown.has(e.code)) {
        this._keysPressed.add(e.code);
      }
      this._keysDown.add(e.code);
    };

    this._onKeyUp = (e) => {
      if (this._keysDown.has(e.code)) {
        this._keysDown.delete(e.code);
        this._keysReleased.add(e.code);
      }
    };

    this._onBlur = () => {
      this._keysDown.clear();
      this._keysPressed.clear();
      this._keysReleased.clear();
      this.pointer.isDown = false;
      this.pointer.justPressed = false;
      this.pointer.justReleased = false;
    };

    this._onPointerDown = (e) => {
      const pos = this.canvasManager.clientToWorld(e.clientX, e.clientY);
      this.pointer.x = pos.x;
      this.pointer.y = pos.y;
      this.pointer.isDown = true;
      this.pointer.justPressed = true;
      this.pointer.button = e.button;
      this.canvas.setPointerCapture?.(e.pointerId);
    };

    this._onPointerMove = (e) => {
      const pos = this.canvasManager.clientToWorld(e.clientX, e.clientY);
      this.pointer.x = pos.x;
      this.pointer.y = pos.y;
    };

    this._onPointerUp = (e) => {
      const pos = this.canvasManager.clientToWorld(e.clientX, e.clientY);
      this.pointer.x = pos.x;
      this.pointer.y = pos.y;
      this.pointer.isDown = false;
      this.pointer.justReleased = true;
      this.pointer.button = e.button;
    };

    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);
    window.addEventListener('blur', this._onBlur);
    this.canvas.addEventListener('pointerdown', this._onPointerDown);
    window.addEventListener('pointermove', this._onPointerMove);
    window.addEventListener('pointerup', this._onPointerUp);
    window.addEventListener('pointercancel', this._onPointerUp);
  }

  isDown(code) {
    return this._keysDown.has(code);
  }

  isPressed(code) {
    return this._keysPressed.has(code);
  }

  isReleased(code) {
    return this._keysReleased.has(code);
  }

  /**
   * Clears one-frame edge states (pressed/released) at the end of each frame.
   */
  endFrame() {
    this._keysPressed.clear();
    this._keysReleased.clear();
    this.pointer.justPressed = false;
    this.pointer.justReleased = false;
  }

  destroy() {
    window.removeEventListener('keydown', this._onKeyDown);
    window.removeEventListener('keyup', this._onKeyUp);
    window.removeEventListener('blur', this._onBlur);
    this.canvas.removeEventListener('pointerdown', this._onPointerDown);
    window.removeEventListener('pointermove', this._onPointerMove);
    window.removeEventListener('pointerup', this._onPointerUp);
    window.removeEventListener('pointercancel', this._onPointerUp);
  }
}
