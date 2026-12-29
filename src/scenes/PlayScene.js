import { BaseScene } from './BaseScene.js';
import { GAME_STATES } from '../core/config.js';
import { Camera } from '../core/Camera.js';
import { Player } from '../entities/Player.js';
import { HUD } from '../ui/HUD.js';
import { StroboscopeSystem } from '../systems/StroboscopeSystem.js';
import { ShutterDisc } from '../systems/ShutterDisc.js';
import { SpinningGearSystem } from '../systems/SpinningGearSystem.js';
import { BoardingPlatformSystem } from '../systems/BoardingPlatformSystem.js';
import { ThermalCrackSystem } from '../systems/ThermalCrackSystem.js';
import { ShadowHazardSystem } from '../systems/ShadowHazardSystem.js';
import { EffectsSystem } from '../systems/EffectsSystem.js';
import { AudioManager } from '../managers/AudioManager.js';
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
 * Integrates smooth Camera movement, HUD, keyboard + mouse controls,
 * physics, collision detection, animations, and station interactions.
 */
export class PlayScene extends BaseScene {
  constructor(engine) {
    super(engine);
    this.chambers = createKilnChambers(engine.width, engine.height);
    this.currentChamber = this.chambers.tutorial;
    this.player = new Player(
      this.currentChamber.spawn.x,
      this.currentChamber.spawn.y
    );

    this.camera = new Camera(engine.width, engine.height, {
      worldWidth: engine.width,
      worldHeight: engine.height,
      zoom: 1.12,
      smoothing: 8,
      lookAhead: 0.08,
    });
    this.hud = new HUD(engine.width, engine.height);
    this.stroboscope = new StroboscopeSystem(engine.events);
    this.shutterDisc = new ShutterDisc(engine.events);
    this.gears = new SpinningGearSystem(engine.events);
    this.platforms = new BoardingPlatformSystem();
    this.cracks = new ThermalCrackSystem(engine.width, engine.height, engine.events);
    this.shadow = new ShadowHazardSystem(3.5, engine.events);
    this.effects = new EffectsSystem(engine.width, engine.height, engine.events);
    this.audio = new AudioManager(engine.events);

    // Level & gameplay state
    this.level = 1;
    this.maxLives = 3;
    this.lives = 3;
    this.goalWare = 3;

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

    // Level transition fade & progression tracking
    this.fadeAlpha = 0;
    this.visitedChambers = new Set(['tutorial']);
  }

  onEnter() {
    this.audio.startMusic();
    this.restart();
  }

  onExit() {
    this.audio.stopMusic();
  }

  restart() {
    this.engine.state.resetSession();
    this.engine.state.setState(GAME_STATES.PLAYING);
    this.currentChamber = this.chambers.tutorial;
    this.player.setPosition(
      this.currentChamber.spawn.x,
      this.currentChamber.spawn.y
    );
    this.camera.snapTo(this.player.x, this.player.y);

    this.level = 1;
    this.lives = this.maxLives;
    this.temperature = 620;
    this.damperOpen = false;
    this.loadedClay = 0;
    this.firedWare = 0;
    this.collectedWare = 0;
    this.activeInteractable = null;
    this.hoveredInteractable = null;
    this.pendingInteractable = null;
    this.ambientParticles = [];
    this.stroboscope.reset();
    this.shutterDisc.reset();
    this.gears.reset();
    this.platforms.reset();
    this.cracks.reset();
    this.shadow.reset();
    this.effects.reset();
    this.fadeAlpha = 0.75;
    this.visitedChambers = new Set(['tutorial']);
    this.showToast('Welcome to the Kiln Entry Chamber (Safe Tutorial)', 2.8);
  }

  showToast(text, duration = 2.0) {
    this.toast.text = text;
    this.toast.timer = duration;
  }

  _worldPointer() {
    const p = this.engine.input.pointer;
    return this.camera.screenToWorld(p.x, p.y);
  }

