/**
 * Guests' parked cars (PixelLab sprites; moved out of IsoArenaCanvas.tsx): a soft shadow, then the
 * car, some front and some rear toward the viewer (22.11), at the same
 * pixel scale as the photographer's car. A car in an accessible stall shows a blue disabled-parking
 * permit inside the front windshield.
 */

import { worldToIso } from '../game/rules';
import { PARKED_CARS, PARKED_CAR_SPRITES } from '../game/venueOutside';

/** Sprite pixels → screen: the renders are 270 px wide where the photographer's car is drawn 200 wide. */
const SPRITE_SCALE = 200 / 270;
/** The front windshield's lower corner (fractions of the sprite's width / height), per view. */
const PERMIT_AT = { front: { u: 0.36, v: 0.4 }, rear: { u: 0.71, v: 0.17 } };

/** Preload all front and rear views so every randomized game has its sprites ready immediately. */
export function loadParkedCarImages(base: string, alive: () => boolean): Map<string, HTMLImageElement> {
  const imgs = new Map<string, HTMLImageElement>();
  for (const name of PARKED_CAR_SPRITES) {
    const views: Array<'front' | 'rear'> = name === 'wedding' ? ['front'] : ['front', 'rear'];
    for (const view of views) {
      const key = `${view}:${name}`;
      const file = view === 'rear' ? `parked-${name}` : `parked-front-${name}`;
      const img = new Image();
      img.onload = () => {
        if (alive()) imgs.set(key, img);
      };
      img.src = `${base}assets/aistudio/${file}.png`;
    }
  }
  return imgs;
}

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

const tintedCache = new Map<string, HTMLCanvasElement>();
function getCarDrawable(img: HTMLImageElement, cacheKey: string, filter?: string): HTMLImageElement | HTMLCanvasElement {
  if (!filter || typeof document === 'undefined') return img;
  const hit = tintedCache.get(cacheKey);
  if (hit) return hit;
  const c = document.createElement('canvas');
  c.width = img.width;
  c.height = img.height;
  const g = c.getContext('2d');
  if (!g) return img;
  g.filter = filter;
  g.drawImage(img, 0, 0);
  tintedCache.set(cacheKey, c);
  return c;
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
        const view = pc.rear ? 'rear' : 'front';
        const img = imgs.get(`${view}:${pc.sprite}`) ?? (pc.sprite === 'wedding' && pc.rear ? imgs.get('rear:white') : undefined);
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
          const src = getCarDrawable(img, `${view}:${pc.sprite}:${pc.filter ?? ''}`, pc.filter);
          ctx.imageSmoothingEnabled = true;
          ctx.drawImage(src, Math.round(cx - w * 0.5), Math.round(cy - h * 0.6), Math.round(w), Math.round(h));
          if (pc.sprite === 'wedding' && pc.rear) {
            // Festive pink/white wedding ribbons on the rear trunk when backed in
            ctx.strokeStyle = '#f472b6';
            ctx.lineWidth = 2.4;
            ctx.beginPath();
            ctx.moveTo(cx - 28, cy - 16);
            ctx.quadraticCurveTo(cx - 4, cy - 6, cx + 18, cy - 22);
            ctx.stroke();
            ctx.fillStyle = '#fdf2f8';
            ctx.beginPath();
            ctx.arc(cx - 4, cy - 10, 5, 0, Math.PI * 2);
            ctx.fill();
          }
          if (pc.badge) drawPermit(ctx, cx - w * 0.5 + PERMIT_AT[view].u * w, cy - h * 0.6 + PERMIT_AT[view].v * h);
        }
        ctx.restore();
      },
    });
  }
}
