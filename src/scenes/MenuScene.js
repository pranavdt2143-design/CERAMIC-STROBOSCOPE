import { BaseScene } from './BaseScene.js';
import { GAME_STATES } from '../core/config.js';

/**
 * Title / main menu scene.
 */
export class MenuScene extends BaseScene {
  constructor(engine) {
    super(engine);
    this.pulse = 0;
  }

  onEnter() {
    this.engine.state.setState(GAME_STATES.MENU);
    this.pulse = 0;
  }

  update(dt) {
    this.pulse += dt * 3;
    const { input, scenes } = this.engine;

    if (
      input.isPressed('Enter') ||
      input.isPressed('Space') ||
      input.pointer.justPressed
    ) {
      scenes.switchTo('play');
    }
  }

  render(ctx) {
    const { width, height } = this.engine;

    // Subtle background grid
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.08)';
    ctx.lineWidth = 1;
    const step = 64;
    ctx.beginPath();
    for (let x = 0; x <= width; x += step) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
    }
    for (let y = 0; y <= height; y += step) {
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
    }
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    ctx.fillStyle = '#f8fafc';
    ctx.font = '700 64px system-ui, sans-serif';
    ctx.fillText('2D CANVAS ENGINE', width / 2, height * 0.38);

    ctx.fillStyle = '#94a3b8';
    ctx.font = '400 22px system-ui, sans-serif';
    ctx.fillText(
      `Virtual ${width}x${height} • Responsive • Fixed-Timestep Loop`,
      width / 2,
      height * 0.48
    );

    const alpha = 0.55 + 0.45 * Math.sin(this.pulse);
    ctx.fillStyle = `rgba(56, 189, 248, ${alpha.toFixed(3)})`;
    ctx.font = '600 26px system-ui, sans-serif';
    ctx.fillText('Press Enter, Space, or Click to Start', width / 2, height * 0.65);
  }
}