  update(dt) {
    const { input, state, scenes } = this.engine;

    // Handle HUD / pause menu button clicks in screen space
    if (input.pointer.justPressed && input.pointer.button === 0) {
      const action = this.hud.handleClick(
        input.pointer.x,
        input.pointer.y,
        state.current
      );
      if (action === 'pause') {
        this.audio.playUIPause();
        state.setState(GAME_STATES.PAUSED);
        return;
      }
      if (action === 'resume') {
        this.audio.playUIClick();
        state.setState(GAME_STATES.PLAYING);
        return;
      }
      if (action === 'restart') {
        this.audio.playUIClick();
        this.restart();
        return;
      }
      if (action === 'menu') {
        this.audio.playUIClick();
        scenes.switchTo('menu');
        return;
      }
    }

    if (input.isPressed('KeyN')) {
      const muted = this.audio.toggleMute();
      this.showToast(muted ? 'Audio muted' : 'Audio unmuted');
    }

    if (input.isPressed('KeyP') || input.isPressed('Escape')) {
      this.audio.playUIPause();
      state.setState(
        state.is(GAME_STATES.PAUSED) ? GAME_STATES.PLAYING : GAME_STATES.PAUSED
      );
    }

    if (input.isPressed('KeyR')) {
      this.restart();
      return;
    }

    if (input.isPressed('KeyM')) {
      scenes.switchTo('menu');
      return;
    }

    if (!state.is(GAME_STATES.PLAYING)) return;

    this.glowTime += dt;
    if (this.fadeAlpha > 0) {
      this.fadeAlpha = Math.max(0, this.fadeAlpha - dt * 1.8);
    }
    if (this.toast.timer > 0) {
      this.toast.timer = Math.max(0, this.toast.timer - dt);
    }

    // Passive kiln temperature drift
    const coolingRate = this.damperOpen ? 18 : 6;
    const minTemp = this.currentChamber.id === 'firing' ? 350 : 120;
    this.temperature = Math.max(minTemp, this.temperature - coolingRate * dt);

    const wp = this._worldPointer();

    // Update smooth follow camera with subtle mouse look-ahead
    this.camera.update(dt, this.player.x, this.player.y, wp.x, wp.y);

    // Update hover & nearest interactable
    this._updateInteractables(wp);

    // Keyboard interaction
    if (
      (input.isPressed('KeyE') || input.isPressed('Space')) &&
      this.activeInteractable
    ) {
      this._interactWith(this.activeInteractable);
    }

    // Launch aimed shutter disc (F or right-click)
    if (
      input.isPressed('KeyF') ||
      (input.pointer.justPressed && input.pointer.button === 2)
    ) {
      if (this.shutterDisc.launch(this.player.x, this.player.y, wp.x, wp.y)) {
        this.player.triggerInteractAnimation();
        this.camera.shake(3, 0.08);
      }
    }

    this.shutterDisc.update(
      dt,
      this.currentChamber,
      this.stroboscope,
      (hitType, hx, hy, activated) => {
        if (hitType === 'bounce') {
          this.camera.shake(2.5, 0.06);
        } else if (hitType === 'assembly') {
          this.camera.shake(7, 0.18);
          const gearResult = this.gears.handleFlash(
            hx,
            hy,
            240,
            this.currentChamber.id
          );
          if (gearResult.frozen.length > 0) {
            this.showToast(
              `Synced flash! Froze ${gearResult.frozen.length} gear(s)!`
            );
          } else if (activated?.length > 0) {
            this.showToast(`Glaze stroboscope activated! (${activated.length})`);
          } else if (gearResult.missed.length > 0) {
            this.showToast('Off-sync flash! Time it with the top marker.');
          } else {
            this.showToast('Shutter disc struck glaze assembly!');
          }
        }
      }
    );

    // Check active shutter disc pulse near gears
    if (this.shutterDisc.active && this.shutterDisc.pulseTimer > 0.12) {
      const res = this.gears.handleFlash(
        this.shutterDisc.x,
        this.shutterDisc.y,
        90,
        this.currentChamber.id
      );
      if (res.frozen.length > 0) {
        this.camera.shake(5, 0.14);
        this.showToast(`Synced flash! Froze ${res.frozen.length} gear(s)!`);
      }
    }

    this.gears.update(dt, this.currentChamber.id);
    this.platforms.update(dt, this.currentChamber.id, this.gears);
    this.stroboscope.update(dt, this.currentChamber.id);
    this.effects.update(dt, this.currentChamber.id);

    // Skip major hazards in the safe tutorial chamber
    if (this.currentChamber.id !== 'tutorial') {
      const effectiveTemp =
        this.currentChamber.id === 'crucible'
          ? 1300
          : this.currentChamber.id === 'vault'
          ? 1200
          : this.currentChamber.id === 'cooling'
          ? Math.max(this.temperature, 950)
          : this.temperature;
      this.shadow.delay =
        this.currentChamber.id === 'crucible'
          ? 2.0
          : this.currentChamber.id === 'vault'
          ? 2.3
          : this.currentChamber.id === 'cooling'
          ? 2.7
          : 3.5;

      if (
        this.cracks.update(
          dt,
          this.currentChamber.id,
          effectiveTemp,
          this.player
        )
      ) {
        this.lives = Math.max(0, this.lives - 1);
        this.camera.shake(10, 0.25);
        if (this.lives <= 0) {
          this.audio.playDefeat();
          this.engine.state.setState(GAME_STATES.GAME_OVER);
          return;
        } else {
          this.audio.playDamage();
          this.showToast(`Thermal crack burn! Lives left: ${this.lives}`);
        }
      }

      if (this.shadow.update(dt, this.player, this.currentChamber.id)) {
        this.lives = Math.max(0, this.lives - 1);
        this.camera.shake(10, 0.25);
        if (this.lives <= 0) {
          this.audio.playDefeat();
          this.engine.state.setState(GAME_STATES.GAME_OVER);
          return;
        } else {
          this.showToast(`Shadow struck you! Lives left: ${this.lives}`);
        }
      }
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
          this.pendingInteractable = this.hoveredInteractable;
          this.player.setMoveTarget(
            this.hoveredInteractable.x + this.hoveredInteractable.w / 2,
            this.hoveredInteractable.y + this.hoveredInteractable.h / 2
          );
        }
      } else {
        this.pendingInteractable = null;
        this.player.setMoveTarget(wp.x, wp.y);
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

    this._updateAmbientParticles(dt);
  }

