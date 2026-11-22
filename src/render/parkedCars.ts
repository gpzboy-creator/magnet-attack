/**
 * Guests' parked cars (PixelLab sprites; moved out of IsoArenaCanvas.tsx): a soft shadow, then the
 * car, front toward the viewer (22.11; only the photographer's own car shows its trunk), at the same
 * pixel scale as the photographer's car. A car in an accessible stall shows a blue disabled-parking
 * permit inside the front windshield.
 */

import { worldToIso } from '../game/rules';
import { PARKED_CARS } from '../game/venueOutside';

/** Sprite pixels → screen: the renders are 270 px wide where the photographer's car is drawn 200 wide. */
const SPRITE_SCALE = 200 / 270;
/** The lower corner of the front windshield in a front-view car sprite (fractions of its width / height). */
const PERMIT_AT = { u: 0.36, v: 0.4 };

function drawPermit(ctx: CanvasRenderingContext2D, x: number, y: number) {
  ctx.fillStyle = '#1d4ed8';
  ctx.fillRect(Math.round(x - 5), Math.round(y - 5), 10, 10);
  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 1;
  ctx.strokeRect(Math.round(x - 5) + 0.5, Math.round(y - 5) + 0.5, 9, 9);
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 8px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('♿', x, y + 3);
}

export function pushParkedCars(
  drawables: Array<{ sortY: number; draw: () => void }>,
  ctx: CanvasRenderingContext2D,
  originX: number,
  originY: number,
  imgs: Map<string, HTMLImageElement>
) {
  for (const pc of PARKED_CARS) {
    const pIso = worldToIso(pc.x, pc.y);
    drawables.push({
      sortY: pIso.y + 30,
      draw: () => {
        const img = imgs.get(pc.sprite);
        const cx = originX + pIso.x;
        const cy = originY + pIso.y;
        ctx.save();
        ctx.fillStyle = 'rgba(5, 6, 10, 0.45)';
        ctx.beginPath();
        ctx.ellipse(cx - 4, cy + 6, 92, 44, 0, 0, Math.PI * 2);
        ctx.fill();
        if (img) {
          const w = img.width * SPRITE_SCALE;
          const h = img.height * SPRITE_SCALE;
          ctx.imageSmoothingEnabled = true;
          ctx.drawImage(img, Math.round(cx - w * 0.5), Math.round(cy - h * 0.6), Math.round(w), Math.round(h));
          if (pc.badge) drawPermit(ctx, cx - w * 0.5 + PERMIT_AT.u * w, cy - h * 0.6 + PERMIT_AT.v * h);
        }
        ctx.restore();
      },
    });
  }
}
