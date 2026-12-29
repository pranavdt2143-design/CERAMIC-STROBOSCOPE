import { BaseScene } from './BaseScene.js';
import { GAME_STATES } from '../core/config.js';
import { Player } from '../entities/Player.js';
import { createKilnChambers } from '../world/KilnChamber.js';
import {
  renderKilnFloor,
  renderKilnWalls,
  renderPotteryProps,
  renderInteractables,
  renderKilnLighting,
} from '../world/KilnRenderer.js';
import {
  resolveCircleAABB,
  pointInRect,
  distancePointToRect,
} from '../world/collision.js';

const INTERACT_RANGE = 78;

/**
 * Main gameplay scene inside the connected kiln chambers.
 * Demonstrates keyboard + mouse movement, physics, circle-vs-AABB collision,
 * procedural animations, and station/door interaction handling.
 */
export class PlayScene extends BaseScene {
  constructor(engine) {
    super(engine);
    this.chambers = createKilnChambers(engine.width, engine.height);
    this.currentChamber = this.chambers.firing;
    this.player = new Player(
      this.currentChamber.spawn.x,
      this.currentChamber.spawn.y
    );

    // Kiln simulation state
    this.temperature = 620; // °C
    this.damperOpen = false;
    this.loadedClay = 0;
    this.firedWare = 0;
    this.collectedWare = 0;

    // Interaction state
    this.activeInteractable = null;
    this.hoveredInteractable = null;
    this.pendingInteractable = null;
    this.toast = { text: '', timer: 0 };

    // Ambient embers / steam particles
    this.ambientParticles = [];
    this.glowTime = 0;
  }

  onEnter() {
    this.engine.state.resetSession();
    this.engine.state.setState(GAME_STATES.PLAYING);
    this.currentChamber = this.chambers.firing;
    this.player.setPosition(
      this.currentChamber.spawn.x,
      this.currentChamber.spawn.y
    );
    this.activeInteractable = null;
    this.pendingInteractable = null;
    this.showToast('Entered Main Firing Chamber', 2.2);
  }

  showToast(text, duration = 2.0) {
    this.toast.text = text;
    this.toast.timer = duration;
  }

  update(dt) {
    const { input, state, scenes } = this.engine;

    if (input.isPressed('KeyP') || input.isPressed('Escape')) {
      state.setState(
        state.is(GAME_STATES.PAUSED) ? GAME_STATES.PLAYING : GAME_STATES.PAUSED
      );
    }

    if (input.isPressed('KeyM')) {
      scenes.switchTo('menu');
      return;
    }

    if (!state.is(GAME_STATES.PLAYING)) return;

    this.glowTime += dt;
    if (this.toast.timer > 0) {
      this.toast.timer = Math.max(0, this.toast.timer - dt);
    }

    // Passive kiln temperature drift
    const coolingRate = this.damperOpen ? 18 : 6;
    const minTemp = this.currentChamber.id === 'firing' ? 350 : 120;
    this.temperature = Math.max(minTemp, this.temperature - coolingRate * dt);

    // Update hover & nearest interactable
    this._updateInteractables();

    // Keyboard interaction
    if (
      (input.isPressed('KeyE') || input.isPressed('Space')) &&
      this.activeInteractable
    ) {
      this._interactWith(this.activeInteractable);
    }

    // Mouse click: interact with clicked station (or walk to it), else click-to-move
    if (input.pointer.justPressed && input.pointer.button === 0) {
      if (this.hoveredInteractable) {
        const dist = distancePointToRect(
          this.player.x,
          this.player.y,
          this.hoveredInteractable
        );
        if (dist <= INTERACT_RANGE) {
          this.pendingInteractable = null;
          this._interactWith(this.hoveredInteractable);
        } else {
          // Walk toward the clicked station and interact upon arrival
          this.pendingInteractable = this.hoveredInteractable;
          this.player.setMoveTarget(
            this.hoveredInteractable.x + this.hoveredInteractable.w / 2,
            this.hoveredInteractable.y + this.hoveredInteractable.h / 2
          );
        }
      } else {
        this.pendingInteractable = null;
        this.player.setMoveTarget(input.pointer.x, input.pointer.y);
      }
    }

    // Auto-trigger pending click-to-interact when close enough
    if (this.pendingInteractable) {
      const dist = distancePointToRect(
        this.player.x,
        this.player.y,
        this.pendingInteractable
      );
      if (dist <= INTERACT_RANGE) {
        const target = this.pendingInteractable;
        this.pendingInteractable = null;
        this.player.clearMoveTarget();
        this._interactWith(target);
      }
    }

    // Spawn ambient ember / steam particles
    this._updateAmbientParticles(dt);
  }

