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
  speakerStack: HTMLImageElement | null;
}

export function loadDjSprites(base: string, alive: () => boolean): DjSprites {
  const sprites: DjSprites = { sheet: null, animSheet: null, speakerStack: null };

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

  // PixelLab PA speaker + subwoofer stack flanking both sides of the DJ stage
  const spkImg = new Image();
  spkImg.onload = () => {
    if (alive()) sprites.speakerStack = spkImg;
  };
  spkImg.src = `${base}assets/aistudio/dj-speaker-stack.png`;

  return sprites;
}

export const DJ_CHAT_LINES_HE: readonly string[] = [
  '🎧 אחי איזה קהל מטורף הערב! תכין פלאש לריקוד הבא!',
  '🔥 עוד שנייה אני זורק את הטראק שמרים את כל הדודים!',
  '📸 תצלם אותי גם עושה סקראץ׳, שיהיה לי לפרופיל!',
  '🎉 תגיד לי מתי להעיף מפיות על הקהל, אני מוכן!',
  '💃 הרחבה עולה באש! תן להם בוק של החיים!',
  '🔊 בסים חזקים מדי? אל תדאג, החצובה שלך תחזיק מעמד 😄',
];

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
  djBreak?: { active: boolean; x: number; y: number; direction: string },
  djChat?: { nearDj: boolean; bubbleText: string | null }
) {
  const stageBack = worldToIso((DJ_SET.stage.minX + DJ_SET.stage.maxX) / 2, DJ_SET.stage.minY + 4);
  const feetSort = worldToIso(DJ_SET.feet.x, DJ_SET.feet.y);
  const consoleFront = worldToIso((DJ_SET.console.minX + DJ_SET.console.maxX) / 2, DJ_SET.console.maxY);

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

  // Stage deck + LED wall (sorted at the back of the stage so anyone walking on stage renders on top!)
  drawables.push({
    sortY: stageBack.y - 30,
    draw: () => {
      const st = propImgs.get('djStage');
      if (!st) return;
      drawPropSprite(ctx, st, PROP_SPRITES.djStage, originX, originY, DJ_SET.stage.minX, DJ_SET.stage.maxY);
      const w = DJ_SET.ledWall;
      drawDjLedWall(ctx, originX, originY, discoBeatPhase, w.x0, w.x1, w.y, w.z0, w.height);
    },
  });

  // DJ figure on stage + optional chat bubble / [E] talk prompt
  if (!djBreak?.active) {
    drawables.push({
      sortY: feetSort.y,
      draw: () => {
        const feet = worldToIso(DJ_SET.feet.x, DJ_SET.feet.y, DJ_SET.stageZ);
        const fx = originX + feet.x;
        const fy = originY + feet.y;
        drawDjFigure(fx, fy);
        const pillText = djChat?.bubbleText ?? (djChat?.nearDj ? '🎧 [E] דבר עם הדיג׳יי' : null);
        if (pillText) {
          ctx.save();
          ctx.font = 'bold 10.5px "Heebo", sans-serif';
          ctx.textAlign = 'center';
          ctx.direction = 'rtl';
          const pw = Math.max(96, Math.ceil(ctx.measureText(pillText).width) + 18);
          ctx.fillStyle = djChat?.bubbleText ? 'rgba(15, 23, 42, 0.95)' : 'rgba(15, 23, 42, 0.88)';
          ctx.strokeStyle = djChat?.bubbleText ? '#38bdf8' : '#a855f7';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.roundRect(fx - pw / 2, fy - 118, pw, 20, [7]);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = djChat?.bubbleText ? '#e0f2fe' : '#e9d5ff';
          ctx.fillText(pillText, fx, fy - 104);
          ctx.restore();
        }
      },
    });
  }

  // DJ console (sorted at its own front edge so you can walk behind or in front of it on stage)
  drawables.push({
    sortY: consoleFront.y,
    draw: () => {
      const cn = propImgs.get('djConsole');
      if (!cn) return;
      drawPropSprite(ctx, cn, PROP_SPRITES.djConsole, originX, originY, DJ_SET.console.minX, DJ_SET.console.maxY, DJ_SET.stageZ);
    },
  });

  // Left & right PA speaker + subwoofer stacks flanking the DJ stage (with subtle bass thump)
  if (sprites.speakerStack) {
    const spkImg = sprites.speakerStack;
    const spots: Array<{ x: number; y: number; flip: boolean }> = [
      { x: DJ_SET.stage.minX - 18, y: DJ_SET.stage.maxY - 22, flip: false },
      { x: DJ_SET.stage.maxX + 18, y: DJ_SET.stage.maxY - 22, flip: true },
    ];
    for (const sp of spots) {
      const spIso = worldToIso(sp.x, sp.y, 0);
      drawables.push({
        sortY: spIso.y,
        draw: () => {
          const sx = originX + spIso.x;
          const sy = originY + spIso.y;
          const thump = 1 + 0.03 * Math.pow(Math.max(0, Math.sin(discoBeatPhase * 2)), 4);
          const drawW = 54 * thump;
          const drawH = (spkImg.naturalHeight / spkImg.naturalWidth) * drawW;
          ctx.save();
          ctx.fillStyle = 'rgba(10, 8, 20, 0.42)';
          ctx.beginPath();
          ctx.ellipse(sx, sy + 2, 24, 11, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.imageSmoothingEnabled = false;
          ctx.translate(sx, sy + 6);
          if (sp.flip) ctx.scale(-1, 1);
          ctx.drawImage(spkImg, Math.round(-drawW / 2), Math.round(-drawH), Math.round(drawW), Math.round(drawH));
          ctx.restore();
        },
      });
    }
  }

  if (djBreak?.active) {
    const p = worldToIso(djBreak.x, djBreak.y);
    drawables.push({
      sortY: p.y,
      draw: () => { drawDjFigure(originX + p.x, originY + p.y, djBreak.direction); },
    });
  }
}
