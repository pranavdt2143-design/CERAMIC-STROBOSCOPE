/**
 * Spawns spreading thermal cracks on the kiln floor with warning telegraphing,
 * branching molten animations, player damage detection, and ember hazard effects.
 */
export class ThermalCrackSystem {
  constructor(width, height, eventBus = null) {
    this.width = width;
    this.height = height;
    this.events = eventBus;

    this.cracks = [];
    this.embers = [];
    this.spawnTimer = 3.2;
    this.damageCooldown = 0;
  }

  reset() {
    this.cracks = [];
    this.embers = [];
    this.spawnTimer = 3.2;
    this.damageCooldown = 0;
  }

  _spawnCrack(chamberId, player = null) {
    const margin = 120;
    let x = margin + Math.random() * (this.width - margin * 2);
    let y = margin + Math.random() * (this.height - margin * 2);

    // Avoid spawning directly underneath the player for fair hazard telegraphing
    if (player) {
      for (let attempt = 0; attempt < 6; attempt++) {
        if (Math.hypot(x - player.x, y - player.y) >= 140) break;
        x = margin + Math.random() * (this.width - margin * 2);
        y = margin + Math.random() * (this.height - margin * 2);
      }
    }

    // Build 3-4 jagged branching segments radiating from center
    const branches = [];
    const branchCount = 3 + Math.floor(Math.random() * 2);
    for (let i = 0; i < branchCount; i++) {
      const baseAngle = (i * Math.PI * 2) / branchCount + (Math.random() - 0.5) * 0.6;
      const points = [{ x: 0, y: 0 }];
      let cx = 0;
      let cy = 0;
      const segs = 3;
      const segLen = 22 + Math.random() * 14;
      for (let s = 0; s < segs; s++) {
        const ang = baseAngle + (Math.random() - 0.5) * 0.7;
        cx += Math.cos(ang) * segLen;
        cy += Math.sin(ang) * segLen;
        points.push({ x: cx, y: cy });
      }
      branches.push(points);
    }

    this.cracks.push({
      chamberId,
      x,
      y,
      radius: 56,
      state: 'warning', // 'warning' | 'active' | 'cooling'
      timer: 1.8,
      spread: 0,
      branches,
      pulse: Math.random() * Math.PI * 2,
    });
  }

  /**
   * Updates cracks and returns true if the player took thermal damage this frame.
   */
  update(dt, chamberId, temperature, player) {
    if (this.damageCooldown > 0) {
      this.damageCooldown = Math.max(0, this.damageCooldown - dt);
    }

    // Spawn rate scales with kiln temperature
    const heatFactor = Math.max(0.4, Math.min(1.8, temperature / 750));
    const chamberFactor = chamberId === 'firing' ? 1.0 : 0.45;
    this.spawnTimer -= dt * heatFactor * chamberFactor;
    if (this.spawnTimer <= 0 && this.cracks.length < 4) {
      this._spawnCrack(chamberId, player);
      this.spawnTimer = 5.0 + Math.random() * 2.8;
    }

    let damaged = false;

    for (let i = this.cracks.length - 1; i >= 0; i--) {
      const c = this.cracks[i];
      c.pulse += dt * 7;
      c.timer -= dt;

      if (c.state === 'warning') {
        if (c.timer <= 0) {
          c.state = 'active';
          c.timer = 6.0;
          this.events?.emit('hazard:crack', { x: c.x, y: c.y });
        }
      } else if (c.state === 'active') {
        c.spread = Math.min(1, c.spread + dt * 1.4);

        // Emit rising heat embers
        if (c.chamberId === chamberId && Math.random() < 0.22) {
          this.embers.push({
            x: c.x + (Math.random() - 0.5) * c.radius * 1.3,
            y: c.y + (Math.random() - 0.5) * c.radius * 1.3,
            vx: (Math.random() - 0.5) * 20,
            vy: -35 - Math.random() * 45,
            r: 2 + Math.random() * 2.5,
            life: 0.5 + Math.random() * 0.4,
            maxLife: 0.9,
          });
        }

        // Player damage detection
        if (c.chamberId === chamberId && this.damageCooldown <= 0) {
          const dist = Math.hypot(player.x - c.x, player.y - c.y);
          if (dist < c.radius * c.spread + player.radius * 0.6) {
            this.damageCooldown = 1.3;
            damaged = true;
          }
        }

        if (c.timer <= 0) {
          c.state = 'cooling';
          c.timer = 1.4;
        }
      } else if (c.state === 'cooling') {
        if (c.timer <= 0) {
          this.cracks.splice(i, 1);
        }
      }
    }

    for (let i = this.embers.length - 1; i >= 0; i--) {
      const e = this.embers[i];
      e.x += e.vx * dt;
      e.y += e.vy * dt;
      e.life -= dt;
      if (e.life <= 0) this.embers.splice(i, 1);
    }

    return damaged;
  }

  render(ctx, chamberId) {
    for (const c of this.cracks) {
      if (c.chamberId !== chamberId) continue;

      ctx.save();
      ctx.translate(c.x, c.y);

      if (c.state === 'warning') {
        const alpha = 0.35 + Math.sin(c.pulse * 2) * 0.25;
        ctx.strokeStyle = `rgba(249, 115, 22, ${alpha.toFixed(3)})`;
        ctx.lineWidth = 2.5;
        ctx.setLineDash([6, 6]);
        ctx.beginPath();
        ctx.arc(0, 0, c.radius * 0.85, 0, Math.PI * 2);
        ctx.stroke();

        ctx.setLineDash([]);
        ctx.fillStyle = `rgba(254, 215, 170, ${(alpha * 0.9).toFixed(3)})`;
        ctx.font = '700 12px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('! HEAT !', 0, 0);
      } else {
        const fade = c.state === 'cooling' ? Math.max(0, c.timer / 1.4) : 1;
        const glow = 0.75 + Math.sin(c.pulse) * 0.25;

        // Heat aura on floor
        const grad = ctx.createRadialGradient(0, 0, 6, 0, 0, c.radius * c.spread + 12);
        grad.addColorStop(0, `rgba(249, 115, 22, ${(0.38 * fade * glow).toFixed(3)})`);
        grad.addColorStop(1, 'rgba(249, 115, 22, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(0, 0, c.radius * c.spread + 12, 0, Math.PI * 2);
        ctx.fill();

        // Draw jagged molten branches
        for (const pts of c.branches) {
          ctx.strokeStyle = `rgba(28, 12, 8, ${(0.9 * fade).toFixed(3)})`;
          ctx.lineWidth = 7;
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          ctx.beginPath();
          pts.forEach((p, idx) => {
            const px = p.x * c.spread;
            const py = p.y * c.spread;
            if (idx === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          });
          ctx.stroke();

          ctx.strokeStyle = `rgba(251, 146, 60, ${(0.95 * fade * glow).toFixed(3)})`;
          ctx.lineWidth = 3;
          ctx.stroke();
        }
      }

      ctx.restore();
    }

    // Rising hazard embers
    for (const e of this.embers) {
      ctx.globalAlpha = Math.max(0, e.life / e.maxLife);
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.arc(e.x, e.y, e.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
}