  fixedUpdate(dt) {
    if (!this.engine.state.is(GAME_STATES.PLAYING)) return;

    this.player.fixedUpdate(dt, this.engine.input);

    // Resolve collisions against chamber walls & pillars
    for (const wall of this.currentChamber.walls) {
      if (resolveCircleAABB(this.player, wall)) {
        this._dampVelocityIntoWall();
      }
    }

    // Resolve collisions against solid interactable stations
    for (const item of this.currentChamber.interactables) {
      if (item.solid) {
        resolveCircleAABB(this.player, item);
      }
    }

    // Resolve collisions against solid pottery props
    for (const pot of this.currentChamber.pottery ?? []) {
      if (!pot.solid) continue;
      const dx = this.player.x - pot.x;
      const dy = this.player.y - pot.y;
      const dist = Math.hypot(dx, dy);
      const minDist = this.player.radius + pot.r;
      if (dist < minDist && dist > 1e-6) {
        const overlap = minDist - dist;
        this.player.x += (dx / dist) * overlap;
        this.player.y += (dy / dist) * overlap;
      }
    }

    // Clamp inside virtual canvas as a safety net
    const r = this.player.radius;
    this.player.x = Math.max(r, Math.min(this.engine.width - r, this.player.x));
    this.player.y = Math.max(r, Math.min(this.engine.height - r, this.player.y));
  }

  _dampVelocityIntoWall() {
    this.player.vx *= 0.85;
    this.player.vy *= 0.85;
  }

  _updateInteractables() {
    const px = this.player.x;
    const py = this.player.y;
    const mx = this.engine.input.pointer.x;
    const my = this.engine.input.pointer.y;

    let closest = null;
    let closestDist = INTERACT_RANGE;
    let hovered = null;

    for (const item of this.currentChamber.interactables) {
      const dist = distancePointToRect(px, py, item);
      if (dist <= closestDist) {
        closestDist = dist;
        closest = item;
      }
      if (pointInRect(mx, my, item)) {
        hovered = item;
      }
    }

    this.activeInteractable = closest;
    this.hoveredInteractable = hovered;
  }

  _interactWith(item) {
    this.player.triggerInteractAnimation();

    switch (item.type) {
      case 'firebox':
        this.temperature = Math.min(1300, this.temperature + 120);
        this.showToast(`Stoked the firebox! (${Math.round(this.temperature)}°C)`);
        this._spawnBurst(item.x + item.w, item.y + item.h / 2, '#fb923c', 12);
        break;

      case 'valve':
        this.damperOpen = !this.damperOpen;
        this.showToast(
          this.damperOpen ? 'Draft damper OPENED (cooling faster)' : 'Draft damper CLOSED (retaining heat)'
        );
        break;

      case 'rack':
        if (this.temperature >= 850 && this.loadedClay > 0) {
          this.firedWare += this.loadedClay;
          this.showToast(`Fired ${this.loadedClay} clay ware! Collect in Cooling Chamber.`);
          this.loadedClay = 0;
        } else {
          this.loadedClay += 1;
          this.showToast(
            this.temperature >= 850
              ? `Loaded clay (${this.loadedClay}). Interact again to fire!`
              : `Loaded clay (${this.loadedClay}). Heat kiln to 850°C+ to fire.`
          );
        }
        break;

      case 'gauge':
        this.showToast(`Pyrometer: ${Math.round(this.temperature)}°C • Damper: ${this.damperOpen ? 'Open' : 'Closed'}`);
        break;

      case 'vent':
        this.temperature = Math.max(120, this.temperature - 140);
        this.showToast(`Released heat! (${Math.round(this.temperature)}°C)`);
        this._spawnBurst(item.x + item.w / 2, item.y + item.h, '#bae6fd', 12);
        break;

      case 'shelf':
        if (this.firedWare > 0) {
          const count = this.firedWare;
          this.collectedWare += count;
          this.firedWare = 0;
          this.engine.state.set('score', this.collectedWare);
          this.showToast(`Collected ${count} finished pot(s)! Total: ${this.collectedWare}`);
        } else {
          this.showToast('No fired ware ready. Fire clay in the Firing Chamber.');
        }
        break;

      case 'basin':
        this.showToast('Splash! Steam cools the air.');
        this._spawnBurst(item.x + item.w / 2, item.y + item.h / 2, '#e0f2fe', 14);
        break;

      case 'door':
        this.currentChamber = this.chambers[item.targetChamber];
        this.player.setPosition(item.targetSpawn.x, item.targetSpawn.y);
        this.pendingInteractable = null;
        this.activeInteractable = null;
        this.showToast(`Entered ${this.currentChamber.name}`);
        break;
    }
  }

