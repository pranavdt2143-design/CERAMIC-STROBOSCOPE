/**
 * Registers, switches, updates, and renders game scenes.
 */
export class SceneManager {
  constructor(engine) {
    this.engine = engine;
    this._scenes = new Map();
    this._currentScene = null;
    this._currentName = null;
  }

  get currentScene() {
    return this._currentScene;
  }

  get currentName() {
    return this._currentName;
  }

  register(name, scene) {
    this._scenes.set(name, scene);
    return this;
  }

  switchTo(name, params = {}) {
    const nextScene = this._scenes.get(name);
    if (!nextScene) {
      throw new Error(`Scene "${name}" is not registered.`);
    }

    const previousName = this._currentName;
    if (this._currentScene?.onExit) {
      this._currentScene.onExit(params);
    }

    this._currentScene = nextScene;
    this._currentName = name;

    if (this._currentScene.onEnter) {
      this._currentScene.onEnter(params);
    }

    this.engine.events.emit('scene:change', {
      from: previousName,
      to: name,
      params,
    });
  }

  fixedUpdate(dt) {
    this._currentScene?.fixedUpdate?.(dt);
  }

  update(dt) {
    this._currentScene?.update?.(dt);
  }

  render(ctx, alpha) {
    this._currentScene?.render?.(ctx, alpha);
  }
}
