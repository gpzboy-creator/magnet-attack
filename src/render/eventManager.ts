/**
 * Isometric renderer for the Venue Event Manager ("מנהל אירוע"):
 * sharp dark suit, white dress shirt, red tie, earpiece, clipboard in hand, role tag,
 * and floating Hebrew speech bubbles (event coordination, stern warnings, or hostile harassment).
 */

import { worldToIso } from '../game/rules';
import type { EventManagerState } from '../game/eventManager';

export function pushEventManager(
  drawables: Array<{ sortY: number; draw: () => void }>,
  ctx: CanvasRenderingContext2D,
  originX: number,
  originY: number,
  mgr: EventManagerState
) {
  const iso = worldToIso(mgr.x, mgr.y);
  drawables.push({
    sortY: iso.y + 4,
    draw: () => {
      const sx = originX + iso.x;
      const sy = originY + iso.y;
      const step = Math.sin(mgr.stride) * 3;
      const hostile = mgr.mood === 'hostile';
      const warning = mgr.mood === 'warning';

      ctx.save();
      // Ground shadow + subtle warning/hostile ring under feet
      ctx.fillStyle = hostile ? 'rgba(220, 38, 38, 0.32)' : warning ? 'rgba(245, 158, 11, 0.28)' : 'rgba(15, 23, 42, 0.42)';
      ctx.beginPath();
      ctx.ellipse(sx, sy + 2, hostile ? 18 : 13, hostile ? 8.5 : 6.2, 0, 0, Math.PI * 2);
      ctx.fill();
      if (hostile || warning) {
        ctx.strokeStyle = hostile ? '#ef4444' : '#f59e0b';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }

      // Legs (dark suit trousers)
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 4.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(sx - 3.5, sy - 14);
      ctx.lineTo(sx - 4, sy - 2 + step);
      ctx.moveTo(sx + 3.5, sy - 14);
      ctx.lineTo(sx + 4, sy - 2 - step);
      ctx.stroke();

      // Tailored suit jacket
      ctx.fillStyle = '#1e293b';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.roundRect(sx - 9, sy - 34, 18, 21, [4]);
      ctx.fill();
      ctx.stroke();

      // White shirt V + tie
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.moveTo(sx - 3.5, sy - 34);
      ctx.lineTo(sx + 3.5, sy - 34);
      ctx.lineTo(sx, sy - 24);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = hostile ? '#dc2626' : '#38bdf8';
      ctx.fillRect(sx - 1, sy - 32, 2, 10);

      // Clipboard in hand
      const clipX = sx + mgr.facing * 10;
      ctx.fillStyle = '#92400e';
      ctx.strokeStyle = '#451a03';
      ctx.lineWidth = 1;
      ctx.fillRect(clipX - 3.5, sy - 25, 7, 9);
      ctx.strokeRect(clipX - 3.5, sy - 25, 7, 9);
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(clipX - 2.3, sy - 23.5, 4.6, 6);

      // Head + neat hair + earpiece
      ctx.fillStyle = '#f1c29b';
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.arc(sx, sy - 41, 6.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.arc(sx, sy - 43.2, 6.5, Math.PI, Math.PI * 2);
      ctx.fill();
      // Earpiece wire
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(sx + mgr.facing * 5, sy - 40);
      ctx.lineTo(sx + mgr.facing * 4, sy - 33);
      ctx.stroke();

      // Role tag pill
      const roleTag = hostile
        ? '😠 מנהל אירוע (מתנכל!)'
        : warning
        ? `⚠️ מנהל אירוע (${Math.ceil(mgr.warningTimer)} שנ׳)`
        : '📋 מנהל אירוע';
      ctx.font = 'bold 8px "Heebo", sans-serif';
      const tagW = Math.max(66, Math.ceil(ctx.measureText(roleTag).width) + 12);
      ctx.fillStyle = hostile ? 'rgba(127, 29, 29, 0.94)' : 'rgba(15, 23, 42, 0.88)';
      ctx.strokeStyle = hostile ? '#ef4444' : warning ? '#f59e0b' : '#38bdf8';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.roundRect(sx - tagW / 2, sy - 64, tagW, 14, [4]);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = hostile ? '#fecaca' : warning ? '#fde68a' : '#e0f2fe';
      ctx.textAlign = 'center';
      ctx.fillText(roleTag, sx, sy - 54);

      // Floating speech bubble
      if (mgr.bubbleText) {
        ctx.font = 'bold 8.5px "Heebo", sans-serif';
        const bw = Math.min(240, Math.max(90, Math.ceil(ctx.measureText(mgr.bubbleText).width) + 16));
        ctx.fillStyle = hostile ? 'rgba(127, 29, 29, 0.95)' : 'rgba(15, 23, 42, 0.94)';
        ctx.strokeStyle = hostile ? '#fca5a5' : warning ? '#fbbf24' : '#94a3b8';
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.roundRect(sx - bw / 2, sy - 86, bw, 18, [6]);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#f8fafc';
        ctx.fillText(mgr.bubbleText, sx, sy - 74);
      }
      ctx.restore();
    },
  });
}
