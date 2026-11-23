/**
 * Split magnet workstation zones (approved sketch 23.11):
 *   - Left zone ('print'): seated at the laptop & thermal printer → transfer card & print only.
 *   - Right zone ('cut'): standing at the guillotine cutter → cut already-printed sheets only.
 * Pure logic, tested in workstationZones.test.ts.
 */

export type WorkstationZone = 'print' | 'cut' | 'none';

export interface ZonePoint {
  x: number;
  y: number;
}

/**
 * Picks which side of the folding table the photographer is standing at.
 * When within both radii, the closer side wins so there is never ambiguity.
 */
export function resolveWorkstationZone(
  player: ZonePoint,
  printSpot: ZonePoint,
  cutSpot: ZonePoint,
  radius = 52
): WorkstationZone {
  const dPrint = Math.hypot(player.x - printSpot.x, player.y - printSpot.y);
  const dCut = Math.hypot(player.x - cutSpot.x, player.y - cutSpot.y);
  const inPrint = dPrint <= radius;
  const inCut = dCut <= radius;
  if (inPrint && inCut) return dCut < dPrint ? 'cut' : 'print';
  if (inCut) return 'cut';
  if (inPrint) return 'print';
  return 'none';
}

export type PrintStationAction = 'transfer' | 'print' | 'busy_transfer' | 'none';

/** Left station [E]: transfer camera card → print on thermal printer. Never touches the cutter. */
export function choosePrintStationAction(state: {
  isTransferring: boolean;
  photosInCamera: number;
  photosOnComputer: number;
}): PrintStationAction {
  if (state.photosInCamera > 0 && !state.isTransferring) return 'transfer';
  if (state.photosOnComputer > 0) return 'print';
  if (state.isTransferring) return 'busy_transfer';
  return 'none';
}

/** Right station [E]: cut printed sheets while standing. Completely independent of printer/toner. */
export function chooseCutterStationAction(state: {
  uncutSheetsAtStation: number;
}): 'cut' | 'none' {
  return state.uncutSheetsAtStation > 0 ? 'cut' : 'none';
}

export function printStationBadgeTitle(params: {
  isTransferring: boolean;
  transferBatch: number;
  transferAnimTimer: number;
  isPrinting: boolean;
  printCurrentSheet: number;
  printerTotalSheets: number;
  printerAnimTimer: number;
  photosOnComputer: number;
  photosInCamera: number;
  cameraOnDesk: boolean;
  canPrint: boolean;
}): string {
  if (params.isTransferring) {
    return `💾 → 💻 ${params.transferBatch} (${params.transferAnimTimer.toFixed(1)}s)`;
  }
  if (params.isPrinting) {
    return `🖨️ ${params.printCurrentSheet}/${params.printerTotalSheets} (${params.printerAnimTimer.toFixed(0)}s)`;
  }
  const next = choosePrintStationAction({
    isTransferring: false,
    photosInCamera: params.photosInCamera,
    photosOnComputer: params.photosOnComputer,
  });
  if (next === 'transfer') return `💾 [E] העבר (${params.photosInCamera})`;
  if (next === 'print') {
    return params.canPrint
      ? `🖨️ [E] הדפס (${params.photosOnComputer})`
      : `⚠️ חסר אספקה (${params.photosOnComputer})`;
  }
  return params.cameraOnDesk ? '📷 המצלמה על השולחן' : '🖨️ הדפסה';
}

export function cutterStationBadgeTitle(params: {
  isCutting: boolean;
  cutCurrentSheet: number;
  cutterTotalSheets: number;
  cutterAnimTimer: number;
  uncutSheetsAtStation: number;
}): string {
  if (params.isCutting) {
    return `✂️ ${params.cutCurrentSheet}/${params.cutterTotalSheets} (${params.cutterAnimTimer.toFixed(1)}s)`;
  }
  if (params.uncutSheetsAtStation > 0) {
    return `✂️ [E] חתוך (${params.uncutSheetsAtStation})`;
  }
  return '✂️ חיתוך (בעמידה)';
}
