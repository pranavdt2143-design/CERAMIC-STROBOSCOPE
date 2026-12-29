import { GAME_STATES } from '../core/config.js';
import { pointInRect } from '../world/collision.js';

/**
 * Renders the kiln HUD (level info, lives, gear status, progress bar,
 * pause/restart buttons) and the interactive pause menu overlay.
 */
export class HUD {
  constructor(width, height) {
    this.width = width;
    this.height = height;

    // Top-right HUD control buttons
    this.pauseBtn = { x: width - 196, y: 16, w: 84, h: 34, label: 'Pause' };
    this.restartBtn = { x: width - 102, y: 16, w: 86, h: 34, label: 'Restart' };

    // Pause menu buttons
    const cx = width / 2;
    const cy = height / 2;
    this.menuButtons = {
      resume: { x: cx - 110, y: cy - 10, w: 220, h: 46, label: 'Resume (P)' },
      restart: { x: cx - 110, y: cy + 48, w: 220, h: 46, label: 'Restart (R)' },
      menu: { x: cx - 110, y: cy + 106, w: 220, h: 46, label: 'Main Menu (M)' },
    };
  }

  /**
   * Handles pointer click against HUD / pause menu buttons.
   * Returns 'pause' | 'resume' | 'restart' | 'menu' | null.
   */
  handleClick(px, py, gameState) {
    if (gameState === GAME_STATES.PAUSED) {
      if (pointInRect(px, py, this.menuButtons.resume)) return 'resume';
      if (pointInRect(px, py, this.menuButtons.restart)) return 'restart';
      if (pointInRect(px, py, this.menuButtons.menu)) return 'menu';
      return null;
    }

    if (gameState === GAME_STATES.GAME_OVER || gameState === 'VICTORY') {
      if (pointInRect(px, py, this.menuButtons.restart)) return 'restart';
      if (pointInRect(px, py, this.menuButtons.menu)) return 'menu';
      return null;
    }

    if (pointInRect(px, py, this.pauseBtn)) return 'pause';
    if (pointInRect(px, py, this.restartBtn)) return 'restart';
    return null;
  }

  render(ctx, data) {
    const {
      level,
      chamberName,
      lives,
      maxLives,
      temperature,
      damperOpen,
      loadedClay,
      firedWare,
      collectedWare,
      goalWare,
      gear,
      fps,
      toast,
      gameState,
    } = data;

    // --- Top-left: Level info, Lives & Telemetry ---
    ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
    ctx.fillRect(16, 14, 330, 102);
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(16, 14, 330, 102);

    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillStyle = '#f8fafc';
    ctx.font = '700 16px system-ui, sans-serif';
    ctx.fillText(`Level ${level}  •  ${chamberName}`, 28, 22);

    // Lives (hearts)
    ctx.font = '600 14px system-ui, sans-serif';
    ctx.fillStyle = '#cbd5e1';
    ctx.fillText('Lives:', 28, 48);
    for (let i = 0; i < maxLives; i++) {
      const hx = 80 + i * 24;
      const hy = 55;
      ctx.fillStyle = i < lives ? '#ef4444' : '#334155';
      ctx.beginPath();
      ctx.arc(hx - 4, hy, 5, 0, Math.PI * 2);
      ctx.arc(hx + 4, hy, 5, 0, Math.PI * 2);
      ctx.moveTo(hx - 9, hy + 2);
      ctx.lineTo(hx, hy + 11);
      ctx.lineTo(hx + 9, hy + 2);
      ctx.fill();
    }

    ctx.fillStyle = '#fdba74';
    ctx.font = '600 14px system-ui, sans-serif';
    ctx.fillText(
      `Temp: ${Math.round(temperature)}°C  •  Damper: ${damperOpen ? 'Open' : 'Closed'}`,
      28,
      74
    );

    ctx.fillStyle = '#cbd5e1';
    ctx.font = '500 13px system-ui, sans-serif';
    ctx.fillText(
      `Clay: ${loadedClay}  •  Ready: ${firedWare}  •  Collected: ${collectedWare}/${goalWare}`,
      28,
      94
    );

    // --- Top-center: Progress bar ---
    const barW = 280;
    const barH = 14;
    const bx = this.width / 2 - barW / 2;
    const by = 22;
    const ratio = Math.min(1, goalWare > 0 ? collectedWare / goalWare : 0);

    ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
    ctx.fillRect(bx - 12, 12, barW + 24, 42);
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.3)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(bx - 12, 12, barW + 24, 42);

    ctx.fillStyle = '#1e293b';
    ctx.fillRect(bx, by, barW, barH);
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(bx, by, barW * ratio, barH);
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 1;
    ctx.strokeRect(bx, by, barW, barH);

