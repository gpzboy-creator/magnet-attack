/**
 * Venue cleaner (placeholder visuals in render/napkinCleaner.ts until PixelLab sprite is generated).
 * Three real venue duties, in priority order:
 *  1. Dropped waiter tray spills (cleaned immediately whenever a waiter's tray is knocked down).
 *  2. Dancefloor DJ napkins during the dinner break (`phase === 'dinner'`), when the floor is empty.
 *  3. Periodic restroom cleaning (`HALL_TO_RESTROOM`) between duties.
 *
 * Pure logic, unit-tested in napkinCleaner.test.ts.
 */

import { moveTowardPoint } from './rules.ts';
import type { Napkin } from './djNapkins.ts';
import type { EventPhaseId } from './eventPhases.ts';
import { HALL_TO_RESTROOM } from './venueBreaks.ts';

export type CleanerMode = 'offstage' | 'entering' | 'working' | 'returning';
export type CleanerTask = 'none' | 'spill' | 'dinner_napkins' | 'restroom';

export interface FloorSpill {
  id: number;
  x: number;
  y: number;
  kind: 'champagne' | 'steak';
}

export interface NapkinCleanerState {
  mode: CleanerMode;
  task: CleanerTask;
  x: number;
  y: number;
  speed: number;
  sweepPhase: number;
  /** Timer for cleaning a spill, staying in the restrooms, or waiting before dinner sweep. */
  workTimer: number;
  /** Seconds until the next routine restroom cleaning trip. */
  restroomCleanCooldown: number;
  restroomWp: number;
  /** Active spills dropped on the hall floor from bumped waiter trays. */
  spills: FloorSpill[];
  nextSpillId: number;
  sweptCount: number;
  spillsCleaned: number;
  restroomsCleaned: number;
}

export const CLEANER = {
  /** Back-of-house service door entry point inside the hall corner. */
  door: { x: 425, y: -350 },
  /** Approach waypoint inside the hall before heading onto the dance floor. */
  entryPoint: { x: 260, y: -180 },
  speed: 78,
  /** World radius around the cleaner's broom that sweeps up landed napkins. */
  sweepRadius: 32,
  /** Seconds spent mopping up a dropped waiter tray spill. */
  spillCleanSec: 2.0,
  /** Seconds spent cleaning the restrooms. */
  restroomCleanSec: 6.0,
  /** Seconds between routine restroom cleaning rounds. */
  restroomIntervalSec: 60,
} as const;

export function createNapkinCleaner(): NapkinCleanerState {
  return {
    mode: 'offstage',
    task: 'none',
    x: CLEANER.door.x,
    y: CLEANER.door.y,
    speed: CLEANER.speed,
    sweepPhase: 0,
    workTimer: 0,
    restroomCleanCooldown: CLEANER.restroomIntervalSec,
    restroomWp: 0,
    spills: [],
    nextSpillId: 1,
    sweptCount: 0,
    spillsCleaned: 0,
    restroomsCleaned: 0,
  };
}

