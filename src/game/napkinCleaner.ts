/**
 * Venue cleaner who comes out from the service door with a broom to sweep up DJ napkins
 * lying on the dance floor, then returns back-of-house.
 * Pure logic, unit-tested in napkinCleaner.test.ts.
 */

import { moveTowardPoint } from './rules.ts';
import type { Napkin } from './djNapkins.ts';

export type CleanerMode = 'offstage' | 'entering' | 'sweeping' | 'returning';

export interface NapkinCleanerState {
  mode: CleanerMode;
  x: number;
  y: number;
  speed: number;
  sweepPhase: number;
  /** Delay after napkins land before the cleaner comes out from the service door. */
  waitTimer: number;
  sweptCount: number;
}

export const CLEANER = {
  /** Back-of-house service door entry point inside the hall corner. */
  door: { x: 425, y: -350 },
  /** Approach waypoint inside the hall before heading onto the dance floor. */
  entryPoint: { x: 260, y: -180 },
  speed: 76,
  /** Minimum landed napkins before calling the cleaner out. */
  triggerCount: 8,
  /** Seconds napkins stay on the floor before the cleaner enters. */
  dispatchDelaySec: 7.5,
  /** World radius around the cleaner's broom that sweeps up landed napkins. */
  sweepRadius: 32,
} as const;

export function createNapkinCleaner(): NapkinCleanerState {
  return {
    mode: 'offstage',
    x: CLEANER.door.x,
    y: CLEANER.door.y,
    speed: CLEANER.speed,
    sweepPhase: 0,
    waitTimer: CLEANER.dispatchDelaySec,
    sweptCount: 0,
  };
}

function nearestLandedIndex(x: number, y: number, napkins: readonly Napkin[]): number {
  let bestIdx = -1;
  let bestDist = Infinity;
  for (let i = 0; i < napkins.length; i++) {
    const n = napkins[i];
    if (n.landedFor < 0) continue;
    const d = Math.hypot(n.x - x, n.y - y);
    if (d < bestDist) {
      bestDist = d;
      bestIdx = i;
    }
  }
  return bestIdx;
}

/** Remove all landed napkins within `sweepRadius` of `(x, y)` in-place; returns count removed. */
function sweepAround(x: number, y: number, napkins: Napkin[]): number {
  let removed = 0;
  for (let i = napkins.length - 1; i >= 0; i--) {
    const n = napkins[i];
    if (n.landedFor >= 0 && Math.hypot(n.x - x, n.y - y) <= CLEANER.sweepRadius) {
      napkins.splice(i, 1);
      removed++;
    }
  }
  return removed;
}

/** Advance the venue cleaner one frame; mutates `napkins` in-place when sweeping them up. */
export function stepNapkinCleaner(cleaner: NapkinCleanerState, napkins: Napkin[], dt: number): void {
  const landedCount = napkins.reduce((acc, n) => acc + (n.landedFor >= 0 ? 1 : 0), 0);

  if (cleaner.mode === 'offstage') {
    if (landedCount >= CLEANER.triggerCount) {
      cleaner.waitTimer -= dt;
      if (cleaner.waitTimer <= 0) {
        cleaner.mode = 'entering';
        cleaner.x = CLEANER.door.x;
        cleaner.y = CLEANER.door.y;
        cleaner.sweptCount = 0;
      }
    } else {
      cleaner.waitTimer = CLEANER.dispatchDelaySec;
    }
    return;
  }

  cleaner.sweepPhase += dt * (cleaner.mode === 'sweeping' ? 9 : 4);

  if (cleaner.mode === 'entering') {
    const mv = moveTowardPoint(cleaner, CLEANER.entryPoint, cleaner.speed, dt, 10);
    cleaner.x = mv.x;
    cleaner.y = mv.y;
    cleaner.sweptCount += sweepAround(cleaner.x, cleaner.y, napkins);
    if (mv.arrived) cleaner.mode = 'sweeping';
    return;
  }

  if (cleaner.mode === 'sweeping') {
    cleaner.sweptCount += sweepAround(cleaner.x, cleaner.y, napkins);
    const idx = nearestLandedIndex(cleaner.x, cleaner.y, napkins);
    if (idx === -1) {
      cleaner.mode = 'returning';
      return;
    }
    const target = napkins[idx];
    const mv = moveTowardPoint(cleaner, target, cleaner.speed, dt, 6);
    cleaner.x = mv.x;
    cleaner.y = mv.y;
    cleaner.sweptCount += sweepAround(cleaner.x, cleaner.y, napkins);
    return;
  }

  // returning to the service door
  cleaner.sweptCount += sweepAround(cleaner.x, cleaner.y, napkins);
  const mv = moveTowardPoint(cleaner, CLEANER.door, cleaner.speed, dt, 8);
  cleaner.x = mv.x;
  cleaner.y = mv.y;
  if (mv.arrived) {
    cleaner.mode = 'offstage';
    cleaner.waitTimer = CLEANER.dispatchDelaySec;
  }
}
