/**
 * Shallow-plus comparison for HUD snapshots emitted from the 60fps canvas loop.
 * Lets App.tsx skip setState (and a full HUD/React re-render) when nothing visible changed.
 */

import type { DancefloorCrowdStats, VipEventState } from './rules.ts';
import type { EventPhaseId } from './eventPhases.ts';

export interface ComparableHudSnapshot {
  hp: number;
  maxHp: number;
  ghostHp: number;
  dashCharge: number;
  score: number;
  leads?: number;
  supplies?: { sheets: number; toner: number; jammed: boolean; carrying: boolean; kitAtStation?: boolean };
  naggingGuests?: number;
  bestScore: number;
  combo: number;
  wave: number;
  magnetsPrinted?: number;
  targetMagnets?: number;
  canPromise?: boolean;
  trackTimeSec?: number;
  musicPhase?: EventPhaseId;
  stageTitleHe?: string;
  photosInCamera?: number;
  photosOnComputer?: number;
  photosTransferring?: number;
  transferRemainingSec?: number;
  cameraOnDesk?: boolean;
  maxPhotosInCamera?: number;
  cardHardMax?: number;
  uncutSheetsAtStation?: number;
  cutMagnetsInHand?: number;
  activeWorkflowObjective?: string;
  isAtMagnetStation?: boolean;
  isSeatedAtStation?: boolean;
  stationFeedbackText?: string | null;
  availableMagnetsOnBoard?: number;
  totalMagnetsPrinted?: number;
  magnetsTakenByGuests?: number;
  isNearBoard?: boolean;
  isCarryingBoard?: boolean;
  naggingAtStation?: boolean;
  wagonStage?: string;
  powerDisconnected?: boolean;
  printerBootSec?: number;
  vipEvent?: Pick<
    VipEventState,
    'id' | 'kind' | 'remainingSec' | 'photosCaptured' | 'requiredPhotos'
  > | null;
  selectedFrame?: string;
  upgradeLevels?: { turbo_station: number; pro_sdcard: number; sneakers: number };
  crowdStats?: Pick<
    DancefloorCrowdStats,
    'dancerCount' | 'recruitingCount' | 'seatedCount' | 'dancerPct' | 'isWarningZone' | 'statusHe'
  >;
  weaponMode: string;
}

const sameNum = (a: number | undefined, b: number | undefined, eps = 0.005): boolean => {
  if (a === b) return true;
  if (a === undefined || b === undefined) return false;
  return Math.abs(a - b) < eps;
};

export function hudSnapshotEquals(
  a: ComparableHudSnapshot,
  b: ComparableHudSnapshot
): boolean {
  if (a === b) return true;
  if (
    !sameNum(a.hp, b.hp, 0.25) ||
    a.maxHp !== b.maxHp ||
    !sameNum(a.ghostHp, b.ghostHp, 0.25) ||
    !sameNum(a.dashCharge, b.dashCharge, 0.01) ||
    !sameNum(a.score, b.score, 0.5) ||
    a.leads !== b.leads ||
    a.naggingGuests !== b.naggingGuests ||
    !sameNum(a.bestScore, b.bestScore, 0.5) ||
    a.combo !== b.combo ||
    a.wave !== b.wave ||
    a.magnetsPrinted !== b.magnetsPrinted ||
    a.targetMagnets !== b.targetMagnets ||
    a.canPromise !== b.canPromise ||
    a.trackTimeSec !== b.trackTimeSec ||
    a.musicPhase !== b.musicPhase ||
    a.stageTitleHe !== b.stageTitleHe ||
    a.photosInCamera !== b.photosInCamera ||
    a.photosOnComputer !== b.photosOnComputer ||
    a.photosTransferring !== b.photosTransferring ||
    !sameNum(a.transferRemainingSec, b.transferRemainingSec, 0.05) ||
    a.cameraOnDesk !== b.cameraOnDesk ||
    a.maxPhotosInCamera !== b.maxPhotosInCamera ||
    a.cardHardMax !== b.cardHardMax ||
    a.uncutSheetsAtStation !== b.uncutSheetsAtStation ||
    a.cutMagnetsInHand !== b.cutMagnetsInHand ||
    a.activeWorkflowObjective !== b.activeWorkflowObjective ||
    a.isAtMagnetStation !== b.isAtMagnetStation ||
    a.isSeatedAtStation !== b.isSeatedAtStation ||
    a.stationFeedbackText !== b.stationFeedbackText ||
    a.availableMagnetsOnBoard !== b.availableMagnetsOnBoard ||
    a.totalMagnetsPrinted !== b.totalMagnetsPrinted ||
    a.magnetsTakenByGuests !== b.magnetsTakenByGuests ||
    a.isNearBoard !== b.isNearBoard ||
    a.isCarryingBoard !== b.isCarryingBoard ||
    a.naggingAtStation !== b.naggingAtStation ||
    a.wagonStage !== b.wagonStage ||
    a.powerDisconnected !== b.powerDisconnected ||
    Math.ceil(a.printerBootSec ?? 0) !== Math.ceil(b.printerBootSec ?? 0) ||
    a.selectedFrame !== b.selectedFrame ||
    a.weaponMode !== b.weaponMode
  ) {
    return false;
  }

  // supplies
  if (Boolean(a.supplies) !== Boolean(b.supplies)) return false;
  if (a.supplies && b.supplies) {
    if (
      a.supplies.sheets !== b.supplies.sheets ||
      !sameNum(a.supplies.toner, b.supplies.toner, 0.5) ||
      a.supplies.jammed !== b.supplies.jammed ||
      a.supplies.carrying !== b.supplies.carrying ||
      a.supplies.kitAtStation !== b.supplies.kitAtStation
    ) {
      return false;
    }
  }

  // upgradeLevels
  if (Boolean(a.upgradeLevels) !== Boolean(b.upgradeLevels)) return false;
  if (a.upgradeLevels && b.upgradeLevels) {
    if (
      a.upgradeLevels.turbo_station !== b.upgradeLevels.turbo_station ||
      a.upgradeLevels.pro_sdcard !== b.upgradeLevels.pro_sdcard ||
      a.upgradeLevels.sneakers !== b.upgradeLevels.sneakers
    ) {
      return false;
    }
  }

  // crowdStats
  if (Boolean(a.crowdStats) !== Boolean(b.crowdStats)) return false;
  if (a.crowdStats && b.crowdStats) {
    if (
      a.crowdStats.dancerCount !== b.crowdStats.dancerCount ||
      a.crowdStats.recruitingCount !== b.crowdStats.recruitingCount ||
      a.crowdStats.seatedCount !== b.crowdStats.seatedCount ||
      a.crowdStats.dancerPct !== b.crowdStats.dancerPct ||
      a.crowdStats.isWarningZone !== b.crowdStats.isWarningZone ||
      a.crowdStats.statusHe !== b.crowdStats.statusHe
    ) {
      return false;
    }
  }

  // vipEvent
  if (Boolean(a.vipEvent) !== Boolean(b.vipEvent)) return false;
  if (a.vipEvent && b.vipEvent) {
    if (
      a.vipEvent.id !== b.vipEvent.id ||
      a.vipEvent.kind !== b.vipEvent.kind ||
      !sameNum(a.vipEvent.remainingSec, b.vipEvent.remainingSec, 0.1) ||
      a.vipEvent.photosCaptured !== b.vipEvent.photosCaptured ||
      a.vipEvent.requiredPhotos !== b.vipEvent.requiredPhotos
    ) {
      return false;
    }
  }

  return true;
}
