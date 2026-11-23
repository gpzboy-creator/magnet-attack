/**
 * Double swinging kitchen doors on the hall wall + 4 wooden X-frame folding tray stands ("חמורים")
 * with black oval catering trays and white porcelain plates (beef, chicken, fish, leftovers).
 * Placeholder procedural art ready to swap for PixelLab sprites once generated (see docs/JOURNAL.md).
 */

import { worldToIso } from '../game/rules';
import { KITCHEN_DOORS, type ServedPlate, type TrayStand } from '../game/kitchenService';

function drawPlate(ctx: CanvasRenderingContext2D, x: number, y: number, plate: ServedPlate) {
  // White oval porcelain plate
  ctx.fillStyle = '#f8fafc';
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.ellipse(x, y, 5.2, 3.1, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  if (plate.state === 'leftover') {
    // Crumbs & sauce smears
    ctx.fillStyle = 'rgba(180, 83, 9, 0.45)';
    ctx.beginPath();
    ctx.ellipse(x - 1, y, 2.5, 1.3, 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#64748b';
    ctx.fillRect(x + 1, y - 1, 2, 1);
    return;
  }

  // Full dish: beef (rich brown), chicken (golden amber), fish (salmon pink)
  ctx.fillStyle =
    plate.dish === 'beef' ? '#7c2d12' : plate.dish === 'chicken' ? '#d97706' : '#fb7185';
  ctx.beginPath();
  ctx.ellipse(x - 0.8, y, 2.8, 1.7, 0, 0, Math.PI * 2);
  ctx.fill();
  // Green garnish dot
  ctx.fillStyle = '#22c55e';
  ctx.fillRect(x + 1.5, y - 0.8, 1.6, 1.4);
}

/** Draw an oval black catering tray with 0–4 plates on it (reused on stands and carried by waiters). */
export function drawOvalFoodTray(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  plates: readonly ServedPlate[]
) {
  ctx.fillStyle = '#1f2937';
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.ellipse(cx, cy, 13, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.strokeStyle = '#475569';
  ctx.lineWidth = 0.7;
  ctx.beginPath();
  ctx.ellipse(cx, cy, 11.2, 5.6, 0, 0, Math.PI * 2);
  ctx.stroke();

  const offsets = [
    [-5, -1.6],
    [5, -1.6],
    [-4.5, 2.2],
    [4.5, 2.2],
  ];
  for (let i = 0; i < Math.min(4, plates.length); i++) {
    drawPlate(ctx, cx + offsets[i][0], cy + offsets[i][1], plates[i]);
  }
}

export function pushKitchenService(
  drawables: Array<{ sortY: number; draw: () => void }>,
  ctx: CanvasRenderingContext2D,
  originX: number,
  originY: number,
  stands: readonly TrayStand[],
  waiterNearDoor: boolean
) {
  // 1. Double swinging kitchen doors on the west back-of-house hall wall (beside the dining tables)
  const doorIso = worldToIso(KITCHEN_DOORS.x, KITCHEN_DOORS.y);
  drawables.push({
    sortY: doorIso.y,
    draw: () => {
      const topL = worldToIso(KITCHEN_DOORS.x, KITCHEN_DOORS.y - 26, 66);
      const topR = worldToIso(KITCHEN_DOORS.x, KITCHEN_DOORS.y + 26, 66);
      const botL = worldToIso(KITCHEN_DOORS.x, KITCHEN_DOORS.y - 26, 0);
      const botR = worldToIso(KITCHEN_DOORS.x, KITCHEN_DOORS.y + 26, 0);
      const midT = worldToIso(KITCHEN_DOORS.x, KITCHEN_DOORS.y, 66);
      const midB = worldToIso(KITCHEN_DOORS.x, KITCHEN_DOORS.y, 0);
      const swing = waiterNearDoor ? 9 : 0;

      ctx.save();
      // Door frame
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.moveTo(originX + botL.x, originY + botL.y);
      ctx.lineTo(originX + botR.x, originY + botR.y);
      ctx.lineTo(originX + topR.x, originY + topR.y);
      ctx.lineTo(originX + topL.x, originY + topL.y);
      ctx.closePath();
      ctx.fill();

      // Left & right swinging leaves (brushed stainless steel with round porthole windows)
      const leaves = [
        [botL, midB, midT, topL],
        [midB, botR, topR, midT],
      ];
      leaves.forEach(([a, b, c, d], idx) => {
        const sx = idx === 0 ? swing : -swing * 0.6;
        ctx.fillStyle = '#cbd5e1';
        ctx.strokeStyle = '#334155';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(originX + a.x, originY + a.y);
        ctx.lineTo(originX + b.x + sx, originY + b.y);
        ctx.lineTo(originX + c.x + sx, originY + c.y);
        ctx.lineTo(originX + d.x, originY + d.y);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Porthole window
        const wx = originX + (a.x + b.x + c.x + d.x) / 4 + sx * 0.5;
        const wy = originY + (a.y + b.y + c.y + d.y) / 4 - 8;
        ctx.fillStyle = '#1e293b';
        ctx.beginPath();
        ctx.arc(wx, wy, 4.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#94a3b8';
        ctx.lineWidth = 1;
        ctx.stroke();
      });

      // Overhead kitchen sign
      const signIso = worldToIso(KITCHEN_DOORS.x, KITCHEN_DOORS.y, 76);
      const sx = originX + signIso.x;
      const sy = originY + signIso.y;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.roundRect(sx - 24, sy - 9, 48, 14, [4]);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fef08a';
      ctx.font = 'bold 8px "Heebo", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('🍽️ מטבח', sx, sy + 1);
      ctx.restore();
    },
  });

  // 2. Four mahogany wooden X-frame folding tray stands ("חמורים")
  for (const st of stands) {
    const baseIso = worldToIso(st.x, st.y, 0);
    drawables.push({
      sortY: baseIso.y,
      draw: () => {
        const bx = originX + baseIso.x;
        const by = originY + baseIso.y;
        ctx.save();
        // Shadow
        ctx.fillStyle = 'rgba(15, 23, 42, 0.35)';
        ctx.beginPath();
        ctx.ellipse(bx, by + 1, 10, 5, 0, 0, Math.PI * 2);
        ctx.fill();

        // Mahogany X-frame legs (matching reference photo)
        ctx.strokeStyle = '#5c1d1d';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(bx - 7, by + 2);
        ctx.lineTo(bx + 7, by - 24);
        ctx.moveTo(bx + 7, by + 2);
        ctx.lineTo(bx - 7, by - 24);
        ctx.stroke();

        // Rear X-legs slightly darker
        ctx.strokeStyle = '#3f1212';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(bx - 5, by - 2);
        ctx.lineTo(bx + 5, by - 27);
        ctx.moveTo(bx + 5, by - 2);
        ctx.lineTo(bx - 5, by - 27);
        ctx.stroke();

        // Top wooden rails + fabric support straps
        ctx.strokeStyle = '#7c2d12';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(bx - 8, by - 24);
        ctx.lineTo(bx + 8, by - 24);
        ctx.stroke();
        ctx.strokeStyle = '#292524';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(bx - 6, by - 25.5);
        ctx.lineTo(bx + 6, by - 25.5);
        ctx.stroke();

        // Resting black oval catering tray if plates are staged on this stand
        if (st.trayPlates.length > 0) {
          drawOvalFoodTray(ctx, bx, by - 28, st.trayPlates);
        }
        ctx.restore();
      },
    });
  }
}
