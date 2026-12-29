/**
 * Manages spinning kiln gears that temporarily freeze when struck by
 * a correctly timed stroboscope flash (when the gear's glowing sync notch
 * aligns with the outer housing marker).
 */
export class SpinningGearSystem {
  constructor(eventBus = null) {
    this.events = eventBus;
    this.sparks = [];

    this.gearsByChamber = {
      tutorial: [
        {
          id: 'tut_gear',
          x: 780,
          y: 360,
          radius: 44,
          teeth: 10,
          angle: 0,
          speed: 1.4,
          frozenTimer: 0,
          freezeDuration: 6.5,
          missTimer: 0,
          syncWindow: 0.95,
        },
      ],
      firing: [
        {
          id: 'gear_west',
          x: 345,
          y: 360,
          radius: 42,
          teeth: 10,
          angle: 0,
          speed: 1.6,
          frozenTimer: 0,
          freezeDuration: 5.2,
          missTimer: 0,
          syncWindow: 0.75, // generous fair timing window
        },
        {
          id: 'gear_center',
          x: 640,
          y: 360,
          radius: 48,
          teeth: 14,
          angle: Math.PI / 2,
          speed: 2.1,
          frozenTimer: 0,
          freezeDuration: 4.8,
          missTimer: 0,
          syncWindow: 0.72,
        },
        {
          id: 'gear_east',
          x: 925,
          y: 360,
          radius: 46,
          teeth: 12,
          angle: Math.PI,
          speed: -1.9,
          frozenTimer: 0,
          freezeDuration: 5.2,
          missTimer: 0,
          syncWindow: 0.75,
        },
      ],
      cooling: [
        {
          id: 'gear_baffle_n',
          x: 640,
          y: 205,
          radius: 38,
          teeth: 10,
          angle: 0.4,
          speed: 2.3,
          frozenTimer: 0,
          freezeDuration: 4.6,
          missTimer: 0,
          syncWindow: 0.65,
        },
        {
          id: 'gear_baffle_s',
          x: 640,
          y: 515,
          radius: 38,
          teeth: 10,
          angle: 1.2,
          speed: -2.1,
          frozenTimer: 0,
          freezeDuration: 4.6,
          missTimer: 0,
          syncWindow: 0.65,
        },
        {
          id: 'gear_baffle_e',
          x: 860,
          y: 360,
          radius: 42,
          teeth: 12,
          angle: 2.0,
          speed: 2.6,
          frozenTimer: 0,
          freezeDuration: 4.2,
          missTimer: 0,
          syncWindow: 0.62,
        },
      ],
      vault: [
        {
          id: 'vault_g1',
          x: 320,
          y: 220,
          radius: 38,
          teeth: 10,
          angle: 0,
          speed: 2.8,
          frozenTimer: 0,
          freezeDuration: 4.0,
          missTimer: 0,
          syncWindow: 0.58,
        },
        {
          id: 'vault_g2',
          x: 320,
          y: 500,
          radius: 38,
          teeth: 10,
          angle: 1.5,
          speed: -2.9,
          frozenTimer: 0,
          freezeDuration: 4.0,
          missTimer: 0,
          syncWindow: 0.58,
        },
        {
          id: 'vault_g3',
          x: 940,
          y: 220,
          radius: 42,
          teeth: 12,
          angle: 0.8,
          speed: 3.1,
          frozenTimer: 0,
          freezeDuration: 3.8,
          missTimer: 0,
          syncWindow: 0.55,
        },
        {
          id: 'vault_g4',
          x: 940,
          y: 500,
          radius: 42,
          teeth: 12,
          angle: 2.2,
          speed: -3.2,
          frozenTimer: 0,
          freezeDuration: 3.8,
          missTimer: 0,
          syncWindow: 0.55,
        },
      ],
      crucible: [
        { id: 'crucible_g1', x: 260, y: 180, radius: 40, teeth: 12, angle: 0, speed: 3.2, frozenTimer: 0, freezeDuration: 3.8, missTimer: 0, syncWindow: 0.55 },
        { id: 'crucible_g2', x: 1020, y: 180, radius: 40, teeth: 12, angle: 1.0, speed: -3.3, frozenTimer: 0, freezeDuration: 3.8, missTimer: 0, syncWindow: 0.55 },
        { id: 'crucible_g3', x: 260, y: 540, radius: 40, teeth: 12, angle: 2.0, speed: -3.4, frozenTimer: 0, freezeDuration: 3.8, missTimer: 0, syncWindow: 0.55 },
        { id: 'crucible_g4', x: 1020, y: 540, radius: 40, teeth: 12, angle: 3.0, speed: 3.5, frozenTimer: 0, freezeDuration: 3.8, missTimer: 0, syncWindow: 0.55 },
      ],
    };
  }

  getGears(chamberId) {
    return this.gearsByChamber[chamberId] ?? [];
  }

  getFrozenCount(chamberId) {
    return this.getGears(chamberId).filter((g) => g.frozenTimer > 0).length;
  }

  reset() {
    this.sparks = [];
    for (const list of Object.values(this.gearsByChamber)) {
      for (const g of list) {
        g.frozenTimer = 0;
        g.missTimer = 0;
      }
    }
  }

  /**
   * Returns true if the gear's sync notch is aligned with the top marker (-PI/2).
   */
  isInSyncWindow(gear) {
    const markerAngle = -Math.PI / 2;
    const diff = Math.atan2(
      Math.sin(gear.angle - markerAngle),
      Math.cos(gear.angle - markerAngle)
    );
    return Math.abs(diff) <= gear.syncWindow;
  }

