import { BaseScene } from './BaseScene.js';
import { GAME_STATES } from '../core/config.js';

/**
 * Initial loading scene. Loads the asset manifest and transitions to the menu scene.
 */
export class BootScene extends BaseScene {
  constructor(engine, manifest = {}) {
    super(engine);
    this.manifest = manifest;
    this.progress = 0;
    this.error = null;
  }

  onEnter() {
    this.engine.state.setState(GAME_STATES.LOADING);
    this.progress = 0;
    this.error = null;

    this.engine.assets
      .loadManifest(this.manifest, (progress) => {
        this.progress = progress;
      })
      .then(() => {
        this.engine.scenes.switchTo('menu');
      })
      .catch((err) => {
        this.error = err.message;
        console.error('[BootScene] Asset loading failed:', err);
      });
  }

  render(ctx) {
    const { width, height } = this.engine;
    const barWidth = 420;
    const barHeight = 16;
    const x = (width - barWidth) / 2;
    const y = height / 2;

    ctx.fillStyle = '#e2e8f0';
    ctx.font = '600 28px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(this.error ? 'Failed to load assets' : 'Loading...', width / 2, y - 48);

    ctx.fillStyle = '#1e293b';
    ctx.fillRect(x, y, barWidth, barHeight);

    ctx.fillStyle = this.error ? '#ef4444' : '#38bdf8';
    ctx.fillRect(x, y, barWidth * this.progress, barHeight);

    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 2;
    ctx.strokeRect(x, y, barWidth, barHeight);

    if (this.error) {
      ctx.fillStyle = '#fca5a5';
      ctx.font = '400 16px system-ui, sans-serif';
      ctx.fillText(this.error, width / 2, y + 48);
    }
  }
}
