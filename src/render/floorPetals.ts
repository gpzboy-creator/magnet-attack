/**
 * Rose petals and metallic confetti scattered on the hall floor (moved out of IsoArenaCanvas.tsx as-is).
 */

import { worldToIso } from '../game/rules';

const PETAL_COLORS = ['#fda4af', '#f59e0b', '#38bdf8', '#f43f5e'];

const FLOOR_PETALS = Array.from({ length: 44 }, (_, i) => ({
  x: Math.cos(i * 1.9) * (35 + (i * 9) % 290),
  y: Math.sin(i * 2.3) * (35 + (i * 11) % 270),
  color: PETAL_COLORS[i % 4],
}));

export function drawFloorPetals(ctx: CanvasRenderingContext2D, originX: number, originY: number): void {
  for (const petal of FLOOR_PETALS) {
    const ptIso = worldToIso(petal.x, petal.y);
    ctx.fillStyle = petal.color;
    ctx.beginPath();
    ctx.ellipse(originX + ptIso.x, originY + ptIso.y, 3, 1.8, petal.x, 0, Math.PI * 2);
    ctx.fill();
  }
}