    ctx.fillStyle = '#e2e8f0';
    ctx.font = '600 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText(`Kiln Progress: ${Math.round(ratio * 100)}%`, this.width / 2, by + 18);

    // --- Top-right: Pause / Restart buttons & FPS ---
    this._drawButton(ctx, this.pauseBtn, gameState === GAME_STATES.PAUSED ? 'Resume' : 'Pause');
    this._drawButton(ctx, this.restartBtn, 'Restart');

    ctx.textAlign = 'right';
    ctx.textBaseline = 'top';
    ctx.fillStyle = '#94a3b8';
    ctx.font = '500 13px system-ui, sans-serif';
    ctx.fillText(`FPS: ${fps}`, this.width - 18, 56);

    // --- Bottom-left: Gear status slots ---
    const gx = 16;
    const gy = this.height - 62;
    gear.forEach((item, i) => {
      const x = gx + i * 116;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
      ctx.fillRect(x, gy, 108, 44);
      ctx.strokeStyle = item.active ? '#f59e0b' : 'rgba(148, 163, 184, 0.3)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(x, gy, 108, 44);

      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillStyle = item.active ? '#fef08a' : '#94a3b8';
      ctx.font = '600 12px system-ui, sans-serif';
      ctx.fillText(item.name, x + 8, gy + 8);
      ctx.fillStyle = item.active ? '#34d399' : '#64748b';
      ctx.font = '500 11px system-ui, sans-serif';
      ctx.fillText(item.status, x + 8, gy + 24);
    });

    // --- Toast notification ---
    if (toast && toast.timer > 0) {
      ctx.font = '600 15px system-ui, sans-serif';
      const tw = ctx.measureText(toast.text).width + 32;
      const tx = this.width / 2 - tw / 2;
      const ty = 64;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
      ctx.fillRect(tx, ty, tw, 34);
      ctx.strokeStyle = '#fb923c';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(tx, ty, tw, 34);
      ctx.fillStyle = '#ffedd5';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(toast.text, this.width / 2, ty + 17);
    }

    // --- Bottom controls hint ---
    ctx.textAlign = 'right';
    ctx.textBaseline = 'bottom';
    ctx.fillStyle = 'rgba(226, 232, 240, 0.78)';
    ctx.font = '500 13px system-ui, sans-serif';
    ctx.fillText(
      'Move: WASD / Arrows / Click  •  Sprint: Shift  •  Interact: E / Space / Click  •  P: Pause  •  R: Restart',
      this.width - 16,
      this.height - 14
    );

    // --- Pause menu overlay ---
    if (gameState === GAME_STATES.PAUSED) {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
      ctx.fillRect(0, 0, this.width, this.height);

      ctx.fillStyle = '#f8fafc';
      ctx.font = '700 50px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('PAUSED', this.width / 2, this.height / 2 - 64);

      this._drawButton(ctx, this.menuButtons.resume, this.menuButtons.resume.label, true);
      this._drawButton(ctx, this.menuButtons.restart, this.menuButtons.restart.label, true);
      this._drawButton(ctx, this.menuButtons.menu, this.menuButtons.menu.label, true);
    }

    // --- Victory / Defeat overlays ---
    if (gameState === 'VICTORY' || gameState === GAME_STATES.GAME_OVER) {
      const isWin = gameState === 'VICTORY';
      ctx.fillStyle = isWin ? 'rgba(12, 24, 38, 0.84)' : 'rgba(28, 10, 14, 0.84)';
      ctx.fillRect(0, 0, this.width, this.height);

      ctx.fillStyle = isWin ? '#fef08a' : '#fca5a5';
      ctx.font = '700 54px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(
        isWin ? 'KILN MASTERED!' : 'DEFEATED',
        this.width / 2,
        this.height / 2 - 86
      );

      ctx.fillStyle = '#e2e8f0';
      ctx.font = '500 20px system-ui, sans-serif';
      ctx.fillText(
        `Level Reached: ${level}/5  •  Collected: ${collectedWare}/${goalWare}`,
        this.width / 2,
        this.height / 2 - 30
      );

      this._drawButton(ctx, this.menuButtons.restart, 'Play Again (R)', true);
      this._drawButton(ctx, this.menuButtons.menu, 'Main Menu (M)', true);
    }
  }

  _drawButton(ctx, btn, label, large = false) {
    ctx.fillStyle = 'rgba(30, 41, 59, 0.92)';
    ctx.fillRect(btn.x, btn.y, btn.w, btn.h);
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.6)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(btn.x, btn.y, btn.w, btn.h);

    ctx.fillStyle = '#f8fafc';
    ctx.font = large ? '600 17px system-ui, sans-serif' : '600 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, btn.x + btn.w / 2, btn.y + btn.h / 2);
  }
}
