import { CONFIG } from './config.js';
import { EventBus } from './EventBus.js';
import { CanvasManager } from './CanvasManager.js';
import { GameLoop } from './GameLoop.js';
import { AssetLoader } from '../managers/AssetLoader.js';
import { InputManager } from '../managers/InputManager.js';
import { GameStateManager } from '../managers/GameStateManager.js';
import { SceneManager } from '../managers/SceneManager.js';

/**
 * Central engine facade wiring together rendering, loop, assets, input, state, and scenes.
 */
export class Engine {
  constructor(canvas, config = {}) {
    this.config = { ...CONFIG, ...config };
    this.events = new EventBus();

    this.canvasManager = new CanvasManager(canvas, {
      virtualWidth: this.config.VIRTUAL_WIDTH,
      virtualHeight: this.config.VIRTUAL_HEIGHT,
      backgroundColor: this.config.BACKGROUND_COLOR,
      imageSmoothing: this.config.IMAGE_SMOOTHING,
    });

    this.assets = new AssetLoader();
    this.input = new InputManager(this.canvasManager);
    this.state = new GameStateManager(this.events);
    this.scenes = new SceneManager(this);

    this.loop = new GameLoop(
      {
        fixedUpdate: (dt) => this.scenes.fixedUpdate(dt),
        update: (dt) => this.scenes.update(dt),
        render: (alpha) => {
          this.canvasManager.clear();
          this.scenes.render(this.canvasManager.ctx, alpha);
        },
        endFrame: () => this.input.endFrame(),
      },
      {
        fixedStep: this.config.FIXED_STEP,
        maxDelta: this.config.MAX_DELTA,
      }
    );

    this._onVisibilityChange = () => {
      if (document.hidden) {
        this.events.emit('visibility:hidden');
      } else {
        this.events.emit('visibility:visible');
      }
    };
    document.addEventListener('visibilitychange', this._onVisibilityChange);
  }

  get width() {
    return this.config.VIRTUAL_WIDTH;
  }

  get height() {
    return this.config.VIRTUAL_HEIGHT;
  }

  get ctx() {
    return this.canvasManager.ctx;
  }

  start(initialScene) {
    if (initialScene) {
      this.scenes.switchTo(initialScene);
    }
    this.loop.start();
    this.events.emit('engine:start');
  }

  stop() {
    this.loop.stop();
    this.events.emit('engine:stop');
  }

  destroy() {
    this.stop();
    document.removeEventListener('visibilitychange', this._onVisibilityChange);
    this.input.destroy();
    this.canvasManager.destroy();
    this.events.clear();
  }
}