  fixedUpdate(dt) {
    if (!this.engine.state.is(GAME_STATES.PLAYING)) return;

    const wp = this._worldPointer();
    const wrappedInput = {
      isDown: (code) => this.engine.input.isDown(code),
      pointer: { ...this.engine.input.pointer, x: wp.x, y: wp.y },
    };

    this.player.fixedUpdate(dt, wrappedInput);

    // Resolve collisions against chamber walls & pillars
    for (const wall of this.currentChamber.walls) {
      if (resolveCircleAABB(this.player, wall)) {
        this.player.vx *= 0.85;
        this.player.vy *= 0.85;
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

    const r = this.player.radius;
    this.player.x = Math.max(r, Math.min(this.engine.width - r, this.player.x));
    this.player.y = Math.max(r, Math.min(this.engine.height - r, this.player.y));
  }

  _updateInteractables(worldPointer) {
    const px = this.player.x;
    const py = this.player.y;

    let closest = null;
    let closestDist = INTERACT_RANGE;
    let hovered = null;

    for (const item of this.currentChamber.interactables) {
      const dist = distancePointToRect(px, py, item);
      if (dist <= closestDist) {
        closestDist = dist;
        closest = item;
      }
      if (pointInRect(worldPointer.x, worldPointer.y, item)) {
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
        this.camera.shake(5, 0.16);
        this.showToast(`Stoked the firebox! (${Math.round(this.temperature)}°C)`);
        this._spawnBurst(item.x + item.w, item.y + item.h / 2, '#fb923c', 12);
        break;

      case 'valve':
        this.damperOpen = !this.damperOpen;
        this.showToast(
          this.damperOpen
            ? 'Draft damper OPENED (cooling faster)'
            : 'Draft damper CLOSED (retaining heat)'
        );
        break;

      case 'rack':
        if (this.temperature >= 850 && this.loadedClay > 0) {
          this.firedWare += this.loadedClay;
          this.camera.shake(4, 0.14);
          this.showToast(
            `Fired ${this.loadedClay} clay ware! Collect in Cooling Chamber.`
          );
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
        this.showToast(
          `Pyrometer: ${Math.round(this.temperature)}°C • Damper: ${
            this.damperOpen ? 'Open' : 'Closed'
          }`
        );
        break;

      case 'vent':
        this.temperature = Math.max(120, this.temperature - 140);
        this.camera.shake(4, 0.12);
        this.showToast(`Released heat! (${Math.round(this.temperature)}°C)`);
        this._spawnBurst(item.x + item.w / 2, item.y + item.h, '#bae6fd', 12);
        break;

      case 'shelf':
        if (item.id === 'crucible_altar') {
          this.collectedWare = Math.max(this.collectedWare, this.goalWare);
          this.engine.state.set('score', this.collectedWare);
          this.audio.playVictory();
          this.engine.state.setState('VICTORY');
          return;
        }
        if (this.firedWare > 0) {
          const count = this.firedWare;
          this.collectedWare += count;
          this.firedWare = 0;
          this.engine.state.set('score', this.collectedWare);
          if (this.collectedWare >= this.goalWare) {
            this.audio.playVictory();
            this.engine.state.setState('VICTORY');
          } else {
            this.audio.playInteract();
            this.showToast(
              `Collected ${count} finished pot(s)! (${this.collectedWare}/${this.goalWare})`
            );
          }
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
        this.visitedChambers.add(this.currentChamber.id);
        this.fadeAlpha = 0.85;
        this.level =
          this.currentChamber.id === 'tutorial'
            ? 1
            : this.currentChamber.id === 'firing'
            ? 2
            : this.currentChamber.id === 'cooling'
            ? 3
            : this.currentChamber.id === 'vault'
            ? 4
            : 5;
        this.player.setPosition(item.targetSpawn.x, item.targetSpawn.y);
        this.camera.snapTo(this.player.x, this.player.y);
        this.pendingInteractable = null;
        this.activeInteractable = null;
        this.showToast(`Level ${this.level}: ${this.currentChamber.name}`);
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
      const fb = this.currentChamber.interactables.find(
        (i) => i.type === 'firebox'
      );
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

    // --- World space (camera transform) ---
    this.camera.applyTransform(ctx);

    renderKilnFloor(ctx, ch, width, height);
    this.platforms.render(ctx, ch.id);
    this.cracks.render(ctx, ch.id);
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

    for (const p of this.ambientParticles) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    this.gears.render(ctx, ch.id);
    this.stroboscope.renderWorld(ctx, ch.id);

    // Live Level 1 tutorial guidance: pulsing waypoint arrow & on-floor callouts
    if (ch.id === 'tutorial') {
      const activeNodes = this.stroboscope.getActiveCount('tutorial');
      const gearFrozen = this.gears.getFrozenCount('tutorial') > 0;
      const target =
        activeNodes < 2
          ? { x: 460, y: 360 }
          : !gearFrozen
          ? { x: 780, y: 360 }
          : { x: 1180, y: 360 };

      // Pulsing waypoint arrow pointing toward the next objective
      const dx = target.x - this.player.x;
      const dy = target.y - this.player.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 70) {
        const ang = Math.atan2(dy, dx);
        const ax = this.player.x + Math.cos(ang) * (44 + Math.sin(this.glowTime * 6) * 4);
        const ay = this.player.y + Math.sin(ang) * (44 + Math.sin(this.glowTime * 6) * 4);
        ctx.save();
        ctx.translate(ax, ay);
        ctx.rotate(ang);
        ctx.fillStyle = '#fde047';
        ctx.beginPath();
        ctx.moveTo(10, 0);
        ctx.lineTo(-6, -6);
        ctx.lineTo(-3, 0);
        ctx.lineTo(-6, 6);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      // Subtle floor guidance labels
      ctx.save();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = activeNodes >= 2 ? 'rgba(52, 211, 153, 0.9)' : 'rgba(254, 240, 138, 0.9)';
      ctx.font = '600 13px system-ui, sans-serif';
      ctx.fillText(
        activeNodes >= 2 ? '✓ Stroboscope Nodes Active' : '1. Press F / Right-Click at Nodes',
        460,
        196
      );
      ctx.fillStyle = gearFrozen ? 'rgba(52, 211, 153, 0.9)' : 'rgba(254, 240, 138, 0.9)';
      ctx.fillText(
        gearFrozen ? '✓ Gear Frozen — Bridge Safe!' : '2. Flash Gear on Top Marker',
        780,
        282
      );
      ctx.fillStyle = 'rgba(254, 240, 138, 0.85)';
      ctx.fillText('3. Cross & Press E at Door', 1015, 300);
      ctx.restore();
    }

    const wp = this._worldPointer();
    if (state.is(GAME_STATES.PLAYING)) {
      this.shutterDisc.renderAimLine(ctx, this.player.x, this.player.y, wp.x, wp.y);
    }

    this.player.render(ctx);

    this.shadow.render(ctx, ch.id);

    this.shutterDisc.render(ctx);

    this.effects.renderWorld(ctx, ch.id);

    renderKilnLighting(ctx, ch, width, height, this.glowTime);

    // Floating interaction prompt over active station
    if (this.activeInteractable && state.is(GAME_STATES.PLAYING)) {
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

    this.camera.restoreTransform(ctx);

    this.stroboscope.renderFlashOverlay(ctx, width, height);
    this.effects.renderScreenOverlays(ctx);

    if (this.fadeAlpha > 0.01) {
      ctx.save();
      ctx.globalAlpha = this.fadeAlpha;
      ctx.fillStyle = '#090d14';
      ctx.fillRect(0, 0, width, height);
      ctx.restore();
    }

    // --- Screen space HUD & pause menu ---
    this.hud.render(ctx, {
      level: this.level,
      chamberName: ch.name,
      lives: this.lives,
      maxLives: this.maxLives,
      temperature: this.temperature,
      damperOpen: this.damperOpen,
      loadedClay: this.loadedClay,
      firedWare: this.firedWare,
      collectedWare: this.collectedWare,
      goalWare: this.goalWare,
      gear: [
        { name: 'Heat Gloves', status: 'Equipped', active: true },
        {
          name: 'Shutter Disc',
          status: this.shutterDisc.isReady
            ? 'Ready (F)'
            : this.shutterDisc.active
            ? 'In Flight'
            : `${Math.round(this.shutterDisc.cooldownRatio * 100)}%`,
          active: this.shutterDisc.isReady,
        },
        {
          name: 'Iron Tongs',
          status: this.firedWare > 0 ? 'Ready' : 'Standby',
          active: this.firedWare > 0,
        },
        {
          name: 'Damper Key',
          status: this.damperOpen ? 'Open' : 'Closed',
          active: this.damperOpen,
        },
      ],
      fps: loop.fps,
      toast: this.toast,
      gameState: state.current,
    });
  }
}
