/**
 * Collapsible black camping wagon (matching the reference photo: black fabric body, steel X-frame,
 * 4 chunky wheels, front mesh pockets, telescopic pull handle, and printer/laptop/cutter visibly
 * loaded inside) + subtle neutral workstation setup preview when pulling inside the hall.
 */

import { worldToIso } from '../game/rules';
import { canSetupStationAt, type CampingWagonState } from '../game/campingWagon';

export function pushCampingWagon(
  drawables: Array<{ sortY: number; draw: () => void }>,
  ctx: CanvasRenderingContext2D,
  originX: number,
  originY: number,
  wagon: CampingWagonState,
  player: { x: number; y: number },
  discoBeatPhase: number
) {
  const iso = worldToIso(wagon.x, wagon.y);
  const loaded = wagon.stage === 'pulling' || wagon.stage === 'unloading';
  const busy = wagon.stage === 'loading' || wagon.stage === 'unloading';

  // 1. The collapsible black camping wagon itself
  drawables.push({
    sortY: iso.y,
    draw: () => {
      const sx = originX + iso.x;
      const sy = originY + iso.y;
      ctx.save();

      // Shadow
      ctx.fillStyle = 'rgba(15, 23, 42, 0.45)';
      ctx.beginPath();
      ctx.ellipse(sx, sy + 2, 22, 10, 0, 0, Math.PI * 2);
      ctx.fill();

      // Telescopic handle reaching toward the photographer when pulling
      if (wagon.stage === 'pulling') {
        const plIso = worldToIso(player.x, player.y, 24);
        ctx.strokeStyle = '#71717a';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(sx, sy - 10);
        ctx.lineTo(originX + plIso.x, originY + plIso.y);
        ctx.stroke();
      } else {
        // Upright telescopic handle when parked/at car
        ctx.strokeStyle = '#71717a';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(sx - 14, sy - 10);
        ctx.lineTo(sx - 20, sy - 30);
        ctx.stroke();
        ctx.strokeStyle = '#a1a1aa';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(sx - 21, sy - 32, 3.2, 0, Math.PI * 2);
        ctx.stroke();
      }

      // 4 chunky off-road wheels
      for (const [wx, wy] of [
        [-13, 1],
        [13, 1],
        [-11, -4],
        [11, -4],
      ]) {
        ctx.fillStyle = '#09090b';
        ctx.strokeStyle = '#52525b';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(sx + wx, sy + wy, 4.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      // Black collapsible fabric body
      ctx.fillStyle = '#18181b';
      ctx.strokeStyle = '#3f3f46';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(sx - 18, sy - 18, 36, 17, [3]);
      ctx.fill();
      ctx.stroke();

      // Steel X-frame side bars
      ctx.strokeStyle = '#52525b';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(sx - 15, sy - 16);
      ctx.lineTo(sx + 15, sy - 3);
      ctx.moveTo(sx + 15, sy - 16);
      ctx.lineTo(sx - 15, sy - 3);
      ctx.stroke();

      // Equipment peeking out of the wagon when loaded (printer + laptop + orange cutter)
      if (loaded) {
        // Thermal printer
        ctx.fillStyle = '#e2e8f0';
        ctx.strokeStyle = '#475569';
        ctx.lineWidth = 1;
        ctx.fillRect(sx - 14, sy - 25, 11, 8);
        ctx.strokeRect(sx - 14, sy - 25, 11, 8);
        // Laptop
        ctx.fillStyle = '#0ea5e9';
        ctx.fillRect(sx - 2, sy - 26, 10, 9);
        ctx.strokeRect(sx - 2, sy - 26, 10, 9);
        // Guillotine cutter
        ctx.fillStyle = '#f59e0b';
        ctx.fillRect(sx + 8, sy - 23, 8, 6);
      }

      // Action prompt pill above wagon
      const label =
        wagon.stage === 'at_car'
          ? '🛒 [E] העמס ציוד מהרכב'
          : busy
          ? wagon.stage === 'loading'
            ? `🛒 מעמיס... ${wagon.actionTimer.toFixed(1)} שנ'`
            : `🖨️ מקים עמדה... ${wagon.actionTimer.toFixed(1)} שנ'`
          : null;

      if (label) {
        ctx.font = 'bold 8px "Heebo", sans-serif';
        const pillW = Math.max(82, Math.ceil(ctx.measureText(label).width) + 14);
        ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
        ctx.strokeStyle = busy ? '#4ade80' : '#f59e0b';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.roundRect(sx - pillW / 2, sy - 44, pillW, 15, [5]);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = busy ? '#4ade80' : '#fef08a';
        ctx.textAlign = 'center';
        ctx.fillText(label, sx, sy - 34);
      }
      ctx.restore();
    },
  });

  // 2. Neutral workstation setup preview when pulling the wagon inside the hall
  if (wagon.stage === 'pulling' && canSetupStationAt(player.x, player.y)) {
    const px = player.x;
    const py = player.y - 34;
    const pIso = worldToIso(px, py, 0);
    drawables.push({
      sortY: pIso.y - 1,
      draw: () => {
        const sx = originX + pIso.x;
        const sy = originY + pIso.y;
        const pulse = 0.72 + 0.28 * Math.sin(discoBeatPhase * 4.5);
        ctx.save();
        ctx.strokeStyle = '#38bdf8';
        ctx.fillStyle = `rgba(56, 189, 248, ${(0.18 * pulse).toFixed(2)})`;
        ctx.lineWidth = 2;
        ctx.setLineDash([6, 4]);
        ctx.beginPath();
        ctx.ellipse(sx, sy, 52, 26, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.setLineDash([]);

        const label = '🖨️ [E] הקם עמדה כאן';
        ctx.font = 'bold 8.5px "Heebo", sans-serif';
        const pillW = Math.max(92, Math.ceil(ctx.measureText(label).width) + 14);
        ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.roundRect(sx - pillW / 2, sy - 36, pillW, 15, [5]);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#7dd3fc';
        ctx.textAlign = 'center';
        ctx.fillText(label, sx, sy - 26);
        ctx.restore();
      },
    });
  }
}
