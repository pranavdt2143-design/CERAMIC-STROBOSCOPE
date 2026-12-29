import { resolveCircleAABB } from '../world/collision.js';

/**
 * Aimable, launchable spinning shutter disc with wall bouncing,
 * assembly hit detection, timed strobe flashes, cooldown, and feedback effects.
 */
export class ShutterDisc {
  constructor(eventBus = null) {
    this.events = eventBus;

    this.active = false;
    this.x = 0;
    this.y = 0;
    this.vx = 0;
    this.vy = 0;
    this.radius = 13;
    this.speed = 680;
    this.angle = 0;

    // Flight & bounce limits
    this.life = 0;
    this.maxLife = 1.65;
    this.bounces = 0;
    this.maxBounces = 4;

    // Timed strobe flash during flight
    this.flashTimer = 0;
    this.flashInterval = 0.24;
    this.pulseTimer = 0;
    this.pulseDuration = 0.16;

    // Cooldown system
    this.cooldown = 0;
    this.cooldownDuration = 0.85;

    // Motion trail & impact rings
    this.trail = [];
    this.rings = [];
  }

  get isReady() {
    return !this.active && this.cooldown <= 0;
  }

  get cooldownRatio() {
    if (this.active) return 0;
    return Math.max(0, Math.min(1, 1 - this.cooldown / this.cooldownDuration));
  }

  reset() {
    this.active = false;
    this.life = 0;
    this.bounces = 0;
    this.cooldown = 0;
    this.flashTimer = 0;
    this.pulseTimer = 0;
    this.trail = [];
    this.rings = [];
  }

  launch(originX, originY, targetX, targetY) {
    if (!this.isReady) return false;

    const dx = targetX - originX;
    const dy = targetY - originY;
    const len = Math.hypot(dx, dy) || 1;
    const nx = dx / len;
    const ny = dy / len;

    this.x = originX + nx * 28;
    this.y = originY + ny * 28;
    this.vx = nx * this.speed;
    this.vy = ny * this.speed;

    this.active = true;
    this.life = this.maxLife;
    this.bounces = 0;
    this.flashTimer = 0.08;
    this.pulseTimer = this.pulseDuration;
    this.trail = [];

    this.events?.emit('disc:launch', { x: this.x, y: this.y, nx, ny });
    return true;
  }

  update(dt, chamber, stroboscope, onHitCallback) {
    if (this.cooldown > 0) {
      this.cooldown = Math.max(0, this.cooldown - dt);
    }

    if (this.pulseTimer > 0) {
      this.pulseTimer = Math.max(0, this.pulseTimer - dt);
    }

    // Update expanding impact/flash rings
    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      r.life -= dt;
      r.radius += r.speed * dt;
      if (r.life <= 0) this.rings.splice(i, 1);
    }

    if (!this.active) return;

    this.angle += dt * (this.pulseTimer > 0 ? 36 : 22);
    this.life -= dt;

    // Move disc
    const prevX = this.x;
    const prevY = this.y;
    this.x += this.vx * dt;
    this.y += this.vy * dt;

    // Trail record
    this.trail.push({ x: this.x, y: this.y, life: 0.22 });
    for (let i = this.trail.length - 1; i >= 0; i--) {
      this.trail[i].life -= dt;
      if (this.trail[i].life <= 0) this.trail.splice(i, 1);
    }

    // Timed strobe flash while flying
    this.flashTimer -= dt;
    if (this.flashTimer <= 0) {
      this.flashTimer = this.flashInterval;
      this.pulseTimer = this.pulseDuration;
      this.rings.push({
        x: this.x,
        y: this.y,
        radius: 14,
        speed: 260,
        color: '#fef08a',
        life: 0.22,
        maxLife: 0.22,
      });
    }

    // Wall & pillar collision with reflection bounce
    for (const wall of chamber.walls) {
      if (resolveCircleAABB(this, wall)) {
        const dx = this.x - prevX;
        const dy = this.y - prevY;
        if (Math.abs(dx) > Math.abs(dy)) {
          this.vx = -this.vx;
        } else {
          this.vy = -this.vy;
        }
        this.bounces += 1;
        this.pulseTimer = this.pulseDuration;
        this.rings.push({
          x: this.x,
          y: this.y,
          radius: 10,
          speed: 190,
          color: '#fb923c',
          life: 0.2,
          maxLife: 0.2,
        });
        this.events?.emit('disc:bounce', { x: this.x, y: this.y, bounces: this.bounces });
        onHitCallback?.('bounce', this.x, this.y);
        break;
      }
    }

    // Check collision with glaze stroboscope assemblies
    for (const a of stroboscope.getAssemblies(chamber.id)) {
      const dist = Math.hypot(this.x - a.x, this.y - a.y);
      if (dist <= this.radius + a.r + 6) {
        const activated = stroboscope.triggerFlash(a.x, a.y, chamber.id);
        this.rings.push({
          x: a.x,
          y: a.y,
          radius: 16,
          speed: 320,
          color: a.color,
          life: 0.3,
          maxLife: 0.3,
        });
        this.events?.emit('disc:hit', { assembly: a, activated });
        onHitCallback?.('assembly', a.x, a.y, activated);
        this._endFlight();
        return;
      }
    }

    if (this.life <= 0 || this.bounces > this.maxBounces) {
      this._endFlight();
    }
  }

  _endFlight() {
    this.active = false;
    this.cooldown = this.cooldownDuration;
    this.trail = [];
  }

  renderAimLine(ctx, originX, originY, targetX, targetY) {
    if (!this.isReady) return;

    const dx = targetX - originX;
    const dy = targetY - originY;
    const len = Math.hypot(dx, dy);
    if (len < 24) return;

    const maxLen = Math.min(len, 220);
    const ex = originX + (dx / len) * maxLen;
    const ey = originY + (dy / len) * maxLen;

    ctx.save();
    ctx.strokeStyle = 'rgba(254, 240, 138, 0.38)';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 8]);
    ctx.beginPath();
    ctx.moveTo(originX + (dx / len) * 26, originY + (dy / len) * 26);
    ctx.lineTo(ex, ey);
    ctx.stroke();

    // Small aim reticle
    ctx.setLineDash([]);
    ctx.strokeStyle = 'rgba(254, 240, 138, 0.65)';
    ctx.beginPath();
    ctx.arc(ex, ey, 6, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  render(ctx) {
    // Draw expanding flash / bounce rings
    for (const r of this.rings) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, r.life / r.maxLife) * 0.7;
      ctx.strokeStyle = r.color;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(r.x, r.y, r.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    if (!this.active) return;

    // Motion trail
    for (const t of this.trail) {
      const a = Math.max(0, t.life / 0.22);
      ctx.fillStyle = `rgba(254, 240, 138, ${(a * 0.35).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(t.x, t.y, this.radius * a, 0, Math.PI * 2);
      ctx.fill();
    }

    // Spinning slotted shutter disc
    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(this.angle);

    // Outer metallic rim
    ctx.fillStyle = this.pulseTimer > 0 ? '#fef08a' : '#e2e8f0';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, this.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Slotted shutter blades
    ctx.fillStyle = '#0f172a';
    for (let i = 0; i < 4; i++) {
      const start = (i * Math.PI) / 2;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, this.radius - 2, start, start + Math.PI / 6);
      ctx.closePath();
      ctx.fill();
    }

    // Center hub
    ctx.fillStyle = '#f59e0b';
    ctx.beginPath();
    ctx.arc(0, 0, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}
