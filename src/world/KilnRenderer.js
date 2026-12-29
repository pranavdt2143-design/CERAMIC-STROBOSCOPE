/**
 * Renders the kiln chamber environment: staggered masonry floor tiles,
 * beveled stone walls and pillars, pottery props, interactive stations,
 * and dynamic radial lighting with atmospheric vignette.
 */
export function renderKilnFloor(ctx, chamber, width, height) {
  ctx.fillStyle = chamber.floorBase;
  ctx.fillRect(0, 0, width, height);

  const tileW = 64;
  const tileH = 44;

  // Staggered brick/stone tiles
  for (let row = 0; row * tileH < height; row++) {
    const offset = row % 2 === 0 ? 0 : tileW / 2;
    for (let col = -1; col * tileW < width + tileW; col++) {
      const x = col * tileW + offset;
      const y = row * tileH;
      const hash = ((row * 31 + col * 17) & 7);
      if (hash < 3) {
        ctx.fillStyle = chamber.floorAlt;
        ctx.fillRect(x + 2, y + 2, tileW - 4, tileH - 4);
      }
      ctx.strokeStyle = chamber.mortarColor;
      ctx.lineWidth = 2;
      ctx.strokeRect(x, y, tileW, tileH);
    }
  }

  // Soot & ash patch near the firebox in the firing chamber
  if (chamber.id === 'firing') {
    const ash = ctx.createRadialGradient(180, height / 2, 20, 220, height / 2, 240);
    ash.addColorStop(0, 'rgba(12, 10, 9, 0.55)');
    ash.addColorStop(1, 'rgba(12, 10, 9, 0)');
    ctx.fillStyle = ash;
    ctx.fillRect(0, 0, width, height);
  }
}

export function renderKilnWalls(ctx, chamber) {
  for (const wall of chamber.walls) {
    // Contact shadow cast onto the floor
    ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
    ctx.fillRect(wall.x + 8, wall.y + 10, wall.w, wall.h);

    // Main wall body
    ctx.fillStyle = chamber.wallFace;
    ctx.fillRect(wall.x, wall.y, wall.w, wall.h);

    // Raised stone capstone
    ctx.fillStyle = chamber.wallTop;
    ctx.fillRect(wall.x + 4, wall.y + 4, Math.max(0, wall.w - 8), Math.max(0, wall.h - 10));

    // Top highlight bevel
    ctx.strokeStyle = chamber.wallEdge;
    ctx.lineWidth = 2;
    ctx.strokeRect(wall.x + 2, wall.y + 2, Math.max(0, wall.w - 4), Math.max(0, wall.h - 4));

    // Outer dark border
    ctx.strokeStyle = '#14110f';
    ctx.lineWidth = 3;
    ctx.strokeRect(wall.x, wall.y, wall.w, wall.h);
  }
}

