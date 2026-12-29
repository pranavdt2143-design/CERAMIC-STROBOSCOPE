/**
 * Unified visual effects system providing flash overlays, streaking sparks,
 * smoke/steam plumes, additive stroboscope glows, frozen gear frost rings,
 * and drifting environmental dust motes.
 */
export class EffectsSystem {
  constructor(width, height, eventBus = null) {
    this.width = width;
    this.height = height;
    this.events = eventBus;

    this.sparks = [];
    this.smoke = [];
    this.blooms = [];
    this.frost = [];
    this.motes = [];

    // Screen-space flashes
    this.flashAlpha = 0;
    this.flashColor = '#fef9c3';
    this.damageFlash = 0;

    // Seed ambient environmental dust motes
    for (let i = 0; i < 28; i++) {
      this.motes.push({
        x: Math.random() * width,
        y: Math.random() * height,
        vx: (Math.random() - 0.5) * 14,
        vy: -6 - Math.random() * 14,
        r: 1.2 + Math.random() * 2.2,
        phase: Math.random() * Math.PI * 2,
      });
    }

    this._bindEvents();
  }

  _bindEvents() {
    if (!this.events) return;

    this.events.on('disc:launch', ({ x, y }) => {
      this.spawnSparks(x, y, '#fef08a', 8, 120);
      this.spawnBloom(x, y, 48, 'rgba(254, 240, 138, 0.45)', 0.18);
    });

    this.events.on('disc:bounce', ({ x, y }) => {
      this.spawnSparks(x, y, '#fb923c', 10, 150);
      this.spawnSmoke(x, y, 2, 'rgba(148, 163, 184, 0.35)');
    });

    this.events.on('disc:hit', ({ assembly }) => {
      this.triggerFlash('#fef9c3', 0.22);
      this.spawnBloom(assembly.x, assembly.y, 130, 'rgba(254, 240, 138, 0.55)', 0.35);
      this.spawnSparks(assembly.x, assembly.y, assembly.color, 18, 180);
    });

    this.events.on('stroboscope:activate', ({ assembly }) => {
      this.triggerFlash('#fef08a', 0.28);
      this.spawnBloom(assembly.x, assembly.y, 180, assembly.color, 0.55);
      this.spawnSparks(assembly.x, assembly.y, '#fef08a', 24, 210);
      this.spawnSmoke(assembly.x, assembly.y, 4, 'rgba(254, 249, 195, 0.28)');
    });

    this.events.on('gear:freeze', ({ gear }) => {
      this.triggerFlash('#bae6fd', 0.18);
      this.spawnBloom(gear.x, gear.y, gear.radius + 70, 'rgba(56, 189, 248, 0.55)', 0.45);
      this.spawnSparks(gear.x, gear.y, '#7dd3fc', 18, 160);
      this.spawnFrost(gear.x, gear.y, gear.radius + 14);
    });

    this.events.on('gear:miss', ({ gear }) => {
      this.spawnSparks(gear.x, gear.y, '#f97316', 10, 130);
      this.spawnSmoke(gear.x, gear.y, 3, 'rgba(120, 113, 108, 0.4)');
    });

    this.events.on('hazard:crack', ({ x, y }) => {
      this.spawnSmoke(x, y, 5, 'rgba(41, 37, 36, 0.55)');
      this.spawnSparks(x, y, '#fb923c', 12, 110);
      this.spawnBloom(x, y, 95, 'rgba(249, 115, 22, 0.35)', 0.4);
    });

    this.events.on('hazard:shadow', ({ x, y }) => {
      this.damageFlash = 0.45;
      this.spawnSmoke(x, y, 6, 'rgba(88, 28, 135, 0.5)');
    });
  }

  reset() {
    this.sparks = [];
    this.smoke = [];
    this.blooms = [];
    this.frost = [];
    this.flashAlpha = 0;
    this.damageFlash = 0;
  }

  triggerFlash(color = '#fef9c3', alpha = 0.22) {
    this.flashColor = color;
    this.flashAlpha = Math.max(this.flashAlpha, alpha);
  }

  triggerDamageFlash() {
    this.damageFlash = 0.42;
  }

