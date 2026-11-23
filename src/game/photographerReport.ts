/**
 * End-of-evening weighted photographer scorecard ("ציון סופי לצלם"):
 * Combines ratings from all 5 venue stakeholders:
 *  - האורחים (Guests — 30%)
 *  - החתן והכלה (Couple — 30%)
 *  - ההנהלה (Venue Management / Event Manager — 20%)
 *  - הבר (Bar & Waiters — 10%)
 *  - הדיג׳יי (DJ — 10%)
 *
 * Pure logic, unit-tested in photographerReport.test.ts.
 */

import type { MandatoryMissionsState } from './mandatoryMissions.ts';
import { evaluateMandatoryMissions } from './mandatoryMissions.ts';
import type { EventManagerState } from './eventManager.ts';
import type { CampingWagonState } from './campingWagon.ts';
import type { BoardPlacementZone } from './magnetBoardPlacement.ts';

export type StakeholderId = 'guests' | 'couple' | 'management' | 'bar' | 'dj';

export interface StakeholderScore {
  id: StakeholderId;
  icon: string;
  labelHe: string;
  weightPct: number;
  score: number; // 0..100
  noteHe: string;
}

export interface PhotographerReport {
  finalGrade: number; // 0..100 weighted average
  gradeLabelHe: string;
  breakdown: StakeholderScore[];
}

export interface PhotographerReportInput {
  happyShare: number;
  photographedShare: number;
  brokenPromises: number;
  magnetsPrinted: number;
  missions: MandatoryMissionsState;
  manager: EventManagerState;
  wagon: CampingWagonState;
  boardZone: BoardPlacementZone;
  djChatCount: number;
  spillsCount: number;
}

const clamp100 = (n: number) => Math.max(0, Math.min(100, Math.round(n)));

export function gradeLabelForScore(grade: number): string {
  if (grade >= 90) return '🏆 צלם העל של העונה! (מצטיין)';
  if (grade >= 78) return '⭐ צלם מקצוען — ממליצים בחום!';
  if (grade >= 62) return '👍 עבודה טובה — יש מקום לשיפור';
  if (grade >= 45) return '⚠️ ערב מאתגר — חלק מהספקים התלוננו';
  return '❌ ערב קשה — ההנהלה והזוג לא מרוצים';
}

export function computePhotographerReport(input: PhotographerReportInput): PhotographerReport {
  // 1. Guests (30%)
  const guestBase = input.happyShare * 72 + input.photographedShare * 23 + Math.min(10, input.magnetsPrinted * 0.5);
  const guestScore = clamp100(guestBase - input.brokenPromises * 10 - input.wagon.cordTripCount * 4 - input.wagon.deskBumpCount * 5);
  const guestNote =
    input.brokenPromises > 0
      ? `${Math.round(input.happyShare * 100)}% מרוצים · ${input.brokenPromises} הבטחות שבורות`
      : `${Math.round(input.happyShare * 100)}% מרוצים · ${input.magnetsPrinted} מגנטים`;

  // 2. Couple (30%)
  const mEval = evaluateMandatoryMissions(input.missions);
  const carItem = input.missions.items.find((m) => m.id === 'car_arrival');
  const carDelta = carItem?.done ? 10 : carItem?.skipped ? -15 : 0;
  const coupleScore = clamp100((mEval.completedMandatory / mEval.totalMandatory) * 90 + carDelta);
  const coupleNote = mEval.allMandatoryDone
    ? carItem?.done
      ? 'כל משימות החובה + הרכב הושלמו!'
      : 'כל משימות החובה הושלמו'
    : `הושלמו ${mEval.completedMandatory}/${mEval.totalMandatory} משימות חובה`;

  // 3. Management / Event Manager (20%)
  let mgmt = 100;
  if (input.manager.grudgeActive) mgmt -= 35;
  mgmt -= input.manager.unplugCount * 14;
  mgmt -= input.wagon.cordTripCount * 8;
  mgmt -= input.wagon.deskBumpCount * 6;
  if (input.wagon.cordHazard === 'traffic') mgmt -= 10;
  const mgmtScore = clamp100(mgmt);
  const mgmtNote = input.manager.grudgeActive
    ? input.manager.unplugCount > 0
      ? `התנכלות + ${input.manager.unplugCount} ניתוקי חשמל`
      : 'מנהל האירוע התלונן על המיקום'
    : 'עבודה מסודרת ללא הפרעות';

  // 4. Bar & Waiters (10%)
  const barScore = clamp100(100 - input.spillsCount * 14 - (input.manager.violation === 'kitchen' ? 20 : 0));
  const barNote = input.spillsCount === 0 ? 'שירות חלק ללא התנגשויות' : `${input.spillsCount} תקלות מגשים/שפיכות`;

  // 5. DJ (10%)
  let dj = 80 + Math.min(20, input.djChatCount * 12);
  if (input.boardZone === 'too_close' || input.manager.violation === 'dance_floor') dj -= 22;
  const djScore = clamp100(dj);
  const djNote =
    input.boardZone === 'too_close'
      ? 'הלוח הפריע ברחבה'
      : input.djChatCount > 0
      ? 'שיתוף פעולה מעולה עם הדיג׳יי!'
      : 'עבודה תקינה ברחבה';

  const breakdown: StakeholderScore[] = [
    { id: 'guests', icon: '👥', labelHe: 'האורחים', weightPct: 30, score: guestScore, noteHe: guestNote },
    { id: 'couple', icon: '💍', labelHe: 'החתן והכלה', weightPct: 30, score: coupleScore, noteHe: coupleNote },
    { id: 'management', icon: '📋', labelHe: 'ההנהלה', weightPct: 20, score: mgmtScore, noteHe: mgmtNote },
    { id: 'bar', icon: '🍸', labelHe: 'הבר', weightPct: 10, score: barScore, noteHe: barNote },
    { id: 'dj', icon: '🎧', labelHe: 'הדיג׳יי', weightPct: 10, score: djScore, noteHe: djNote },
  ];

  const finalGrade = clamp100(
    breakdown.reduce((acc, s) => acc + (s.score * s.weightPct) / 100, 0)
  );

  return {
    finalGrade,
    gradeLabelHe: gradeLabelForScore(finalGrade),
    breakdown,
  };
}
