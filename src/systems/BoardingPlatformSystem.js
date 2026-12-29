/**
 * Manages safe boarding gaps and retractable platforms that extend/activate
 * only while their linked spinning gear is frozen.
 */
export class BoardingPlatformSystem {
  constructor() {
    this.platformsByChamber = {
      tutorial: [
        {
          id: 'tut_bridge',
          gearId: 'tut_gear',
          label: 'Entry Bridge',
          x: 920,
          y: 334,
          w: 190,
          h: 52,
          extend: 0,
        },
      ],
      firing: [
        {
          id: 'bridge_west',
          gearId: 'gear_west',
          label: 'West Boarding Bridge',
          x: 260,
          y: 260,
          w: 170,
          h: 52,
          extend: 0, // 0 = retracted (gap), 1 = fully extended (safe)
        },
        {
          id: 'bridge_east',
          gearId: 'gear_east',
          label: 'East Boarding Bridge',
          x: 840,
          y: 416,
          w: 170,
          h: 52,
          extend: 0,
        },
      ],
      cooling: [
        {
          id: 'deck_north',
          gearId: 'gear_baffle_n',
          label: 'North Annealing Deck',
          x: 540,
          y: 162,
          w: 200,
          h: 52,
          extend: 0,
        },
        {
          id: 'deck_south',
          gearId: 'gear_baffle_s',
          label: 'South Annealing Deck',
          x: 540,
          y: 506,
          w: 200,
          h: 52,
          extend: 0,
        },
        {
          id: 'deck_east',
          gearId: 'gear_baffle_e',
          label: 'East Ware Bridge',
          x: 780,
          y: 334,
          w: 170,
          h: 52,
          extend: 0,
        },
      ],
      vault: [
        {
          id: 'vault_bridge_n',
          gearId: 'vault_g1',
          label: 'Vault Span North',
          x: 540,
          y: 160,
          w: 200,
          h: 52,
          extend: 0,
        },
        {
          id: 'vault_bridge_s',
          gearId: 'vault_g4',
          label: 'Vault Span South',
          x: 540,
          y: 508,
          w: 200,
          h: 52,
          extend: 0,
        },
      ],
      crucible: [
        { id: 'crucible_span_n', gearId: 'crucible_g1', label: 'Crucible Span North', x: 540, y: 184, w: 200, h: 48, extend: 0 },
        { id: 'crucible_span_s', gearId: 'crucible_g4', label: 'Crucible Span South', x: 540, y: 488, w: 200, h: 48, extend: 0 },
      ],
    };
  }

  getPlatforms(chamberId) {
    return this.platformsByChamber[chamberId] ?? [];
  }

  getActiveCount(chamberId) {
    return this.getPlatforms(chamberId).filter((p) => p.extend > 0.7).length;
  }

  reset() {
    for (const list of Object.values(this.platformsByChamber)) {
      for (const p of list) {
        p.extend = 0;
      }
    }
  }

  update(dt, chamberId, gearSystem) {
    const gears = gearSystem.getGears(chamberId);
    const gearMap = new Map(gears.map((g) => [g.id, g]));

    for (const p of this.getPlatforms(chamberId)) {
      const linked = gearMap.get(p.gearId);
      const isFrozen = linked ? linked.frozenTimer > 0 : false;
      const target = isFrozen ? 1 : 0;
      const speed = isFrozen ? 6.5 : 4.2;
      p.extend += (target - p.extend) * Math.min(1, dt * speed);
      if (Math.abs(target - p.extend) < 0.01) p.extend = target;
    }
  }

  render(ctx, chamberId) {
    for (const p of this.getPlatforms(chamberId)) {
      const isSafe = p.extend > 0.65;

      ctx.save();

      // Recessed gap pit beneath the platform
      ctx.fillStyle = '#090d14';
      ctx.fillRect(p.x, p.y, p.w, p.h);

      // Subtle diagonal hazard stripes when gap is open
      if (p.extend < 0.95) {
        ctx.save();
        ctx.beginPath();
        ctx.rect(p.x, p.y, p.w, p.h);
        ctx.clip();
        ctx.strokeStyle = `rgba(249, 115, 22, ${(0.28 * (1 - p.extend)).toFixed(3)})`;
        ctx.lineWidth = 6;
        for (let sx = p.x - p.h; sx < p.x + p.w + p.h; sx += 20) {
          ctx.beginPath();
          ctx.moveTo(sx, p.y + p.h);
          ctx.lineTo(sx + p.h, p.y);
          ctx.stroke();
        }
        ctx.restore();
      }

      // Extending safe steel platform deck (slides out from both ends)
      if (p.extend > 0.02) {
        const halfW = (p.w / 2) * p.extend;
        ctx.fillStyle = isSafe ? '#0e7490' : '#334155';
        ctx.fillRect(p.x, p.y + 3, halfW, p.h - 6);
        ctx.fillRect(p.x + p.w - halfW, p.y + 3, halfW, p.h - 6);

        // Glowing deck edge rails
        ctx.fillStyle = isSafe ? '#7dd3fc' : '#94a3b8';
        ctx.fillRect(p.x, p.y + 3, halfW, 3);
        ctx.fillRect(p.x, p.y + p.h - 6, halfW, 3);
        ctx.fillRect(p.x + p.w - halfW, p.y + 3, halfW, 3);
        ctx.fillRect(p.x + p.w - halfW, p.y + p.h - 6, halfW, 3);
      }

      // Outer border
      ctx.strokeStyle = isSafe ? '#38bdf8' : 'rgba(249, 115, 22, 0.55)';
      ctx.lineWidth = isSafe ? 2.5 : 1.5;
      ctx.strokeRect(p.x, p.y, p.w, p.h);

      // Status label
      ctx.fillStyle = isSafe ? '#e0f2fe' : '#fdba74';
      ctx.font = '600 11px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(
        isSafe ? 'SAFE BOARDING' : 'LOCKED (FREEZE GEAR)',
        p.x + p.w / 2,
        p.y + p.h / 2
      );

      ctx.restore();
    }
  }
}
