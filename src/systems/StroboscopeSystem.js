/**
 * Manages the shutter disc stroboscope mechanic and kiln glaze assemblies.
 * Triggering a shutter flash sweeps a slotted rotating disc across the chamber,
 * charging and activating nearby glaze stroboscope assemblies with visual effects.
 */
export class StroboscopeSystem {
  constructor(eventBus = null) {
    this.events = eventBus;

    // Shutter disc state
    this.discAngle = 0;
    this.discSpinSpeed = 2.4;
    this.flashTimer = 0;
    this.flashDuration = 0.28;
    this.cooldown = 0;
    this.cooldownDuration = 0.65;
    this.flashRadius = 380;

    // Last flash origin (usually the player)
    this.flashOrigin = { x: 0, y: 0 };

    // Spark particles emitted when assemblies activate
    this.sparks = [];

    // Per-chamber glaze stroboscope assemblies
    this.assembliesByChamber = {
      tutorial: [
        { id: 'tut_node_1', x: 460, y: 240, r: 22, color: '#38bdf8', active: false, charge: 0, pulse: 0 },
        { id: 'tut_node_2', x: 460, y: 480, r: 22, color: '#fbbf24', active: false, charge: 0, pulse: 0 },
      ],
      firing: [
        { id: 'glaze_nw', x: 270, y: 160, r: 22, color: '#38bdf8', active: false, charge: 0, pulse: 0 },
        { id: 'glaze_ne', x: 1020, y: 170, r: 22, color: '#a78bfa', active: false, charge: 0, pulse: 0 },
        { id: 'glaze_se', x: 1020, y: 540, r: 22, color: '#f472b6', active: false, charge: 0, pulse: 0 },
      ],
      cooling: [
        { id: 'glaze_c1', x: 260, y: 180, r: 22, color: '#2dd4bf', active: false, charge: 0, pulse: 0 },
        { id: 'glaze_c2', x: 260, y: 540, r: 22, color: '#a78bfa', active: false, charge: 0, pulse: 0 },
        { id: 'glaze_c3', x: 960, y: 180, r: 22, color: '#fbbf24', active: false, charge: 0, pulse: 0 },
        { id: 'glaze_c4', x: 960, y: 540, r: 22, color: '#f472b6', active: false, charge: 0, pulse: 0 },
      ],
      vault: [
        { id: 'vault_1', x: 250, y: 360, r: 22, color: '#fb7185', active: false, charge: 0, pulse: 0 },
        { id: 'vault_2', x: 480, y: 160, r: 22, color: '#fbbf24', active: false, charge: 0, pulse: 0 },
        { id: 'vault_3', x: 640, y: 360, r: 24, color: '#f43f5e', active: false, charge: 0, pulse: 0 },
        { id: 'vault_4', x: 800, y: 560, r: 22, color: '#a855f7', active: false, charge: 0, pulse: 0 },
        { id: 'vault_5', x: 1020, y: 360, r: 22, color: '#38bdf8', active: false, charge: 0, pulse: 0 },
      ],
      crucible: [
        { id: 'crucible_1', x: 640, y: 120, r: 24, color: '#fef08a', active: false, charge: 0, pulse: 0 },
        { id: 'crucible_2', x: 960, y: 260, r: 24, color: '#fb923c', active: false, charge: 0, pulse: 0 },
        { id: 'crucible_3', x: 860, y: 560, r: 24, color: '#f43f5e', active: false, charge: 0, pulse: 0 },
        { id: 'crucible_4', x: 420, y: 560, r: 24, color: '#a855f7', active: false, charge: 0, pulse: 0 },
        { id: 'crucible_5', x: 320, y: 260, r: 24, color: '#38bdf8', active: false, charge: 0, pulse: 0 },
      ],
    };
  }

  get isReady() {
    return this.cooldown <= 0;
  }

  get isFlashing() {
    return this.flashTimer > 0;
  }

  getAssemblies(chamberId) {
    return this.assembliesByChamber[chamberId] ?? [];
  }

  getActiveCount(chamberId) {
    return this.getAssemblies(chamberId).filter((a) => a.active).length;
  }

  reset() {
    this.flashTimer = 0;
    this.cooldown = 0;
    this.sparks = [];
    for (const list of Object.values(this.assembliesByChamber)) {
      for (const a of list) {
        a.active = false;
        a.charge = 0;
        a.pulse = 0;
      }
    }
  }

  /**
   * Fires a shutter disc flash from (originX, originY) in the current chamber.
   * Returns the array of newly activated assemblies (or empty array if on cooldown).
   */
  triggerFlash(originX, originY, chamberId) {
    if (this.cooldown > 0) return null;

    this.flashOrigin.x = originX;
    this.flashOrigin.y = originY;
    this.flashTimer = this.flashDuration;
    this.cooldown = this.cooldownDuration;
    this.discSpinSpeed = 24;

    const activated = [];
    const assemblies = this.getAssemblies(chamberId);

    for (const a of assemblies) {
      const dist = Math.hypot(a.x - originX, a.y - originY);
      if (dist <= this.flashRadius) {
        a.pulse = 1;
        if (!a.active) {
          const chargeGain = chamberId === 'tutorial' ? 1.0 : 0.55;
          a.charge = Math.min(1, a.charge + chargeGain);
          this._spawnSparks(a.x, a.y, a.color, 10);
          if (a.charge >= 1) {
            a.active = true;
            activated.push(a);
            this._spawnSparks(a.x, a.y, '#fef08a', 18);
            this.events?.emit('stroboscope:activate', { chamberId, assembly: a });
          }
        } else {
          this._spawnSparks(a.x, a.y, a.color, 6);
        }
      }
    }

    return activated;
  }