  /**
   * Checks a stroboscope flash centered at (x, y) against gears in the chamber.
   * Returns { frozen: [...], missed: [...] }.
   */
  handleFlash(x, y, radius, chamberId) {
    const frozen = [];
    const missed = [];

    for (const g of this.getGears(chamberId)) {
      const dist = Math.hypot(g.x - x, g.y - y);
      if (dist > radius + g.radius) continue;

      if (this.isInSyncWindow(g)) {
        const wasFrozen = g.frozenTimer > 0;
        g.frozenTimer = g.freezeDuration;
        g.missTimer = 0;
        // Snap cleanly to the marker for satisfying stroboscopic lock
        g.angle = -Math.PI / 2;
        this._spawnSparks(g.x, g.y, '#7dd3fc', wasFrozen ? 6 : 14);
        if (!wasFrozen) {
          frozen.push(g);
          this.events?.emit('gear:freeze', { chamberId, gear: g });
        }
      } else {
        g.missTimer = 0.35;
        this._spawnSparks(g.x, g.y, '#fb923c', 6);
        missed.push(g);
        this.events?.emit('gear:miss', { chamberId, gear: g });
      }
    }

    return { frozen, missed };
  }

  update(dt, chamberId) {
    const gears = this.getGears(chamberId);
    const anyFrozen = gears.some((g) => g.frozenTimer > 0);
    // Subtle sympathetic slowdown when another gear in the chamber is locked
    const syncRate = anyFrozen ? 0.85 : 1.0;

    for (const g of gears) {
      if (g.frozenTimer > 0) {
        g.frozenTimer = Math.max(0, g.frozenTimer - dt);
        if (g.frozenTimer === 0) {
          this.events?.emit('gear:resume', { chamberId, gear: g });
        }
      } else {
        g.angle += g.speed * syncRate * dt;
      }

      if (g.missTimer > 0) {
        g.missTimer = Math.max(0, g.missTimer - dt);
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
      const a = Math.random() * Math.PI * 2;
      const spd = 45 + Math.random() * 120;
      this.sparks.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        r: 2 + Math.random() * 3,
        color,
        life: 0.35 + Math.random() * 0.25,
        maxLife: 0.6,
      });
    }
  }

  render(ctx, chamberId) {
    for (const g of this.getGears(chamberId)) {
      const isFrozen = g.frozenTimer > 0;
      const inSync = !isFrozen && this.isInSyncWindow(g);

      ctx.save();
      ctx.translate(g.x, g.y);

      // Outer housing ring & top timing marker
      ctx.strokeStyle = isFrozen
        ? '#38bdf8'
        : g.missTimer > 0
        ? '#f97316'
        : inSync
        ? '#fef08a'
        : 'rgba(148, 163, 184, 0.45)';
      ctx.lineWidth = isFrozen || inSync ? 3 : 2;
      ctx.beginPath();
      ctx.arc(0, 0, g.radius + 14, 0, Math.PI * 2);
      ctx.stroke();

      // Target marker triangle at the top (-PI/2)
      ctx.fillStyle = isFrozen ? '#7dd3fc' : inSync ? '#fef08a' : '#94a3b8';
      ctx.beginPath();
      ctx.moveTo(0, -(g.radius + 11));
      ctx.lineTo(-7, -(g.radius + 23));
      ctx.lineTo(7, -(g.radius + 23));
      ctx.closePath();
      ctx.fill();

      // Freeze countdown arc
      if (isFrozen) {
        const ratio = g.frozenTimer / g.freezeDuration;
        ctx.strokeStyle = '#7dd3fc';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(0, 0, g.radius + 19, -Math.PI / 2, -Math.PI / 2 + ratio * Math.PI * 2);
        ctx.stroke();
      }

      // Rotating gear body
      ctx.save();
      ctx.rotate(g.angle);

      const outerR = g.radius + 8;
      const innerR = g.radius - 4;
      const step = (Math.PI * 2) / g.teeth;

      ctx.fillStyle = isFrozen ? '#334155' : g.missTimer > 0 ? '#7c2d12' : '#475569';
      ctx.strokeStyle = isFrozen ? '#7dd3fc' : '#0f172a';
      ctx.lineWidth = 2;

      ctx.beginPath();
      for (let i = 0; i < g.teeth; i++) {
        const a0 = i * step;
        const a1 = a0 + step * 0.25;
        const a2 = a0 + step * 0.55;
        const a3 = a0 + step * 0.8;
        if (i === 0) {
          ctx.moveTo(Math.cos(a0) * innerR, Math.sin(a0) * innerR);
        } else {
          ctx.lineTo(Math.cos(a0) * innerR, Math.sin(a0) * innerR);
        }
        ctx.lineTo(Math.cos(a1) * outerR, Math.sin(a1) * outerR);
        ctx.lineTo(Math.cos(a2) * outerR, Math.sin(a2) * outerR);
        ctx.lineTo(Math.cos(a3) * innerR, Math.sin(a3) * innerR);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Inner spokes & hub
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.arc(0, 0, g.radius * 0.36, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Glowing sync notch on the gear (aligned at angle 0 in local space)
      ctx.fillStyle = isFrozen ? '#7dd3fc' : inSync ? '#fef08a' : '#f59e0b';
      ctx.beginPath();
      ctx.arc(g.radius - 11, 0, 6, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
      ctx.restore();
    }

    // Sparks
    for (const s of this.sparks) {
      ctx.globalAlpha = Math.max(0, s.life / s.maxLife);
      ctx.fillStyle = s.color;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
}
