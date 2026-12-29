/**
 * Player entity with keyboard + mouse movement, acceleration/friction physics,
 * procedural top-down animations, and dust particles.
 */
export class Player {
  constructor(x, y) {
    this.x = x;
    this.y = y;
    this.vx = 0;
    this.vy = 0;
    this.radius = 20;

    // Physics parameters (virtual units/sec)
    this.walkSpeed = 290;
    this.sprintSpeed = 420;
    this.acceleration = 2500;
    this.friction = 11;

    // Mouse click-to-move target (cleared when keyboard is pressed or reached)
    this.moveTarget = null;

    // Facing & animation state
    this.facing = 0;
    this.animState = 'idle'; // 'idle' | 'walk' | 'sprint' | 'interact'
    this.animTime = 0;
    this.interactTimer = 0;
    this.isSprinting = false;

    // Footstep dust particles
    this._stepTimer = 0;
    this._particles = [];
  }

  setPosition(x, y) {
    this.x = x;
    this.y = y;
    this.vx = 0;
    this.vy = 0;
    this.moveTarget = null;
  }

  setMoveTarget(x, y) {
    this.moveTarget = { x, y };
  }

  clearMoveTarget() {
    this.moveTarget = null;
  }

  triggerInteractAnimation() {
    this.interactTimer = 0.28;
    this.animState = 'interact';
  }

  /**
   * Updates velocity and position using a fixed timestep.
   */
  fixedUpdate(dt, input) {
    let inputX = 0;
    let inputY = 0;

    if (input.isDown('ArrowLeft') || input.isDown('KeyA')) inputX -= 1;
    if (input.isDown('ArrowRight') || input.isDown('KeyD')) inputX += 1;
    if (input.isDown('ArrowUp') || input.isDown('KeyW')) inputY -= 1;
    if (input.isDown('ArrowDown') || input.isDown('KeyS')) inputY += 1;

    this.isSprinting = input.isDown('ShiftLeft') || input.isDown('ShiftRight');
    const maxSpeed = this.isSprinting ? this.sprintSpeed : this.walkSpeed;

    let moveDirX = 0;
    let moveDirY = 0;
    let hasInput = false;

    if (inputX !== 0 || inputY !== 0) {
      // Keyboard overrides click-to-move
      this.moveTarget = null;
      const len = Math.hypot(inputX, inputY);
      moveDirX = inputX / len;
      moveDirY = inputY / len;
      hasInput = true;
    } else if (this.moveTarget) {
      const dx = this.moveTarget.x - this.x;
      const dy = this.moveTarget.y - this.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 10) {
        moveDirX = dx / dist;
        moveDirY = dy / dist;
        hasInput = true;
      } else {
        this.moveTarget = null;
      }
    }

    if (hasInput) {
      this.vx += moveDirX * this.acceleration * dt;
      this.vy += moveDirY * this.acceleration * dt;

      const speed = Math.hypot(this.vx, this.vy);
      if (speed > maxSpeed) {
        this.vx = (this.vx / speed) * maxSpeed;
        this.vy = (this.vy / speed) * maxSpeed;
      }
    } else {
      // Smooth exponential damping
      const damping = Math.exp(-this.friction * dt);
      this.vx *= damping;
      this.vy *= damping;
      if (Math.hypot(this.vx, this.vy) < 4) {
        this.vx = 0;
        this.vy = 0;
      }
    }

    this.x += this.vx * dt;
    this.y += this.vy * dt;

    // Facing always tracks the mouse cursor smoothly when pointer is on canvas
    const targetAngle = Math.atan2(
      input.pointer.y - this.y,
      input.pointer.x - this.x
    );
    const angleDiff = Math.atan2(
      Math.sin(targetAngle - this.facing),
      Math.cos(targetAngle - this.facing)
    );
    this.facing += angleDiff * Math.min(1, dt * 16);

    // Animation state & timers
    const currentSpeed = Math.hypot(this.vx, this.vy);
    if (this.interactTimer > 0) {
      this.interactTimer = Math.max(0, this.interactTimer - dt);
      this.animState = 'interact';
    } else if (currentSpeed > 25) {
      this.animState = this.isSprinting && currentSpeed > 290 ? 'sprint' : 'walk';
    } else {
      this.animState = 'idle';
    }

    this.animTime += dt * (this.animState === 'sprint' ? 14 : this.animState === 'walk' ? 9.5 : 3);

    // Emit footstep dust particles
    if (currentSpeed > 60) {
      this._stepTimer -= dt;
      if (this._stepTimer <= 0) {
        this._stepTimer = this.animState === 'sprint' ? 0.08 : 0.14;
        this._particles.push({
          x: this.x + (Math.random() - 0.5) * 14,
          y: this.y + (Math.random() - 0.5) * 14,
          r: 3 + Math.random() * 3,
          alpha: 0.45,
          life: 0.4,
          maxLife: 0.4,
        });
      }
    }

    for (let i = this._particles.length - 1; i >= 0; i--) {
      const p = this._particles[i];
      p.life -= dt;
      p.alpha = Math.max(0, (p.life / p.maxLife) * 0.45);
      p.r += dt * 8;
      if (p.life <= 0) this._particles.splice(i, 1);
    }
  }

  render(ctx) {
    // Draw click-to-move destination marker
    if (this.moveTarget) {
      ctx.save();
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.55)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(this.moveTarget.x, this.moveTarget.y, 8 + Math.sin(this.animTime * 1.5) * 2, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Draw footstep dust particles
    for (const p of this._particles) {
      ctx.fillStyle = `rgba(214, 195, 165, ${p.alpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }

    const speed = Math.hypot(this.vx, this.vy);
    const isMoving = speed > 25;
    const bob = isMoving ? Math.sin(this.animTime * 2) * 2.5 : Math.sin(this.animTime) * 1.2;
    const swing = isMoving ? Math.sin(this.animTime) * 7 : 0;
    const reach = this.interactTimer > 0 ? Math.sin((this.interactTimer / 0.28) * Math.PI) * 12 : 0;

    ctx.save();
    ctx.translate(this.x, this.y);

    // Ground shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
    ctx.beginPath();
    ctx.ellipse(0, 12, this.radius * 0.95, this.radius * 0.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Rotate character to face cursor
    ctx.rotate(this.facing);

    // Feet (alternating stride)
    ctx.fillStyle = '#451a03';
    ctx.beginPath();
    ctx.ellipse(swing, -9, 6, 4.5, 0, 0, Math.PI * 2);
    ctx.ellipse(-swing, 9, 6, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Hands (swing when walking, extend forward when interacting)
    ctx.fillStyle = '#fdba74';
    ctx.strokeStyle = '#7c2d12';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(10 - swing * 0.5 + reach, -15, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(10 + swing * 0.5 + reach, 15, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Torso / apron
    ctx.fillStyle = '#b45309';
    ctx.strokeStyle = '#451a03';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, bob * 0.2, this.radius - 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Head
    ctx.fillStyle = '#fed7aa';
    ctx.strokeStyle = '#7c2d12';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(2, 0, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Goggles / visor indicating facing direction
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(8, -7, 4, 5);
    ctx.fillRect(8, 2, 4, 5);

    ctx.restore();
  }
}
