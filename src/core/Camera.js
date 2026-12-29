/**
 * Smooth-following 2D camera with zoom, mouse look-ahead, bounds clamping,
 * and screen shake.
 */
export class Camera {
  constructor(viewWidth, viewHeight, options = {}) {
    this.viewWidth = viewWidth;
    this.viewHeight = viewHeight;
    this.worldWidth = options.worldWidth ?? viewWidth;
    this.worldHeight = options.worldHeight ?? viewHeight;

    this.x = this.worldWidth / 2;
    this.y = this.worldHeight / 2;
    this.zoom = options.zoom ?? 1.12;
    this.smoothing = options.smoothing ?? 8;
    this.lookAhead = options.lookAhead ?? 0.08;

    this._shakeIntensity = 0;
    this._shakeTimer = 0;
    this._shakeOffsetX = 0;
    this._shakeOffsetY = 0;
  }

  snapTo(x, y) {
    this.x = x;
    this.y = y;
    this._clamp();
  }

  shake(intensity = 6, duration = 0.18) {
    this._shakeIntensity = Math.max(this._shakeIntensity, intensity);
    this._shakeTimer = Math.max(this._shakeTimer, duration);
  }

  update(dt, targetX, targetY, pointerX = targetX, pointerY = targetY) {
    const offsetX = (pointerX - targetX) * this.lookAhead;
    const offsetY = (pointerY - targetY) * this.lookAhead;
    const desiredX = targetX + offsetX;
    const desiredY = targetY + offsetY;

    const factor = 1 - Math.exp(-this.smoothing * dt);
    this.x += (desiredX - this.x) * factor;
    this.y += (desiredY - this.y) * factor;
    this._clamp();

    if (this._shakeTimer > 0) {
      this._shakeTimer = Math.max(0, this._shakeTimer - dt);
      const decay = this._shakeTimer > 0 ? this._shakeIntensity : 0;
      this._shakeOffsetX = (Math.random() * 2 - 1) * decay;
      this._shakeOffsetY = (Math.random() * 2 - 1) * decay;
      if (this._shakeTimer === 0) {
        this._shakeIntensity = 0;
        this._shakeOffsetX = 0;
        this._shakeOffsetY = 0;
      }
    }
  }

  _clamp() {
    const halfW = this.viewWidth / (2 * this.zoom);
    const halfH = this.viewHeight / (2 * this.zoom);

    if (this.worldWidth <= halfW * 2) {
      this.x = this.worldWidth / 2;
    } else {
      this.x = Math.max(halfW, Math.min(this.worldWidth - halfW, this.x));
    }

    if (this.worldHeight <= halfH * 2) {
      this.y = this.worldHeight / 2;
    } else {
      this.y = Math.max(halfH, Math.min(this.worldHeight - halfH, this.y));
    }
  }

  applyTransform(ctx) {
    ctx.save();
    ctx.translate(
      this.viewWidth / 2 + this._shakeOffsetX,
      this.viewHeight / 2 + this._shakeOffsetY
    );
    ctx.scale(this.zoom, this.zoom);
    ctx.translate(-this.x, -this.y);
  }

  restoreTransform(ctx) {
    ctx.restore();
  }

  screenToWorld(sx, sy) {
    return {
      x: (sx - this.viewWidth / 2) / this.zoom + this.x,
      y: (sy - this.viewHeight / 2) / this.zoom + this.y,
    };
  }
}
