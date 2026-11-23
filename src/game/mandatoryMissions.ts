/**
 * Mandatory & optional wedding-photography missions for the evening:
 *
 * Mandatory (חובה):
 *  1. couple_shoot     — Photograph the couple during the couple shoot (שלב הזוגיות)
 *  2. chuppah_entrance — Photograph the bride/groom entering the chuppah aisle (כניסה לחופה)
 *  3. chuppah_ceremony — Photograph the couple under the chuppah itself (בחופה עצמה)
 *  4. dancing          — Photograph the couple dancing on the dance floor (בריקודים)
 *
 * Optional (רשות — skipping deducts points):
 *  5. car_arrival      — Photograph the couple by their wedding car (ליד הרכב; skip = -150 pts)
 *
 * Pure logic, unit-tested in mandatoryMissions.test.ts.
 */

import type { EventPhaseId } from './eventPhases.ts';
import type { CoupleShootStage } from './coupleShoot.ts';
import type { CeremonyStage } from './ceremonyPhase.ts';

export type MandatoryMissionId =
  | 'car_arrival'
  | 'couple_shoot'
  | 'chuppah_entrance'
  | 'chuppah_ceremony'
  | 'dancing';

export interface MandatoryMissionItem {
  id: MandatoryMissionId;
  labelHe: string;
  optional: boolean;
  requiredShots: number;
  shots: number;
  done: boolean;
  skipped: boolean;
}

export interface MandatoryMissionsState {
  items: MandatoryMissionItem[];
  carSkipPenaltyApplied: boolean;
}

export const MISSION_RULES = {
  /** Points deducted when skipping the optional car-arrival photo shoot. */
  carSkipPenalty: 150,
  /** Points deducted at end of evening for each missed mandatory mission. */
  missedMandatoryPenalty: 300,
} as const;

export function createMandatoryMissions(): MandatoryMissionsState {
  return {
    carSkipPenaltyApplied: false,
    items: [
      { id: 'car_arrival', labelHe: 'ליד הרכב (רשות)', optional: true, requiredShots: 2, shots: 0, done: false, skipped: false },
      { id: 'couple_shoot', labelHe: 'שלב הזוגיות', optional: false, requiredShots: 2, shots: 0, done: false, skipped: false },
      { id: 'chuppah_entrance', labelHe: 'כניסה לחופה', optional: false, requiredShots: 1, shots: 0, done: false, skipped: false },
      { id: 'chuppah_ceremony', labelHe: 'בחופה עצמה', optional: false, requiredShots: 1, shots: 0, done: false, skipped: false },
      { id: 'dancing', labelHe: 'בריקודים', optional: false, requiredShots: 2, shots: 0, done: false, skipped: false },
    ],
  };
}

function getItem(state: MandatoryMissionsState, id: MandatoryMissionId): MandatoryMissionItem {
  return state.items.find((m) => m.id === id)!;
}

/** Record a photo that included the bride or groom and update matching missions. */
export function recordCoupleMissionPhoto(
  state: MandatoryMissionsState,
  ctx: {
    phase: EventPhaseId;
    coupleShootStage?: CoupleShootStage;
    ceremonyStage?: CeremonyStage;
  }
): { justCompleted?: MandatoryMissionItem } {
  let targetId: MandatoryMissionId | null = null;

  if (ctx.phase === 'couple_shoot') {
    if (ctx.coupleShootStage === 'car_wait') targetId = 'car_arrival';
    else if (ctx.coupleShootStage === 'bride' || ctx.coupleShootStage === 'tour' || ctx.coupleShootStage === 'home') {
      targetId = 'couple_shoot';
    }
  } else if (ctx.phase === 'ceremony') {
    if (ctx.ceremonyStage === 'groom' || ctx.ceremonyStage === 'bride') {
      targetId = 'chuppah_entrance';
    } else if (ctx.ceremonyStage === 'vows' || ctx.ceremonyStage === 'after') {
      targetId = 'chuppah_ceremony';
    }
  } else if (ctx.phase === 'slow_dance' || ctx.phase === 'dancing' || ctx.phase === 'dancing2') {
    targetId = 'dancing';
  }

  if (!targetId) return {};
  const item = getItem(state, targetId);
  if (item.done) return {};
  item.shots = Math.min(item.requiredShots, item.shots + 1);
  if (item.shots >= item.requiredShots) {
    item.done = true;
    return { justCompleted: item };
  }
  return {};
}

/** Mark the optional car-arrival photo shoot as skipped and return the score penalty once. */
export function markCarMissionSkipped(
  state: MandatoryMissionsState
): { penalty: number; feedbackHe: string } | null {
  const car = getItem(state, 'car_arrival');
  if (car.done || state.carSkipPenaltyApplied) return null;
  car.skipped = true;
  state.carSkipPenaltyApplied = true;
  return {
    penalty: MISSION_RULES.carSkipPenalty,
    feedbackHe: `🚗 דילגת על צילום ליד הרכב (רשות) — ירדו −${MISSION_RULES.carSkipPenalty} נק׳`,
  };
}

/** Summary of mandatory missions completion (for HUD and end-of-evening evaluation). */
export function evaluateMandatoryMissions(state: MandatoryMissionsState): {
  allMandatoryDone: boolean;
  completedMandatory: number;
  totalMandatory: number;
  missingLabelsHe: string[];
  endPenalty: number;
} {
  const mandatory = state.items.filter((m) => !m.optional);
  const missing = mandatory.filter((m) => !m.done);
  return {
    allMandatoryDone: missing.length === 0,
    completedMandatory: mandatory.length - missing.length,
    totalMandatory: mandatory.length,
    missingLabelsHe: missing.map((m) => m.labelHe),
    endPenalty: missing.length * MISSION_RULES.missedMandatoryPenalty,
  };
}
