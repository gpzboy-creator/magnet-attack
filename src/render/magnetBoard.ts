/**
 * Standing tripod magnetic whiteboard with twinkling fairy-lights garland, attached mini photo
 * magnets, and conditional status micro-badge (moved out of IsoArenaCanvas.tsx — area 4 in
 * docs/REFACTOR_MAP.md).
 */

import { MAGNET_FRAMES, worldToIso, type MagnetFrameId } from '../game/rules';
import { BOARD_ZONE_EFFECTS, type BoardPlacementZone } from '../game/magnetBoardPlacement';

export interface MagnetBoardRenderState {
  isNearBoard: boolean;
  hasCutMagnetsToStick: boolean;
  availableMagnetsOnBoard: number;
  selectedFrame: MagnetFrameId;
  discoBeatPhase: number;
  zone?: BoardPlacementZone;
}

const MAGNET_PALETTE = [
  '#38bdf8',
  '#fb7185',
  '#a855f7',
  '#fbbf24',
  '#34d399',
  '#f97316',
  '#06b6d4',
  '#ec4899',
];

export function pushMagnetBoard(
  drawables: Array<{ sortY: number; draw: () => void }>,
  ctx: CanvasRenderingContext2D,
  originX: number,
  originY: number,
  pos: { x: number; y: number },
  state: MagnetBoardRenderState
) {
  const boardSortIso = worldToIso(pos.x, pos.y);
  drawables.push({
    sortY: boardSortIso.y,
    draw: () => {
      const bx = pos.x;
      const by = pos.y;
      const baseIso = worldToIso(bx, by, 0);

      const leftFoot = worldToIso(bx - 13, by + 11, 0);
      const rightFoot = worldToIso(bx + 13, by + 11, 0);
      const rearFoot = worldToIso(bx, by - 16, 0);

      const frameBL = worldToIso(bx - 14, by + 2, 28);
      const frameBR = worldToIso(bx + 14, by + 2, 28);
      const frameTL = worldToIso(bx - 14, by + 2, 82);
      const frameTR = worldToIso(bx + 14, by + 2, 82);
      const apex = worldToIso(bx, by - 2, 75);

      const { isNearBoard, hasCutMagnetsToStick, availableMagnetsOnBoard, selectedFrame, discoBeatPhase } = state;

      // Ground shadow & warm fairy-light floor pool
      ctx.fillStyle = 'rgba(20, 15, 12, 0.45)';
      ctx.beginPath();
      ctx.ellipse(
        originX + baseIso.x,
        originY + baseIso.y + 3,
        isNearBoard || hasCutMagnetsToStick ? 38 : 28,
        isNearBoard || hasCutMagnetsToStick ? 19 : 13,
        0,
        0,
        Math.PI * 2
      );
      ctx.fill();

      if (isNearBoard || hasCutMagnetsToStick || availableMagnetsOnBoard > 0) {
        ctx.fillStyle = hasCutMagnetsToStick
          ? 'rgba(74, 222, 128, 0.35)'
          : 'rgba(251, 191, 36, 0.25)';
        ctx.beginPath();
        ctx.ellipse(originX + baseIso.x, originY + baseIso.y + 3, 46, 23, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // Rear & Front Tripod Legs
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 3.6;
      ctx.beginPath();
      ctx.moveTo(originX + rearFoot.x, originY + rearFoot.y);
      ctx.lineTo(originX + apex.x, originY + apex.y);
      ctx.stroke();

      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 3.8;
      ctx.beginPath();
      ctx.moveTo(originX + leftFoot.x, originY + leftFoot.y);
      ctx.lineTo(originX + frameBL.x, originY + frameBL.y);
      ctx.lineTo(originX + frameTL.x, originY + frameTL.y);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(originX + rightFoot.x, originY + rightFoot.y);
      ctx.lineTo(originX + frameBR.x, originY + frameBR.y);
      ctx.lineTo(originX + frameTR.x, originY + frameTR.y);
      ctx.stroke();

      ctx.fillStyle = '#020617';
      for (const foot of [leftFoot, rightFoot, rearFoot]) {
        ctx.beginPath();
        ctx.arc(originX + foot.x, originY + foot.y, 3, 0, Math.PI * 2);
        ctx.fill();
      }

      const shelfL = worldToIso(bx - 11, by + 5, 22);
      const shelfR = worldToIso(bx + 11, by + 5, 22);
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(originX + shelfL.x, originY + shelfL.y);
      ctx.lineTo(originX + shelfR.x, originY + shelfR.y);
      ctx.stroke();

      // Crisp White Magnetic Whiteboard Surface
      ctx.beginPath();
      ctx.moveTo(originX + frameBL.x, originY + frameBL.y);
      ctx.lineTo(originX + frameBR.x, originY + frameBR.y);
      ctx.lineTo(originX + frameTR.x, originY + frameTR.y);
      ctx.lineTo(originX + frameTL.x, originY + frameTL.y);
      ctx.closePath();
      ctx.fillStyle = '#ffffff';
      ctx.fill();

      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 3.2;
      ctx.stroke();

      // Glossy whiteboard reflection
      const sheenTL = worldToIso(bx - 13, by + 2, 80);
      const sheenBR = worldToIso(bx + 13, by + 2, 30);
      const gloss = ctx.createLinearGradient(
        originX + sheenTL.x,
        originY + sheenTL.y,
        originX + sheenBR.x,
        originY + sheenBR.y
      );
      gloss.addColorStop(0, 'rgba(255, 255, 255, 0.45)');
      gloss.addColorStop(0.5, 'rgba(241, 245, 249, 0.1)');
      gloss.addColorStop(1, 'rgba(226, 232, 240, 0.35)');
      ctx.fillStyle = gloss;
      ctx.beginPath();
      ctx.moveTo(originX + frameBL.x, originY + frameBL.y);
      ctx.lineTo(originX + frameBR.x, originY + frameBR.y);
      ctx.lineTo(originX + frameTR.x, originY + frameTR.y);
      ctx.lineTo(originX + frameTL.x, originY + frameTL.y);
      ctx.closePath();
      ctx.fill();

      // Black Top Clamp Bar
      const clampBL = worldToIso(bx - 14, by + 2, 77);
      const clampBR = worldToIso(bx + 14, by + 2, 77);
      ctx.fillStyle = '#1e293b';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(originX + clampBL.x, originY + clampBL.y);
      ctx.lineTo(originX + clampBR.x, originY + clampBR.y);
      ctx.lineTo(originX + frameTR.x, originY + frameTR.y);
      ctx.lineTo(originX + frameTL.x, originY + frameTL.y);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Twinkling Warm Fairy Lights Garland wrapped around the Easel Frame
      const bulbCoords = [
        frameTL,
        worldToIso(bx - 7, by + 2, 83),
        worldToIso(bx, by + 2, 84),
        worldToIso(bx + 7, by + 2, 83),
        frameTR,
        worldToIso(bx - 14.5, by + 2, 65),
        worldToIso(bx + 14.5, by + 2, 65),
        worldToIso(bx - 14.5, by + 2, 46),
        worldToIso(bx + 14.5, by + 2, 46),
      ];
      for (let bIdx = 0; bIdx < bulbCoords.length; bIdx++) {
        const bIso = bulbCoords[bIdx];
        const twinkle = 0.65 + 0.35 * Math.sin(discoBeatPhase * 3.5 + bIdx * 1.3);
        ctx.fillStyle = `rgba(253, 224, 71, ${twinkle.toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(originX + bIso.x, originY + bIso.y, 2.3, 0, Math.PI * 2);
        ctx.fill();
      }

      // Grid of attached souvenir photo magnets with mini portraits
      const magnetsOnEasel = Math.min(8, Math.max(0, availableMagnetsOnBoard));
      const activeFrameCfg = MAGNET_FRAMES[selectedFrame];
      for (let i = 0; i < magnetsOnEasel; i++) {
        const col = i % 2;
        const row = Math.floor(i / 2);
        const offX = col === 0 ? -6.5 : 6.5;
        const zH = 70 - row * 11;
        const magIso = worldToIso(bx + offX, by + 2, zH);
        const mx = originX + magIso.x;
        const my = originY + magIso.y;

        ctx.fillStyle = 'rgba(15, 23, 42, 0.28)';
        ctx.fillRect(mx - 5.5, my - 6.5, 11, 14);

        ctx.fillStyle = '#ffffff';
        ctx.strokeStyle = activeFrameCfg.borderColor;
        ctx.lineWidth = 1.5;
        ctx.fillRect(mx - 6, my - 7, 12, 15);
        ctx.strokeRect(mx - 6, my - 7, 12, 15);

        ctx.fillStyle = MAGNET_PALETTE[i % MAGNET_PALETTE.length];
        ctx.fillRect(mx - 4.5, my - 5.5, 9, 8.5);

        // Mini guest head & shoulders silhouette inside the magnet
        ctx.fillStyle = '#eab696';
        ctx.beginPath();
        ctx.arc(mx, my - 2.2, 2, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = activeFrameCfg.borderColor;
        ctx.font = 'bold 5px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('♥', mx, my + 5.8);
      }

      // Conditional Micro Badge above Tripod Magnet Board (only when holding magnets, near board, or magnets on board)
      const zone = state.zone;
      const zoneEffect = zone ? BOARD_ZONE_EFFECTS[zone] : null;
      if (hasCutMagnetsToStick || isNearBoard || availableMagnetsOnBoard > 0 || (zone && zone !== 'ideal')) {
        const titleIso = worldToIso(bx, by + 2, 91);
        const tx = originX + titleIso.x;
        const ty = originY + titleIso.y;

        const label = hasCutMagnetsToStick
          ? (isNearBoard ? '🧲 [E] הדבק · [T] הזז' : '🧲 [E] הדבק')
          : isNearBoard
          ? `🧲 ${availableMagnetsOnBoard} · [T] הזז`
          : zoneEffect && zone !== 'ideal'
          ? `🧲 ${availableMagnetsOnBoard} · ${zoneEffect.shortLabelHe}`
          : `🧲 ${availableMagnetsOnBoard}`;

        ctx.font = 'bold 7.5px "Heebo", sans-serif';
        const pillW = Math.max(52, Math.ceil(ctx.measureText(label).width) + 12);

        ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
        ctx.strokeStyle = hasCutMagnetsToStick
          ? '#4ade80'
          : zoneEffect && zone !== 'ideal'
          ? zoneEffect.color
          : isNearBoard
          ? '#f59e0b'
          : '#475569';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.roundRect(tx - pillW / 2, ty - 9, pillW, 13, [4]);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = hasCutMagnetsToStick
          ? '#4ade80'
          : zoneEffect && zone !== 'ideal'
          ? zoneEffect.color
          : '#fef08a';
        ctx.textAlign = 'center';
        ctx.fillText(label, tx, ty + 0.5);
      }
    },
  });
}

/**
 * Translucent placement ghost & color-coded floor ring drawn while the photographer is carrying
 * the magnet board, showing whether the drop spot is ideal, too close, too far, or blocked.
 */
export function pushCarriedBoardPreview(
  drawables: Array<{ sortY: number; draw: () => void }>,
  ctx: CanvasRenderingContext2D,
  originX: number,
  originY: number,
  dropPos: { x: number; y: number },
  canPlace: boolean,
  zone: BoardPlacementZone,
  discoBeatPhase: number
) {
  const sortIso = worldToIso(dropPos.x, dropPos.y);
  drawables.push({
    sortY: sortIso.y + 1,
    draw: () => {
      const bx = dropPos.x;
      const by = dropPos.y;
      const baseIso = worldToIso(bx, by, 0);
      const effect = BOARD_ZONE_EFFECTS[zone];
      const color = canPlace ? effect.color : '#ef4444';
      const pulse = 0.72 + 0.28 * Math.sin(discoBeatPhase * 5);

      ctx.save();
      // Pulsing placement ring on the floor
      ctx.strokeStyle = color;
      ctx.fillStyle = canPlace ? `${color}33` : 'rgba(239, 68, 68, 0.25)';
      ctx.lineWidth = 2.4;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.ellipse(originX + baseIso.x, originY + baseIso.y + 2, 34, 17, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.setLineDash([]);

      // Translucent easel silhouette
      ctx.globalAlpha = 0.55 * pulse;
      const frameBL = worldToIso(bx - 14, by + 2, 28);
      const frameBR = worldToIso(bx + 14, by + 2, 28);
      const frameTL = worldToIso(bx - 14, by + 2, 82);
      const frameTR = worldToIso(bx + 14, by + 2, 82);
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = color;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(originX + frameBL.x, originY + frameBL.y);
      ctx.lineTo(originX + frameBR.x, originY + frameBR.y);
      ctx.lineTo(originX + frameTR.x, originY + frameTR.y);
      ctx.lineTo(originX + frameTL.x, originY + frameTL.y);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Status pill above preview
      ctx.globalAlpha = 1;
      const titleIso = worldToIso(bx, by + 2, 92);
      const tx = originX + titleIso.x;
      const ty = originY + titleIso.y;
      const label = canPlace ? `📍 [T] הנח · ${effect.labelHe}` : '⛔ לא ניתן להניח כאן';
      ctx.font = 'bold 8px "Heebo", sans-serif';
      const pillW = Math.max(90, Math.ceil(ctx.measureText(label).width) + 14);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(tx - pillW / 2, ty - 10, pillW, 15, [5]);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = color;
      ctx.textAlign = 'center';
      ctx.fillText(label, tx, ty + 0.5);
      ctx.restore();
    },
  });
}