  _spawnBurst(x, y, color, count) {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 40 + Math.random() * 110;
      this.ambientParticles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 20,
        r: 3 + Math.random() * 4,
        color,
        life: 0.6 + Math.random() * 0.4,
        maxLife: 1.0,
      });
    }
  }

  _updateAmbientParticles(dt) {
    if (this.currentChamber.id === 'firing' && Math.random() < 0.25) {
      const fb = this.currentChamber.interactables.find((i) => i.type === 'firebox');
      if (fb) {
        this.ambientParticles.push({
          x: fb.x + fb.w - 4 + (Math.random() - 0.5) * 16,
          y: fb.y + 20 + Math.random() * (fb.h - 40),
          vx: 15 + Math.random() * 35,
          vy: -25 - Math.random() * 40,
          r: 2 + Math.random() * 2.5,
          color: Math.random() > 0.4 ? '#fb923c' : '#fde047',
          life: 0.8 + Math.random() * 0.6,
          maxLife: 1.4,
        });
      }
    }

    for (let i = this.ambientParticles.length - 1; i >= 0; i--) {
      const p = this.ambientParticles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      if (p.life <= 0) this.ambientParticles.splice(i, 1);
    }
  }

  render(ctx) {
    const { width, height, state, loop } = this.engine;
    const ch = this.currentChamber;

    // Environment layers
    renderKilnFloor(ctx, ch, width, height);
    renderKilnWalls(ctx, ch);
    renderPotteryProps(ctx, ch);
    renderInteractables(ctx, ch, {
      activeItem: this.activeInteractable,
      hoveredItem: this.hoveredInteractable,
      temperature: this.temperature,
      glowTime: this.glowTime,
      loadedClay: this.loadedClay,
      firedWare: this.firedWare,
    });

    // Ambient particles
    for (const p of this.ambientParticles) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Player
    this.player.render(ctx);

    // Dynamic lighting & vignette
    renderKilnLighting(ctx, ch, width, height, this.glowTime);

    // Floating interaction prompt over active station
    if (this.activeInteractable) {
      const it = this.activeInteractable;
      const cx = it.x + it.w / 2;
      const cy = it.y - 22;
      const prompt = `[E] / Click: ${it.action}`;
      ctx.font = '600 14px system-ui, sans-serif';
      const tw = ctx.measureText(prompt).width + 18;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
      ctx.fillRect(cx - tw / 2, cy - 13, tw, 26);
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(cx - tw / 2, cy - 13, tw, 26);
      ctx.fillStyle = '#fef08a';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(prompt, cx, cy);
    }

    // HUD
    this._renderHUD(ctx, width, height, loop, state);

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

  _renderHUD(ctx, width, height, loop) {
    // Top-left chamber & telemetry bar
    ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
    ctx.fillRect(16, 14, 340, 82);
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.3)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(16, 14, 340, 82);

    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillStyle = '#f8fafc';
    ctx.font = '700 17px system-ui, sans-serif';
    ctx.fillText(this.currentChamber.name, 28, 22);

    ctx.fillStyle = '#fdba74';
    ctx.font = '600 15px system-ui, sans-serif';
    ctx.fillText(
      `Temp: ${Math.round(this.temperature)}°C  •  Damper: ${this.damperOpen ? 'Open' : 'Closed'}`,
      28,
      46
    );

    ctx.fillStyle = '#cbd5e1';
    ctx.font = '500 14px system-ui, sans-serif';
    ctx.fillText(
      `Clay: ${this.loadedClay}  •  Ready: ${this.firedWare}  •  Collected: ${this.collectedWare}`,
      28,
      68
    );

    // Top-right FPS
    ctx.textAlign = 'right';
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '500 15px system-ui, sans-serif';
    ctx.fillText(`FPS: ${loop.fps}`, width - 24, 22);

    // Toast notification
    if (this.toast.timer > 0) {
      ctx.font = '600 16px system-ui, sans-serif';
      const tw = ctx.measureText(this.toast.text).width + 32;
      const tx = width / 2 - tw / 2;
      const ty = 20;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
      ctx.fillRect(tx, ty, tw, 36);
      ctx.strokeStyle = '#fb923c';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(tx, ty, tw, 36);
      ctx.fillStyle = '#ffedd5';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(this.toast.text, width / 2, ty + 18);
    }

    // Bottom controls hint
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.fillStyle = 'rgba(226, 232, 240, 0.85)';
    ctx.font = '500 14px system-ui, sans-serif';
    ctx.fillText(
      'Move: WASD / Arrows / Click  •  Sprint: Shift  •  Interact: E / Space / Click  •  Pause: P / Esc  •  Menu: M',
      width / 2,
      height - 14
    );
  }
}
