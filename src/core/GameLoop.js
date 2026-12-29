/**
 * Drives the simulation with requestAnimationFrame, a fixed-timestep accumulator,
 * and clamped frame deltas to prevent tunneling after tab switches.
 */
export class GameLoop {
  constructor(callbacks = {}, options = {}) {
    this.fixedStep = options.fixedStep ?? 1 / 60;
    this.maxDelta = options.maxDelta ?? 0.1;

    this.onFixedUpdate = callbacks.fixedUpdate ?? (() => {});
    this.onUpdate = callbacks.update ?? (() => {});
    this.onRender = callbacks.render ?? (() => {});
    this.onEndFrame = callbacks.endFrame ?? (() => {});

    this._rafId = null;
    this._running = false;
    this._lastTime = 0;
    this._accumulator = 0;

    this.fps = 0;
    this._fpsTimer = 0;
    this._frameCount = 0;

    this._tick = (now) => this._loop(now);
  }

  get isRunning() {
    return this._running;
  }

  start() {
    if (this._running) return;
    this._running = true;
    this._lastTime = performance.now();
    this._accumulator = 0;
    this._rafId = requestAnimationFrame(this._tick);
  }

  stop() {
    if (!this._running) return;
    this._running = false;
    if (this._rafId !== null) {
      cancelAnimationFrame(this._rafId);
      this._rafId = null;
    }
  }

  _loop(now) {
    if (!this._running) return;

    const rawDelta = (now - this._lastTime) / 1000;
    this._lastTime = now;
    const dt = Math.min(Math.max(rawDelta, 0), this.maxDelta);

    // Update FPS counter twice per second
    this._fpsTimer += rawDelta;
    this._frameCount += 1;
    if (this._fpsTimer >= 0.5) {
      this.fps = Math.round(this._frameCount / this._fpsTimer);
      this._fpsTimer = 0;
      this._frameCount = 0;
    }

    // Fixed-timestep simulation updates
    this._accumulator += dt;
    while (this._accumulator >= this.fixedStep) {
      this.onFixedUpdate(this.fixedStep);
      this._accumulator -= this.fixedStep;
    }

    // Variable-timestep update & render
    const alpha = this._accumulator / this.fixedStep;
    this.onUpdate(dt);
    this.onRender(alpha);
    this.onEndFrame();

    this._rafId = requestAnimationFrame(this._tick);
  }
}
