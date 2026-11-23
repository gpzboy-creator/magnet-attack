/**
 * The magnet workstation's desk (moved out of IsoArenaCanvas.tsx, section 3A): two distinct floor
 * interaction zones (left: print/laptop seated, right: guillotine cutter standing), the folding
 * banquet table, and the two independent floating badges above each side.
 */

import { worldToIso } from '../game/rules';
import { drawPropSprite, propTopZ, type PropSprite } from '../game/venueProps';
import {
  cutterStationBadgeTitle,
  printStationBadgeTitle,
  type WorkstationZone,
} from '../game/workstationZones';

/**
 * PixelLab folding table (mirrored, tools/make_station_table.py). Top-surface corners in the sprite:
 * left (3, 35), back (71, 3), right (264, 94) → lx ≈ 190, ly ≈ 72; legs ≈ 66 px down to the floor.
 * At s = 0.56 it is ≈ 106 × 40 world units with the top at z ≈ 37 (a 6-ft table next to the people).
 */
export const STATION_TABLE: PropSprite = { file: 'assets/aistudio/station-table.png', ax: 3, ay: 101, lx: 190, ly: 72, h: 66, s: 0.56 };

/** The table's floor footprint around the workstation anchor (also its collision box). */
export function deskFootprint(pos: { x: number; y: number }) {
  const minX = pos.x - 65;
  const maxY = pos.y + 17;
  return { minX, maxX: minX + STATION_TABLE.lx * STATION_TABLE.s, minY: maxY - STATION_TABLE.ly * STATION_TABLE.s, maxY };
}

let tableImage: HTMLImageElement | null = null;
function tableImg(): HTMLImageElement | null {
  if (typeof Image === 'undefined') return null;
  if (!tableImage) {
    tableImage = new Image();
    tableImage.src = `${import.meta.env?.BASE_URL ?? '/'}${STATION_TABLE.file}`;
  }
  return tableImage.complete && tableImage.naturalWidth > 0 ? tableImage : null;
}

export interface DeskState {
  isNearStation: boolean;
  photosInCamera: number;
  photosOnComputer: number;
  cameraOnDesk: boolean;
  uncutSheetsAtStation: number;
}

export type DrawIsoBox = (
  originX: number,
  originY: number,
  x: number,
  y: number,
  w: number,
  d: number,
  h: number,
  topColor: string,
  leftColor: string,
  rightColor: string,
  strokeColor?: string,
  z?: number
) => void;

