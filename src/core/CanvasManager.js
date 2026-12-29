/**
 * Manages responsive, aspect-ratio-preserving, DPR-aware canvas scaling.
 * Renders using a fixed logical coordinate system (virtualWidth x virtualHeight).
 */
export class CanvasManager {
  constructor(canvas, options = {}) {
    if (!canvas) {
      throw new Error('CanvasManager requires a valid <canvas> element.');
    }

    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.virtualWidth = options.virtualWidth ?? 1280;
    this.virtualHeight = options.virtualHeight ?? 720;
    this.backgroundColor = options.backgroundColor ?? '#111827';
    this.imageSmoothing = options.imageSmoothing ?? true;

    this.scale = 1;
    this.dpr = 1;
    this.cssWidth = this.virtualWidth;
    this.cssHeight = this.virtualHeight;

    this._onResize = () => this.resize();
    window.addEventListener('resize', this._onResize);
    this.resize();
  }

  resize() {
    const parent = this.canvas.parentElement;
    const availWidth = parent ? parent.clientWidth : window.innerWidth;
    const availHeight = parent ? parent.clientHeight : window.innerHeight;

    const targetAspect = this.virtualWidth / this.virtualHeight;
    const availAspect = availWidth / Math.max(availHeight, 1);

    if (availAspect > targetAspect) {
      this.cssHeight = availHeight;
      this.cssWidth = Math.floor(availHeight * targetAspect);
    } else {
      this.cssWidth = availWidth;
      this.cssHeight = Math.floor(availWidth / targetAspect);
    }

    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.scale = this.cssWidth / this.virtualWidth;

    this.canvas.style.width = `${this.cssWidth}px`;
    this.canvas.style.height = `${this.cssHeight}px`;
    this.canvas.width = Math.max(1, Math.round(this.cssWidth * this.dpr));
    this.canvas.height = Math.max(1, Math.round(this.cssHeight * this.dpr));

    this.ctx.setTransform(
      this.scale * this.dpr,
      0,
      0,
      this.scale * this.dpr,
      0,
      0
    );
    this.ctx.imageSmoothingEnabled = this.imageSmoothing;
  }

  /**
   * Clears the virtual canvas before rendering a frame.
   */
  clear() {
    this.ctx.save();
    this.ctx.setTransform(
      this.scale * this.dpr,
      0,
      0,
      this.scale * this.dpr,
      0,
      0
    );
    this.ctx.fillStyle = this.backgroundColor;
    this.ctx.fillRect(0, 0, this.virtualWidth, this.virtualHeight);
    this.ctx.restore();
  }

  /**
   * Converts browser client coordinates (e.g. PointerEvent) to virtual game coordinates.
   */
  clientToWorld(clientX, clientY) {
    const rect = this.canvas.getBoundingClientRect();
    const x = (clientX - rect.left) / (rect.width / this.virtualWidth);
    const y = (clientY - rect.top) / (rect.height / this.virtualHeight);
    return { x, y };
  }

  destroy() {
    window.removeEventListener('resize', this._onResize);
  }
}
