/**
 * Screen-space warm ballroom vignette with per-context gradient caching.
 * Extracted from IsoArenaCanvas.tsx so the radial gradient is only allocated on resize, not 60x/sec.
 */

interface CachedVignette {
  w: number;
  h: number;
  grad: CanvasGradient;
}

const vignetteCache = new WeakMap<CanvasRenderingContext2D, CachedVignette>();

export function drawBallroomVignette(
  ctx: CanvasRenderingContext2D,
  viewW: number,
  viewH: number
): void {
  let cached = vignetteCache.get(ctx);
  if (!cached || cached.w !== viewW || cached.h !== viewH) {
    const grad = ctx.createRadialGradient(
      viewW * 0.5,
      viewH * 0.5,
      Math.min(viewW, viewH) * 0.36,
      viewW * 0.5,
      viewH * 0.5,
      Math.max(viewW, viewH) * 0.72
    );
    grad.addColorStop(0, 'rgba(0, 0, 0, 0)');
    grad.addColorStop(1, 'rgba(12, 6, 4, 0.42)');
    cached = { w: viewW, h: viewH, grad };
    vignetteCache.set(ctx, cached);
  }
  ctx.fillStyle = cached.grad;
  ctx.fillRect(0, 0, viewW, viewH);
}
