/**
 * Raised DJ stage, animated LED video wall, DJ character sprites/animations, and cyan LED console
 * (moved out of IsoArenaCanvas.tsx — area 1 in docs/REFACTOR_MAP.md).
 */

import { worldToIso } from '../game/rules';
import { DJ_SET, PROP_SPRITES, drawPropSprite, type PropName } from '../game/venueProps';
import { drawDjLedWall } from '../game/venuePixelArt';
import { djFrame, type DjState } from '../game/djNapkins';

export interface DjSprites {
  sheet: HTMLImageElement | null;
  animSheet: HTMLImageElement | null;
}

export function loadDjSprites(base: string, alive: () => boolean): DjSprites {
  const sprites: DjSprites = { sheet: null, animSheet: null };

  // DJ (PixelLab hi-bit, 8 rotations S,SE,E,NE,N,NW,W,SW in 168px cells)
  const rotImg = new Image();
  rotImg.onload = () => {
    if (alive()) sprites.sheet = rotImg;
  };
  rotImg.src = `${base}assets/characters/dj-rotations.png`;

  // DJ animations: row 0 = hands on the mixer (loop), row 1 = overhead napkin throw, row 2 = headphone cue; 236px cells, feet at y=201
  const animImg = new Image();
  animImg.onload = () => {
    if (alive()) sprites.animSheet = animImg;
  };
  animImg.src = `${base}assets/characters/dj-anim2.png`;

  return sprites;
}

export function pushDjSet(
  drawables: Array<{ sortY: number; draw: () => void }>,
  ctx: CanvasRenderingContext2D,
  originX: number,
  originY: number,
  propImgs: ReadonlyMap<PropName, HTMLImageElement>,
  sprites: DjSprites,
  djState: DjState,
  discoBeatPhase: number,
  photographerScale: number,
  djBreak?: { active: boolean; x: number; y: number; direction: string }
) {
  const djFront = worldToIso((DJ_SET.stage.minX + DJ_SET.stage.maxX) / 2, DJ_SET.stage.maxY);

  const drawDjFigure = (fx: number, fy: number, walkingDir?: string) => {
    const djSheet = sprites.sheet;
    if (!djSheet) return false;
    // Same on-screen size as the photographer (166px PixelLab figure ≈ 236px photographer cell content)
    const k = (236 * (128 / 352) * (photographerScale || 1.25)) / 166;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    if (walkingDir) {
      const dirs = ['S', 'SE', 'E', 'NE', 'N', 'NW', 'W', 'SW'];
      const dirIdx = Math.max(0, dirs.indexOf(walkingDir));
      const cell = djSheet.height;
      const bob = Math.abs(Math.sin(discoBeatPhase * 4.5)) * 3.5;
      const w = cell * k;
      ctx.drawImage(djSheet, dirIdx * cell, 0, cell, cell, Math.round(fx - w / 2), Math.round(fy - w - bob), Math.round(w), Math.round(w));
      ctx.restore();
      return true;
    }
    // Between mixes he glances around the floor (static SW / SE rotations)
    const look = Math.floor(discoBeatPhase / 3.2) % 7;
    const djAnimSheet = sprites.animSheet;
    if (djAnimSheet && !(djState.mode === 'mixer' && (look === 3 || look === 6))) {
      const cell = 236;
      const row = djState.mode === 'throw' ? 1 : djState.mode === 'cue' ? 2 : 0;
      const f = djFrame(djState);
      const w = cell * k;
      ctx.drawImage(
        djAnimSheet,
        f * cell,
        row * cell,
        cell,
        cell,
        Math.round(fx - 118 * k),
        Math.round(fy - 201 * k),
        Math.round(w),
        Math.round(w)
      );
    } else {
      const cell = djSheet.height;
      const dirIdx = look === 3 ? 7 : look === 6 ? 1 : 0;
      const bob = Math.abs(Math.sin(discoBeatPhase * 3)) * 2.5;
      const w = cell * k;
      ctx.drawImage(
        djSheet,
        dirIdx * cell,
        0,
        cell,
        cell,
        Math.round(fx - w / 2),
        Math.round(fy - w + bob),
        Math.round(w),
        Math.round(w)
      );
    }
    ctx.restore();
    return true;
  };

  drawables.push({
    sortY: djFront.y,
    draw: () => {
      const st = propImgs.get('djStage');
      const cn = propImgs.get('djConsole');
      if (!st || !cn) return; // sprites still loading
      drawPropSprite(ctx, st, PROP_SPRITES.djStage, originX, originY, DJ_SET.stage.minX, DJ_SET.stage.maxY);
      const w = DJ_SET.ledWall;
      drawDjLedWall(ctx, originX, originY, discoBeatPhase, w.x0, w.x1, w.y, w.z0, w.height);
      if (!djBreak?.active) {
        const feet = worldToIso(DJ_SET.feet.x, DJ_SET.feet.y, DJ_SET.stageZ);
        drawDjFigure(originX + feet.x, originY + feet.y);
      }
      drawPropSprite(ctx, cn, PROP_SPRITES.djConsole, originX, originY, DJ_SET.console.minX, DJ_SET.console.maxY, DJ_SET.stageZ);
    },
  });

  if (djBreak?.active) {
    const p = worldToIso(djBreak.x, djBreak.y);
    drawables.push({
      sortY: p.y,
      draw: () => { drawDjFigure(originX + p.x, originY + p.y, djBreak.direction); },
    });
  }
}
