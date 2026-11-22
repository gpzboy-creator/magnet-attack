/**
 * The DJ's napkins (moved out of IsoArenaCanvas.tsx): fluttering through the air, then lying on the
 * dance floor (state and timing in game/djNapkins.ts).
 */

import { worldToIso } from '../game/rules';
import { napkinAlpha, type Napkin } from '../game/djNapkins';

export function pushDjNapkins(
  drawables: Array<{ sortY: number; draw: () => void }>,
  ctx: CanvasRenderingContext2D,
  originX: number,
  originY: number,
  napkins: readonly Napkin[]
) {
  for (const n of napkins) {
    const ground = worldToIso(n.x, n.y, 0);
    const air = worldToIso(n.x, n.y, n.z);
    drawables.push({
      sortY: ground.y + (n.landedFor < 0 ? 40 : -2),
      draw: () => {
        ctx.save();
        ctx.globalAlpha = napkinAlpha(n);
        if (n.landedFor < 0) {
          ctx.fillStyle = 'rgba(0,0,0,0.25)';
          ctx.fillRect(Math.round(originX + ground.x - 2), Math.round(originY + ground.y - 1), 4, 2);
          ctx.translate(originX + air.x, originY + air.y);
          ctx.rotate(n.angle);
          ctx.scale(1, n.flutter);
          ctx.fillStyle = '#475569';
          ctx.fillRect(-5, -5, 10, 10);
          ctx.fillStyle = n.tint;
          ctx.fillRect(-4, -4, 8, 8);
          ctx.fillStyle = 'rgba(148,163,184,0.8)';
          ctx.fillRect(-4, 3, 8, 1);
        } else {
          const gx = Math.round(originX + ground.x);
          const gy = Math.round(originY + ground.y);
          ctx.fillStyle = n.tint;
          ctx.strokeStyle = 'rgba(71,85,105,0.9)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(gx - 7, gy);
          ctx.lineTo(gx, gy - 3.5);
          ctx.lineTo(gx + 7, gy);
          ctx.lineTo(gx, gy + 3.5);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }
        ctx.restore();
      },
    });
  }
}