  spawnSparks(x, y, color = '#fef08a', count = 12, speed = 150) {
    if (this.sparks.length > 160) return;
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = speed * (0.35 + Math.random() * 0.75);
      this.sparks.push({
        x,
        y,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s,
        color,
        life: 0.28 + Math.random() * 0.32,
        maxLife: 0.6,
      });
    }
  }

  spawnSmoke(x, y, count = 4, color = 'rgba(148, 163, 184, 0.35)') {
    if (this.smoke.length > 60) return;
    for (let i = 0; i < count; i++) {
      this.smoke.push({
        x: x + (Math.random() - 0.5) * 20,
        y: y + (Math.random() - 0.5) * 20,
        vx: (Math.random() - 0.5) * 24,
        vy: -18 - Math.random() * 28,
        r: 10 + Math.random() * 14,
        color,
        life: 0.8 + Math.random() * 0.7,
        maxLife: 1.5,
      });
    }
  }

  spawnBloom(x, y, radius, color, duration = 0.35) {
    if (this.blooms.length > 24) return;
    this.blooms.push({
      x,
      y,
      radius,
      color,
      life: duration,
      maxLife: duration,
    });
  }

  spawnFrost(x, y, radius) {
    this.frost.push({
      x,
      y,
      radius,
      life: 0.7,
      maxLife: 0.7,
    });
  }

  update(dt, chamberId) {
    this.flashAlpha = Math.max(0, this.flashAlpha - dt * 1.4);
    this.damageFlash = Math.max(0, this.damageFlash - dt * 1.6);

    // Environmental chimney/vent smoke
    if (chamberId === 'firing' && Math.random() < 0.08) {
      this.spawnSmoke(155, this.height / 2 + (Math.random() - 0.5) * 80, 1, 'rgba(68, 64, 60, 0.28)');
    } else if (chamberId === 'cooling' && Math.random() < 0.07) {
      this.spawnSmoke(this.width / 2, 128, 1, 'rgba(186, 230, 253, 0.22)');
    }

    // Update streaking sparks
    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const s = this.sparks[i];
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.vx *= Math.exp(-3.5 * dt);
      s.vy *= Math.exp(-3.5 * dt);
      s.life -= dt;
      if (s.life <= 0) this.sparks.splice(i, 1);
    }

    // Update smoke plumes
    for (let i = this.smoke.length - 1; i >= 0; i--) {
      const p = this.smoke[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.r += dt * 18;
      p.life -= dt;
      if (p.life <= 0) this.smoke.splice(i, 1);
    }

    // Update blooms
    for (let i = this.blooms.length - 1; i >= 0; i--) {
      this.blooms[i].life -= dt;
      if (this.blooms[i].life <= 0) this.blooms.splice(i, 1);
    }

    // Update frost rings
    for (let i = this.frost.length - 1; i >= 0; i--) {
      const f = this.frost[i];
      f.radius += dt * 55;
      f.life -= dt;
      if (f.life <= 0) this.frost.splice(i, 1);
    }

    // Update drifting dust motes
    for (const m of this.motes) {
      m.phase += dt * 1.5;
      m.x += (m.vx + Math.sin(m.phase) * 8) * dt;
      m.y += m.vy * dt;
      if (m.y < -10) {
        m.y = this.height + 10;
        m.x = Math.random() * this.width;
      }
      if (m.x < -10) m.x = this.width + 10;
      if (m.x > this.width + 10) m.x = -10;
    }
  }

  renderWorld(ctx, chamberId) {
    // Drifting environmental dust motes
    ctx.save();
    ctx.fillStyle =
      chamberId === 'firing'
        ? 'rgba(253, 186, 116, 0.35)'
        : 'rgba(186, 230, 253, 0.35)';
    for (const m of this.motes) {
      ctx.beginPath();
      ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Smoke / steam plumes
    for (const p of this.smoke) {
      const a = Math.max(0, p.life / p.maxLife);
      ctx.save();
      ctx.globalAlpha = a;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Additive stroboscope & freeze glows
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const b of this.blooms) {
      const t = Math.max(0, b.life / b.maxLife);
      const grad = ctx.createRadialGradient(b.x, b.y, 4, b.x, b.y, b.radius);
      grad.addColorStop(0, b.color);
      grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.globalAlpha = t * 0.7;
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Frozen gear crystalline frost rings
    for (const f of this.frost) {
      const a = Math.max(0, f.life / f.maxLife);
      ctx.save();
      ctx.globalAlpha = a * 0.8;
      ctx.strokeStyle = '#bae6fd';
      ctx.lineWidth = 3;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Streaking sparks
    for (const s of this.sparks) {
      const a = Math.max(0, s.life / s.maxLife);
      ctx.save();
      ctx.globalAlpha = a;
      ctx.strokeStyle = s.color;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(s.x, s.y);
      ctx.lineTo(s.x - s.vx * 0.04, s.y - s.vy * 0.04);
      ctx.stroke();
      ctx.restore();
    }
  }

  renderScreenOverlays(ctx) {
    if (this.flashAlpha > 0.005) {
      ctx.save();
      ctx.globalAlpha = this.flashAlpha;
      ctx.fillStyle = this.flashColor;
      ctx.fillRect(0, 0, this.width, this.height);
      ctx.restore();
    }

    if (this.damageFlash > 0.005) {
      const grad = ctx.createRadialGradient(
        this.width / 2,
        this.height / 2,
        this.height * 0.25,
        this.width / 2,
        this.height / 2,
        this.width * 0.6
      );
      grad.addColorStop(0, 'rgba(239, 68, 68, 0)');
      grad.addColorStop(1, `rgba(239, 68, 68, ${this.damageFlash.toFixed(3)})`);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, this.width, this.height);
    }
  }
}