  update(dt, chamberId) {
    // Rotate shutter disc and ease spin back down after a flash
    this.discAngle += this.discSpinSpeed * dt;
    this.discSpinSpeed += (2.4 - this.discSpinSpeed) * Math.min(1, dt * 6);

    if (this.flashTimer > 0) {
      this.flashTimer = Math.max(0, this.flashTimer - dt);
    }
    if (this.cooldown > 0) {
      this.cooldown = Math.max(0, this.cooldown - dt);
    }

    for (const a of this.getAssemblies(chamberId)) {
      if (a.pulse > 0) {
        a.pulse = Math.max(0, a.pulse - dt * 2.2);
      }
      // Dormant partially charged assemblies slowly decay if not flashed again
      if (!a.active && a.charge > 0) {
        a.charge = Math.max(0, a.charge - dt * 0.06);
      }
    }

    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const s = this.sparks[i];
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.life -= dt;
      if (s.life <= 0) this.sparks.splice(i, 1);
    }
  }

  _spawnSparks(x, y, color, count) {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 50 + Math.random() * 140;
      this.sparks.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        r: 2 + Math.random() * 3.5,
        color,
        life: 0.45 + Math.random() * 0.35,
        maxLife: 0.8,
      });
    }
  }

  renderWorld(ctx, chamberId) {
    const assemblies = this.getAssemblies(chamberId);

    // Draw harmonic energy arcs between active assemblies
    const active = assemblies.filter((a) => a.active);
    if (active.length >= 2) {
      ctx.save();
      ctx.strokeStyle = 'rgba(254, 240, 138, 0.45)';
      ctx.lineWidth = 2;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      for (let i = 0; i < active.length - 1; i++) {
        ctx.moveTo(active[i].x, active[i].y);
        ctx.lineTo(active[i + 1].x, active[i + 1].y);
      }
      ctx.stroke();
      ctx.restore();
    }

    // Draw glaze stroboscope assemblies
    for (const a of assemblies) {
      ctx.save();
      ctx.translate(a.x, a.y);

      // Outer resonance halo
      if (a.active || a.pulse > 0 || a.charge > 0) {
        const haloR = a.r + 14 + a.pulse * 22;
        const grad = ctx.createRadialGradient(0, 0, a.r * 0.4, 0, 0, haloR);
        grad.addColorStop(0, a.active ? a.color : 'rgba(254, 240, 138, 0.55)');
        grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.globalAlpha = a.active ? 0.65 : 0.35 + a.pulse * 0.4;
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(0, 0, haloR, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      }

      // Base stone pedestal
      ctx.fillStyle = '#1e293b';
      ctx.strokeStyle = a.active ? a.color : '#64748b';
      ctx.lineWidth = a.active ? 3 : 2;
      ctx.beginPath();
      ctx.arc(0, 0, a.r + 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Glaze crystalline core
      ctx.fillStyle = a.active ? a.color : '#334155';
      ctx.beginPath();
      ctx.arc(0, 0, a.r - 4, 0, Math.PI * 2);
      ctx.fill();

      // Rotating shutter notches on active assemblies
      ctx.rotate(this.discAngle * (a.active ? 1.5 : 0.4));
      ctx.strokeStyle = a.active ? '#fef08a' : 'rgba(226, 232, 240, 0.35)';
      ctx.lineWidth = 2.5;
      for (let i = 0; i < 4; i++) {
        const ang = (i * Math.PI) / 2;
        ctx.beginPath();
        ctx.moveTo(Math.cos(ang) * 6, Math.sin(ang) * 6);
        ctx.lineTo(Math.cos(ang) * (a.r - 2), Math.sin(ang) * (a.r - 2));
        ctx.stroke();
      }

      // Charge arc ring
      if (!a.active && a.charge > 0) {
        ctx.rotate(-this.discAngle * 0.4);
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 0, a.r + 8, -Math.PI / 2, -Math.PI / 2 + a.charge * Math.PI * 2);
        ctx.stroke();
      }

      ctx.restore();
    }

    // Expanding shutter disc flash wave
    if (this.flashTimer > 0) {
      const t = 1 - this.flashTimer / this.flashDuration;
      const currentR = t * this.flashRadius;
      const alpha = (1 - t) * 0.75;

      ctx.save();
      ctx.translate(this.flashOrigin.x, this.flashOrigin.y);
      ctx.rotate(this.discAngle);

      // Slotted strobe beam wedges
      ctx.fillStyle = `rgba(254, 249, 195, ${(alpha * 0.22).toFixed(3)})`;
      for (let i = 0; i < 6; i++) {
        const start = (i * Math.PI) / 3;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.arc(0, 0, currentR, start, start + Math.PI / 9);
        ctx.closePath();
        ctx.fill();
      }

      // Outer strobe ring
      ctx.strokeStyle = `rgba(254, 240, 138, ${alpha.toFixed(3)})`;
      ctx.lineWidth = 5 * (1 - t) + 1;
      ctx.beginPath();
      ctx.arc(0, 0, currentR, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Render sparks
    for (const s of this.sparks) {
      ctx.globalAlpha = Math.max(0, s.life / s.maxLife);
      ctx.fillStyle = s.color;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  /**
   * Subtle full-screen strobe flash overlay (rendered in screen space).
   */
  renderFlashOverlay(ctx, width, height) {
    if (this.flashTimer <= 0) return;
    const t = this.flashTimer / this.flashDuration;
    ctx.fillStyle = `rgba(254, 249, 195, ${(t * 0.2).toFixed(3)})`;
    ctx.fillRect(0, 0, width, height);
  }
}