export function renderPotteryProps(ctx, chamber) {
  for (const pot of chamber.pottery ?? []) {
    ctx.save();
    ctx.translate(pot.x, pot.y);

    // Contact shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
    ctx.beginPath();
    ctx.ellipse(4, 6, pot.r * 1.02, pot.r * 0.78, 0, 0, Math.PI * 2);
    ctx.fill();

    // Vessel body
    ctx.fillStyle = pot.color;
    ctx.strokeStyle = '#1c1917';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, pot.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Rim & opening
    if (pot.kind === 'amphora') {
      ctx.fillStyle = '#291a14';
      ctx.beginPath();
      ctx.arc(0, -1, pot.r * 0.42, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#e7d5c9';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(0, -1, pot.r * 0.52, 0, Math.PI * 2);
      ctx.stroke();
    } else if (pot.kind === 'bowl') {
      ctx.fillStyle = 'rgba(20, 14, 10, 0.55)';
      ctx.beginPath();
      ctx.arc(0, 0, pot.r * 0.65, 0, Math.PI * 2);
      ctx.fill();
    } else if (pot.kind === 'glazed') {
      // Specular sheen for glazed pottery
      ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
      ctx.beginPath();
      ctx.arc(-pot.r * 0.32, -pot.r * 0.32, pot.r * 0.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#111827';
      ctx.beginPath();
      ctx.arc(0, 0, pot.r * 0.34, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Raw unfired clay vessel
      ctx.fillStyle = 'rgba(60, 48, 38, 0.5)';
      ctx.beginPath();
      ctx.arc(0, 0, pot.r * 0.45, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }
}

export function renderInteractables(
  ctx,
  chamber,
  { activeItem, hoveredItem, temperature, glowTime, loadedClay, firedWare }
) {
  const pulse = 0.85 + Math.sin(glowTime * 3) * 0.15;

  for (const item of chamber.interactables) {
    const isHighlighted = item === activeItem || item === hoveredItem;

    // Contact shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
    ctx.fillRect(item.x + 5, item.y + 7, item.w, item.h);

    ctx.fillStyle = item.color;
    ctx.fillRect(item.x, item.y, item.w, item.h);

    if (item.type === 'firebox') {
      const heatRatio = Math.min(1, Math.max(0.25, temperature / 1200));
      ctx.fillStyle = `rgba(251, 146, 60, ${(0.35 + heatRatio * 0.58) * pulse})`;
      ctx.fillRect(item.x + 18, item.y + 18, item.w - 28, item.h - 36);
      // Iron grate bars
      ctx.strokeStyle = '#1c1917';
      ctx.lineWidth = 4;
      for (let i = 1; i <= 3; i++) {
        const y = item.y + (item.h / 4) * i;
        ctx.beginPath();
        ctx.moveTo(item.x + 16, y);
        ctx.lineTo(item.x + item.w - 10, y);
        ctx.stroke();
      }
    } else if (item.type === 'rack') {
      // Display loaded clay pots on the rack
      const slots = Math.min(5, loadedClay);
      for (let i = 0; i < slots; i++) {
        ctx.fillStyle = '#c8b6a6';
        ctx.beginPath();
        ctx.arc(item.x + 28 + i * 34, item.y + item.h / 2, 11, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (item.type === 'shelf') {
      // Display fired ware waiting to be collected
      const slots = Math.min(4, firedWare);
      for (let i = 0; i < slots; i++) {
        ctx.fillStyle = '#f59e0b';
        ctx.beginPath();
        ctx.arc(item.x + 34 + (i % 2) * 56, item.y + 44 + Math.floor(i / 2) * 60, 14, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (item.type === 'basin') {
      ctx.fillStyle = 'rgba(56, 189, 248, 0.35)';
      ctx.fillRect(item.x + 10, item.y + 10, item.w - 20, item.h - 20);
    }

    ctx.strokeStyle = isHighlighted ? '#fde047' : item.accent;
    ctx.lineWidth = isHighlighted ? 4 : 2;
    ctx.strokeRect(item.x, item.y, item.w, item.h);

    ctx.fillStyle = '#f8fafc';
    ctx.font = '600 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(item.label, item.x + item.w / 2, item.y + item.h / 2);
  }
}

export function renderKilnLighting(ctx, chamber, width, height, glowTime) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  for (const light of chamber.lights ?? []) {
    const flicker = light.flicker
      ? 0.88 + Math.sin(glowTime * 5 + light.x * 0.01) * 0.12
      : 1;
    const grad = ctx.createRadialGradient(
      light.x,
      light.y,
      10,
      light.x,
      light.y,
      light.radius * flicker
    );
    grad.addColorStop(0, light.color);
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
  }
  ctx.restore();

  // Soft edge vignette for depth and atmosphere
  const vig = ctx.createRadialGradient(
    width / 2,
    height / 2,
    height * 0.38,
    width / 2,
    height / 2,
    width * 0.65
  );
  vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
  vig.addColorStop(1, 'rgba(0, 0, 0, 0.48)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, width, height);
}