function drawFloorZoneRing(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  rx: number,
  active: boolean,
  hasWork: boolean,
  stroke: string,
  fillActive: string,
  fillIdle: string
) {
  ctx.save();
  ctx.fillStyle = active ? fillActive : hasWork ? fillIdle : 'rgba(15, 23, 42, 0.14)';
  ctx.strokeStyle = stroke;
  ctx.globalAlpha = active ? 0.95 : hasWork ? 0.72 : 0.32;
  ctx.lineWidth = active ? 2.2 : 1.3;
  ctx.setLineDash([6, 4]);
  ctx.beginPath();
  ctx.ellipse(x, y, rx, rx * 0.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

export function drawWorkstationDesk(
  ctx: CanvasRenderingContext2D,
  originX: number,
  originY: number,
  sx: number,
  sy: number,
  WORKSTATION_POS: { x: number; y: number },
  player: DeskState,
  drawIsoBox: DrawIsoBox,
  zones?: {
    printSpot: { x: number; y: number };
    cutSpot: { x: number; y: number };
    activeZone: WorkstationZone;
  }
) {
  // Subtle LED Under-Table Floor Aura
  const hasPrintTask = player.photosInCamera > 0 || player.photosOnComputer > 0 || player.cameraOnDesk;
  const hasCutTask = player.uncutSheetsAtStation > 0;
  const auraRadius = player.isNearStation ? 88 : hasPrintTask || hasCutTask ? 72 : 54;
  const auraGrad = ctx.createRadialGradient(sx, sy + 6, 10, sx, sy + 6, auraRadius);
  if (zones?.activeZone === 'cut' || (hasCutTask && zones?.activeZone !== 'print')) {
    auraGrad.addColorStop(0, 'rgba(34, 211, 238, 0.36)');
    auraGrad.addColorStop(1, 'rgba(34, 211, 238, 0)');
  } else if (hasPrintTask || zones?.activeZone === 'print') {
    auraGrad.addColorStop(0, 'rgba(251, 191, 36, 0.36)');
    auraGrad.addColorStop(1, 'rgba(251, 191, 36, 0)');
  } else {
    auraGrad.addColorStop(0, 'rgba(56, 189, 248, 0.18)');
    auraGrad.addColorStop(1, 'rgba(56, 189, 248, 0)');
  }
  ctx.fillStyle = auraGrad;
  ctx.beginPath();
  ctx.ellipse(sx, sy + 6, auraRadius, auraRadius * 0.5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Two distinct floor interaction zones: Left = Laptop/Printer (seated), Right = Guillotine (standing)
  if (zones) {
    const pIso = worldToIso(zones.printSpot.x, zones.printSpot.y);
    drawFloorZoneRing(
      ctx,
      originX + pIso.x,
      originY + pIso.y,
      30,
      zones.activeZone === 'print',
      hasPrintTask,
      '#fbbf24',
      'rgba(251, 191, 36, 0.28)',
      'rgba(251, 191, 36, 0.14)'
    );
    const cIso = worldToIso(zones.cutSpot.x, zones.cutSpot.y);
    drawFloorZoneRing(
      ctx,
      originX + cIso.x,
      originY + cIso.y,
      28,
      zones.activeZone === 'cut',
      hasCutTask,
      '#22d3ee',
      'rgba(34, 211, 238, 0.30)',
      'rgba(34, 211, 238, 0.16)'
    );
  }

  // The table: a white folding banquet table (PixelLab, docs/ASSETS.md), placed by its footprint
  const img = tableImg();
  const fp = deskFootprint(WORKSTATION_POS);
  if (img) drawPropSprite(ctx, img, STATION_TABLE, originX, originY, fp.minX, fp.maxY);
  else drawIsoBox(originX, originY, fp.minX, fp.minY, fp.maxX - fp.minX, fp.maxY - fp.minY, propTopZ(STATION_TABLE), '#f1f5f9', '#cbd5e1', '#94a3b8');
}

function drawBadgePill(
  ctx: CanvasRenderingContext2D,
  bx: number,
  by: number,
  title: string,
  borderColor: string,
  textColor: string,
  progress?: { ratio: number; color: string }
) {
  ctx.save();
  ctx.font = 'bold 7.5px "Heebo", sans-serif';
  ctx.textAlign = 'center';
  const w = Math.max(76, ctx.measureText(title).width + 18);
  const h = progress ? 22 : 16;
  ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
  ctx.strokeStyle = borderColor;
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.roundRect(bx - w / 2, by - 13, w, h, [5]);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = textColor;
  ctx.fillText(title, bx, by - 2);

  if (progress) {
    const barW = w - 16;
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(bx - barW / 2, by + 3, barW, 3.5);
    ctx.fillStyle = progress.color;
    ctx.fillRect(bx - barW / 2, by + 3, barW * Math.max(0, Math.min(1, progress.ratio)), 3.5);
  }
  ctx.restore();
}

/** Draws the two independent floating badges above the left (print) and right (cut) sides of the table. */
export function drawWorkstationBadges(
  ctx: CanvasRenderingContext2D,
  originX: number,
  originY: number,
  workstationPos: { x: number; y: number },
  params: {
    activeZone: WorkstationZone;
    isNearStation: boolean;
    isSeated: boolean;
    isTransferring: boolean;
    transferBatch: number;
    transferAnimTimer: number;
    transferProgress: number;
    isPrinting: boolean;
    printCurrentSheet: number;
    printerTotalSheets: number;
    printerAnimTimer: number;
    printProgress: number;
    isCutting: boolean;
    cutCurrentSheet: number;
    cutterTotalSheets: number;
    cutterAnimTimer: number;
    cutProgress: number;
    uncutSheetsAtStation: number;
    photosOnComputer: number;
    photosInCamera: number;
    cameraOnDesk: boolean;
    canPrint: boolean;
  }
) {
  const showPrintBadge =
    params.isTransferring ||
    params.isPrinting ||
    params.cameraOnDesk ||
    params.photosInCamera > 0 ||
    params.photosOnComputer > 0 ||
    params.activeZone === 'print' ||
    params.isSeated;

  if (showPrintBadge) {
    const leftIso = worldToIso(workstationPos.x - 24, workstationPos.y - 20, 92);
    const title = printStationBadgeTitle({
      isTransferring: params.isTransferring,
      transferBatch: params.transferBatch,
      transferAnimTimer: params.transferAnimTimer,
      isPrinting: params.isPrinting,
      printCurrentSheet: params.printCurrentSheet,
      printerTotalSheets: params.printerTotalSheets,
      printerAnimTimer: params.printerAnimTimer,
      photosOnComputer: params.photosOnComputer,
      photosInCamera: params.photosInCamera,
      cameraOnDesk: params.cameraOnDesk,
      canPrint: params.canPrint,
    });
    const border = params.isTransferring
      ? '#4ade80'
      : params.isPrinting
      ? '#38bdf8'
      : params.activeZone === 'print' || params.isSeated
      ? '#fbbf24'
      : 'rgba(251, 191, 36, 0.65)';
    const fg = params.isTransferring ? '#4ade80' : params.isPrinting ? '#38bdf8' : '#fef08a';
    const progress = params.isTransferring
      ? { ratio: params.transferProgress, color: '#4ade80' }
      : params.isPrinting
      ? { ratio: params.printProgress, color: '#38bdf8' }
      : undefined;
    drawBadgePill(ctx, originX + leftIso.x, originY + leftIso.y, title, border, fg, progress);
  }

  const showCutBadge =
    params.isCutting ||
    params.uncutSheetsAtStation > 0 ||
    params.activeZone === 'cut' ||
    params.isNearStation;

  if (showCutBadge) {
    const rightIso = worldToIso(workstationPos.x + 42, workstationPos.y - 10, 86);
    const title = cutterStationBadgeTitle({
      isCutting: params.isCutting,
      cutCurrentSheet: params.cutCurrentSheet,
      cutterTotalSheets: params.cutterTotalSheets,
      cutterAnimTimer: params.cutterAnimTimer,
      uncutSheetsAtStation: params.uncutSheetsAtStation,
    });
    const border = params.isCutting
      ? '#fbbf24'
      : params.activeZone === 'cut' || params.uncutSheetsAtStation > 0
      ? '#22d3ee'
      : 'rgba(34, 211, 238, 0.5)';
    const fg = params.isCutting ? '#fbbf24' : '#a5f3fc';
    const progress = params.isCutting
      ? { ratio: params.cutProgress, color: '#fbbf24' }
      : undefined;
    drawBadgePill(ctx, originX + rightIso.x, originY + rightIso.y, title, border, fg, progress);
  }
}