/** Record a dropped waiter tray spill on the floor so the cleaner comes out to mop it up. */
export function dropWaiterSpill(
  cleaner: NapkinCleanerState,
  x: number,
  y: number,
  kind: 'champagne' | 'steak'
): FloorSpill {
  const spill: FloorSpill = { id: cleaner.nextSpillId++, x, y, kind };
  cleaner.spills.push(spill);
  return spill;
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

function pickNextTask(cleaner: NapkinCleanerState, napkins: readonly Napkin[], phase: EventPhaseId): CleanerTask {
  if (cleaner.spills.length > 0) return 'spill';
  if (phase === 'dinner' && napkins.some((n) => n.landedFor >= 0)) return 'dinner_napkins';
  if (cleaner.restroomCleanCooldown <= 0) return 'restroom';
  return 'none';
}

/** Advance the venue cleaner one frame; handles dropped spills, dinner napkin sweeping, and restroom cleaning. */
export function stepNapkinCleaner(
  cleaner: NapkinCleanerState,
  napkins: Napkin[],
  phase: EventPhaseId,
  dt: number
): void {
  cleaner.restroomCleanCooldown = Math.max(0, cleaner.restroomCleanCooldown - dt);

  if (cleaner.mode === 'offstage') {
    const next = pickNextTask(cleaner, napkins, phase);
    if (next !== 'none') {
      cleaner.task = next;
      cleaner.mode = 'entering';
      cleaner.x = CLEANER.door.x;
      cleaner.y = CLEANER.door.y;
      cleaner.restroomWp = 0;
      cleaner.workTimer = 0;
    }
    return;
  }

  cleaner.sweepPhase += dt * (cleaner.mode === 'working' ? 9 : 4);

  if (cleaner.mode === 'entering') {
    const mv = moveTowardPoint(cleaner, CLEANER.entryPoint, cleaner.speed, dt, 10);
    cleaner.x = mv.x;
    cleaner.y = mv.y;
    if (phase === 'dinner') cleaner.sweptCount += sweepAround(cleaner.x, cleaner.y, napkins);
    if (mv.arrived) cleaner.mode = 'working';
    return;
  }

  if (cleaner.mode === 'working') {
    // Dropped spills always take priority if one happens while sweeping or heading to restrooms
    if (cleaner.task !== 'spill' && cleaner.spills.length > 0) {
      cleaner.task = 'spill';
      cleaner.workTimer = 0;
    }

    if (cleaner.task === 'spill') {
      const target = cleaner.spills[0];
      if (!target) {
        const next = pickNextTask(cleaner, napkins, phase);
        if (next !== 'none') {
          cleaner.task = next;
          cleaner.restroomWp = 0;
          cleaner.workTimer = 0;
        } else {
          cleaner.mode = 'returning';
          cleaner.task = 'none';
        }
        return;
      }
      const mv = moveTowardPoint(cleaner, target, cleaner.speed, dt, 8);
      cleaner.x = mv.x;
      cleaner.y = mv.y;
      if (mv.arrived) {
        cleaner.workTimer += dt;
        if (cleaner.workTimer >= CLEANER.spillCleanSec) {
          cleaner.spills.shift();
          cleaner.spillsCleaned++;
          cleaner.workTimer = 0;
        }
      }
      return;
    }

    if (cleaner.task === 'dinner_napkins') {
      cleaner.sweptCount += sweepAround(cleaner.x, cleaner.y, napkins);
      const idx = nearestLandedIndex(cleaner.x, cleaner.y, napkins);
      if (idx === -1) {
        cleaner.mode = 'returning';
        cleaner.task = 'none';
        return;
      }
      const mv = moveTowardPoint(cleaner, napkins[idx], cleaner.speed, dt, 6);
      cleaner.x = mv.x;
      cleaner.y = mv.y;
      cleaner.sweptCount += sweepAround(cleaner.x, cleaner.y, napkins);
      return;
    }

    if (cleaner.task === 'restroom') {
      const pt = HALL_TO_RESTROOM[cleaner.restroomWp];
      const mv = moveTowardPoint(cleaner, pt, cleaner.speed, dt, 8);
      cleaner.x = mv.x;
      cleaner.y = mv.y;
      if (mv.arrived) {
        if (cleaner.restroomWp < HALL_TO_RESTROOM.length - 1) {
          cleaner.restroomWp++;
        } else {
          cleaner.workTimer += dt;
          if (cleaner.workTimer >= CLEANER.restroomCleanSec) {
            cleaner.restroomsCleaned++;
            cleaner.restroomCleanCooldown = CLEANER.restroomIntervalSec;
            cleaner.workTimer = 0;
            cleaner.mode = 'returning';
            cleaner.task = 'none';
          }
        }
      }
      return;
    }
  }

  // returning to the service door (still sweeps napkins on the way back during dinner)
  if (phase === 'dinner') cleaner.sweptCount += sweepAround(cleaner.x, cleaner.y, napkins);
  const mv = moveTowardPoint(cleaner, CLEANER.door, cleaner.speed, dt, 8);
  cleaner.x = mv.x;
  cleaner.y = mv.y;
  if (mv.arrived) {
    cleaner.mode = 'offstage';
    cleaner.task = 'none';
  }
}
