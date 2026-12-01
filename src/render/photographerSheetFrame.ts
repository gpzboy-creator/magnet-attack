/**
 * Draw one frame of a PixelLab 9-frame photographer sheet (shoot, idle) at the photographer's feet,
 * with the same scale and foot registration as the standing frame (moved out of IsoArenaCanvas.tsx).
 */
import type { ShootFrame } from '../game/photographerShoot';

export function drawPhotographerSheetFrame(
  ctx: CanvasRenderingContext2D,
  canvas: HTMLCanvasElement,
  sf: ShootFrame,
  footX: number,
  footY: number,
  sw: number,
  sh: number
): void {
  ctx.save();
  ctx.translate(footX, footY);
  // Detailed hi-bit source: smooth when it's shrunk on screen, crisp pixels when enlarged
  ctx.imageSmoothingEnabled = Math.abs(ctx.getTransform().a) * (sh / sf.height) < 1;
  ctx.drawImage(canvas, sf.x, sf.y, sf.width, sf.height, -sf.anchorX * sw, -sf.anchorY * sh, sw, sh);
  ctx.restore();
}
