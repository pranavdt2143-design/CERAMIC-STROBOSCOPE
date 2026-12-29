/**
 * Base class for all game scenes.
 */
export class BaseScene {
  constructor(engine) {
    this.engine = engine;
  }

  onEnter(_params = {}) {}
  onExit(_params = {}) {}
  fixedUpdate(_dt) {}
  update(_dt) {}
  render(_ctx, _alpha) {}
}
