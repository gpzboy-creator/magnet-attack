/**
 * The couple shoot's marks (coupleShoot.ts): dashed gold rings on the floor for ALL remaining
 * corners simultaneously (with each spot's label), and a live shot counter ("📸 צלם! 1/3") over the
 * couple while they pose at a ring's center.
 */

import { worldToIso } from '../game/rules';
import { COUPLE_CORNERS, COUPLE_SHOOT, cornerRing, type CoupleShootActor, type CoupleShootController } from '../game/coupleShoot';
import { SUITE_SPOTS } from '../game/venueRooms';

import type { Drawable } from './drawable';

function ring(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, live: boolean) {
  ctx.save();
  ctx.fillStyle = live ? 'rgba(250, 204, 21, 0.28)' : 'rgba(250, 204, 21, 0.14)';
  ctx.beginPath();
  ctx.ellipse(x, y, r, r / 2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = live ? 3 : 2;
  ctx.setLineDash([9, 7]);
  ctx.lineDashOffset = -performance.now() / 60;
  ctx.stroke();
  ctx.restore();
}

function tag(ctx: CanvasRenderingContext2D, x: number, y: number, text: string, bg: string) {
  ctx.save();
  ctx.font = 'bold 15px "Heebo", sans-serif';
  ctx.direction = 'rtl';
  ctx.textAlign = 'center';
  const w = ctx.measureText(text).width + 22;
  ctx.fillStyle = bg;
  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(Math.round(x - w / 2), Math.round(y - 14), Math.round(w), 26, 8);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.fillText(text, x, y + 5);
  ctx.restore();
}

export function pushCoupleShootMarks(
  drawables: Drawable[],
  ctx: CanvasRenderingContext2D,
  originX: number,
  originY: number,
  shoot: CoupleShootController,
  couple: CoupleShootActor[]
) {
  const at = (x: number, y: number) => {
    const p = worldToIso(x, y);
    return { x: originX + p.x, y: originY + p.y, sortY: p.y };
  };
  if (shoot.stage === 'car_wait' && couple.length >= 2) {
    const p = at((couple[0].x + couple[1].x) / 2, (couple[0].y + couple[1].y) / 2);
    drawables.push({ sortY: p.sortY - 60, draw: () => ring(ctx, p.x, p.y, 44, true) });
    drawables.push({
      sortY: p.sortY + 400,
      draw: () => tag(ctx, p.x, p.y - 118, `🚗📸 צלם ליד האוטו! ${shoot.carShots}/${COUPLE_SHOOT.carShots}`, 'rgba(161, 98, 7, 0.94)'),
    });
    return;
  }
  if (shoot.stage === 'bride') {
    const p = at(SUITE_SPOTS.bride.x, SUITE_SPOTS.bride.y);
    drawables.push({ sortY: p.sortY - 60, draw: () => ring(ctx, p.x, p.y, 34, true) });
    return;
  }
  if (shoot.stage !== 'tour') return;
  const live = shoot.activeCorner(couple);
  for (const c of COUPLE_CORNERS) {
    if (shoot.cornersDone.has(c.id)) continue;
    const spot = cornerRing(c);
    const p = at(spot.x, spot.y);
    const isLive = live?.id === c.id;
    const taken = shoot.cornerShotsOf(c.id);
    drawables.push({ sortY: p.sortY - 60, draw: () => ring(ctx, p.x, p.y, COUPLE_SHOOT.cornerRadius, isLive) });
    if (!isLive) {
      const label = taken > 0 ? `📍 ${c.nameHe} (${taken}/${COUPLE_SHOOT.cornerShots})` : `📍 ${c.nameHe}`;
      drawables.push({ sortY: p.sortY + 120, draw: () => tag(ctx, p.x, p.y - 34, label, 'rgba(28, 25, 23, 0.85)') });
    }
  }
  if (live && couple.length >= 2) {
    const taken = shoot.cornerShotsOf(live.id);
    const p = at((couple[0].x + couple[1].x) / 2, (couple[0].y + couple[1].y) / 2);
    drawables.push({
      sortY: p.sortY + 400,
      draw: () => tag(ctx, p.x, p.y - 118, `📸 צלם! ${taken}/${COUPLE_SHOOT.cornerShots}`, 'rgba(161, 98, 7, 0.94)'),
    });
  }
}
