/**
 * Venue cleaner + dropped waiter tray spills (placeholder visuals until PixelLab cleaner sprite is
 * generated; logic in src/game/napkinCleaner.ts).
 */

import { worldToIso } from '../game/rules';
import type { NapkinCleanerState } from '../game/napkinCleaner';

export function pushNapkinCleaner(
  drawables: Array<{ sortY: number; draw: () => void }>,
  ctx: CanvasRenderingContext2D,
  originX: number,
  originY: number,
  cleaner: NapkinCleanerState
) {
  // 1. Dropped waiter tray spills on the floor (champagne puddle + glass shards or fallen food plate)
  for (const sp of cleaner.spills) {
    const iso = worldToIso(sp.x, sp.y);
    drawables.push({
      sortY: iso.y - 3,
      draw: () => {
        const sx = originX + iso.x;
        const sy = originY + iso.y;
        ctx.save();
        if (sp.kind === 'champagne') {
          ctx.fillStyle = 'rgba(253, 224, 71, 0.45)';
          ctx.beginPath();
          ctx.ellipse(sx, sy, 15, 7.5, 0.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = 'rgba(224, 242, 254, 0.85)';
          ctx.fillRect(sx - 6, sy - 2, 3, 2);
          ctx.fillRect(sx + 4, sy + 1, 2.5, 2);
        } else {
          ctx.fillStyle = 'rgba(180, 83, 9, 0.45)';
          ctx.beginPath();
          ctx.ellipse(sx, sy, 14, 7, -0.15, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#f8fafc';
          ctx.beginPath();
          ctx.ellipse(sx - 2, sy - 1, 6, 3.2, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#7c2d12';
          ctx.fillRect(sx + 3, sy - 2, 4, 3);
        }
        ctx.restore();
      },
    });
  }

  // 2. The venue cleaner figure (hidden when offstage)
  if (cleaner.mode === 'offstage') return;
  const iso = worldToIso(cleaner.x, cleaner.y);
  drawables.push({
    sortY: iso.y,
    draw: () => {
      const sx = originX + iso.x;
      const sy = originY + iso.y;
      const bob = Math.sin(cleaner.sweepPhase) * 2;
      const sweep = cleaner.mode === 'working' ? Math.sin(cleaner.sweepPhase * 1.4) * 9 : 0;

      ctx.save();
      ctx.fillStyle = 'rgba(15, 23, 42, 0.45)';
      ctx.beginPath();
      ctx.ellipse(sx, sy, 12, 6, 0, 0, Math.PI * 2);
      ctx.fill();

      // Dark slate work trousers + navy venue crew polo + utility belt
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(sx - 6, sy - 18 + bob * 0.3, 5, 18);
      ctx.fillRect(sx + 1, sy - 18 - bob * 0.3, 5, 18);
      ctx.fillStyle = '#1e3a5f';
      ctx.fillRect(sx - 9, sy - 38 + bob, 18, 20);
      ctx.fillStyle = '#334155';
      ctx.fillRect(sx - 9, sy - 20 + bob, 18, 3);

      // Head + dark cap
      ctx.fillStyle = '#d6a27c';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(sx, sy - 46 + bob, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.arc(sx, sy - 48 + bob, 7.4, Math.PI, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(sx - 3, sy - 49 + bob, 11, 2.2);

      // Push broom / mop sweeping side to side
      const broomX = sx + 14 + sweep;
      const broomY = sy + 2;
      ctx.strokeStyle = '#b45309';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(sx + 5, sy - 33 + bob);
      ctx.lineTo(broomX, broomY - 3);
      ctx.stroke();

      ctx.fillStyle = cleaner.task === 'spill' ? '#38bdf8' : '#92400e';
      ctx.fillRect(broomX - 8, broomY - 6, 16, 3.5);
      ctx.fillStyle = cleaner.task === 'spill' ? '#e0f2fe' : '#f59e0b';
      ctx.fillRect(broomX - 9, broomY - 2.5, 18, 4.5);
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = 0.8;
      ctx.strokeRect(broomX - 9, broomY - 2.5, 18, 4.5);

      ctx.strokeStyle = '#1e3a5f';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(sx + 7, sy - 34 + bob);
      ctx.lineTo(sx + 10 + sweep * 0.35, sy - 24 + bob);
      ctx.stroke();
      ctx.restore();
    },
  });
}
