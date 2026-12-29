import { BaseScene } from './BaseScene.js';
import { GAME_STATES } from '../core/config.js';

/**
 * Minimal playable sandbox scene demonstrating input, fixed-timestep movement,
 * pause state toggling, and HUD rendering.
 */
export class PlayScene extends BaseScene {
  constructor(engine) {
    super(engine);
    this.player = {
      x: engine.width / 2,
      y: engine.height / 2,
      radius: 26,
      speed: 360,
    };
  }

  onEnter() {
    this.engine.state.resetSession();
    this.engine.state.setState(GAME_STATES.PLAYING);
    this.player.x = this.engine.width / 2;
    this.player.y = this.engine.height / 2;
  }

  update(_dt) {
    const { input, state, scenes } = this.engine;

    if (input.isPressed('KeyP') || input.isPressed('Escape')) {
      state.setState(
        state.is(GAME_STATES.PAUSED) ? GAME_STATES.PLAYING : GAME_STATES.PAUSED
      );
    }

    if (input.isPressed('KeyM')) {
      scenes.switchTo('menu');
    }
  }

  fixedUpdate(dt) {
    if (!this.engine.state.is(GAME_STATES.PLAYING)) return;

    const { input, width, height } = this.engine;
    let dx = 0;
    let dy = 0;

    if (input.isDown('ArrowLeft') || input.isDown('KeyA')) dx -= 1;
    if (input.isDown('ArrowRight') || input.isDown('KeyD')) dx += 1;
    if (input.isDown('ArrowUp') || input.isDown('KeyW')) dy -= 1;
    if (input.isDown('ArrowDown') || input.isDown('KeyS')) dy += 1;

    if (dx !== 0 || dy !== 0) {
      const len = Math.hypot(dx, dy);
      dx /= len;
      dy /= len;
      this.player.x += dx * this.player.speed * dt;
      this.player.y += dy * this.player.speed * dt;
    }

    const r = this.player.radius;
    this.player.x = Math.max(r, Math.min(width - r, this.player.x));
    this.player.y = Math.max(r, Math.min(height - r, this.player.y));
  }

  render(ctx) {
    const { width, height, state, loop } = this.engine;

    // Grid background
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

    // Player placeholder
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.arc(this.player.x, this.player.y, this.player.radius, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#e0f2fe';
    ctx.lineWidth = 3;
    ctx.stroke();

    // HUD
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '500 18px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(`FPS: ${loop.fps}`, 24, 20);
    ctx.fillText(`State: ${state.current}`, 24, 46);
    ctx.fillText('Move: WASD / Arrows  •  Pause: P / Esc  •  Menu: M', 24, height - 40);

    // Pause overlay
    if (state.is(GAME_STATES.PAUSED)) {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.65)';
      ctx.fillRect(0, 0, width, height);

      ctx.fillStyle = '#f8fafc';
      ctx.font = '700 52px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('PAUSED', width / 2, height / 2);

      ctx.fillStyle = '#94a3b8';
      ctx.font = '400 22px system-ui, sans-serif';
      ctx.fillText('Press P or Esc to resume', width / 2, height / 2 + 52);
    }
  }
}
