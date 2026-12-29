/**
 * Records the player's movement history and drives a shadow hazard that
 * follows the exact previous path after a 3-second delay.
 */
export class ShadowHazardSystem {
  constructor(delaySeconds = 3.0, eventBus = null) {
    this.delay = delaySeconds;
    this.events = eventBus;

    this.time = 0;
    this.history = []; // { t, x, y, chamberId }
    this.active = false;
    this.x = 0;
    this.y = 0;
    this.chamberId = null;
    this.radius = 22;
    this.damageCooldown = 0;
    this.pulse = 0;
  }

  reset() {
    this.time = 0;
    this.history = [];
    this.active = false;
    this.chamberId = null;
    this.damageCooldown = 0;
    this.pulse = 0;
  }

  /**
   * Records player position, updates shadow along the delayed path,
   * and returns true if the shadow damaged the player this frame.
   */
  update(dt, player, chamberId) {
    this.time += dt;
    this.pulse += dt * 5;

    if (this.damageCooldown > 0) {
      this.damageCooldown = Math.max(0, this.damageCooldown - dt);
    }

    // Record player position
    this.history.push({
      t: this.time,
      x: player.x,
      y: player.y,
      chamberId,
    });

    // Find the position from `this.delay` seconds ago
    const targetTime = this.time - this.delay;
    while (this.history.length > 2 && this.history[1].t <= targetTime) {
      this.history.shift();
    }

    if (this.history.length === 0 || this.history[0].t > targetTime) {
      this.active = false;
      return false;
    }

    const sample = this.history[0];
    this.active = true;
    this.chamberId = sample.chamberId;

    // Smoothly interpolate toward the delayed path point for fluid, eerie AI motion
    const followFactor = 1 - Math.exp(-10 * dt);
    if (this.x === 0 && this.y === 0) {
      this.x = sample.x;
      this.y = sample.y;
    } else {
      this.x += (sample.x - this.x) * followFactor;
      this.y += (sample.y - this.y) * followFactor;
    }

    // Damage detection only when shadow is in the same chamber as the player
    if (this.chamberId === chamberId && this.damageCooldown <= 0) {
      const dist = Math.hypot(player.x - this.x, player.y - this.y);
      if (dist < this.radius + player.radius * 0.65) {
        this.damageCooldown = 1.4;
        this.events?.emit('hazard:shadow', { x: this.x, y: this.y });
        return true;
      }
    }

    return false;
  }

  render(ctx, chamberId) {
    if (!this.active || this.chamberId !== chamberId) return;

    // Faint wispy trail showing the delayed path
    ctx.save();
    ctx.strokeStyle = 'rgba(88, 28, 135, 0.35)';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    let started = false;
    for (let i = 0; i < Math.min(this.history.length, 28); i++) {
      const p = this.history[i];
      if (p.chamberId !== chamberId) break;
      if (!started) {
        ctx.moveTo(p.x, p.y);
        started = true;
      } else {
        ctx.lineTo(p.x, p.y);
      }
    }
    ctx.stroke();

    // Shadow body & outer distortion aura
    const auraR = this.radius + 14 + Math.sin(this.pulse) * 4;
    const grad = ctx.createRadialGradient(this.x, this.y, 4, this.x, this.y, auraR);
    grad.addColorStop(0, 'rgba(15, 23, 42, 0.92)');
    grad.addColorStop(0.55, 'rgba(88, 28, 135, 0.55)');
    grad.addColorStop(1, 'rgba(88, 28, 135, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(this.x, this.y, auraR, 0, Math.PI * 2);
    ctx.fill();

    // Dark core
    ctx.fillStyle = '#09090b';
    ctx.strokeStyle = '#a855f7';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(this.x, this.y, this.radius * 0.78, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Glowing eyes
    ctx.fillStyle = '#e879f9';
    ctx.beginPath();
    ctx.arc(this.x - 6, this.y - 2, 2.8, 0, Math.PI * 2);
    ctx.arc(this.x + 6, this.y - 2, 2.8, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }
}
