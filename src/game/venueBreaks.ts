/**
 * Realistic venue break behavior for guests and staff across all phases:
 *  - Restroom visits (from both the reception yard and inside the hall, plus rare staff breaks).
 *  - Stepping outside to the courtyard to smoke or get fresh air.
 *  - Joy-driven atmosphere: when partyJoy is high, guests stay inside and dance; when partyJoy
 *    drops, noticeably more guests step outside for fresh air or a cigarette — letting the player
 *    read the room directly from guest behavior.
 *
 * Pure logic, unit-tested in venueBreaks.test.ts.
 */

import { angleToIsoDirection, moveTowardPoint, worldToIso } from './rules.ts';
import type { IsoDirection } from './spriteExtractor.ts';
import { YARD_TO_RESTROOM } from './venueRooms.ts';

export type BreakKind = 'restroom' | 'smoke' | 'fresh_air';
export type BreakStage = 'going' | 'staying' | 'returning';

export interface GuestBreakState {
  kind: BreakKind;
  stage: BreakStage;
  waypoints: Array<{ x: number; y: number }>;
  wpIdx: number;
  stayTimer: number;
  returnActivity: 'dancing' | 'seated';
}

export interface BreakActor {
  id: number;
  x: number;
  y: number;
  direction: IsoDirection;
  strideDist: number;
  celebrateTimer: number;
  wantsPhotoTimer: number;
  speechBubbleText: string | null;
  seekingMagnet?: boolean;
  isSeated?: boolean;
  isEnteringFloor?: boolean;
  isSmoker?: boolean;
  guestActivity?: 'dancing' | 'recruiting' | 'seated' | 'bar' | 'break';
  activityCooldown?: number;
  breakState?: GuestBreakState;
}

/** Waypoints from inside the hall into the restroom foyer (shares the final leg of YARD_TO_RESTROOM). */
export const HALL_TO_RESTROOM: ReadonlyArray<{ x: number; y: number }> = YARD_TO_RESTROOM.slice(-3);

/** Waypoints from inside the hall through the lobby and garden gate into the courtyard. */
export const HALL_TO_COURTYARD: ReadonlyArray<{ x: number; y: number }> = [
  { x: 380, y: 236 },
  { x: 560, y: 236 },
  { x: 675, y: 236 },
];

/** Open spots just outside the garden gate where guests smoke or catch fresh air. */
export const COURTYARD_AIR_SPOTS: ReadonlyArray<{ x: number; y: number }> = [
  { x: 745, y: 210 },
  { x: 755, y: 275 },
  { x: 790, y: 230 },
  { x: 740, y: 335 },
  { x: 815, y: 310 },
];

export const VENUE_BREAKS = {
  /** Reception yard: chance after chatting to visit the restrooms (vs 0.35 buffet). */
  receptionRestroomChance: 0.14,
  receptionMaxRestroom: 2,
  restroomStaySec: [5, 8] as readonly [number, number],
  airStaySec: [8, 13] as readonly [number, number],
  walkSpeed: 54,
  /** Venue staff (waiters): rare restroom breaks, at most one waiter away at a time. */
  staffRestroomDelaySec: [45, 75] as readonly [number, number],
  staffRestroomStaySec: [4, 6] as readonly [number, number],
  staffMaxRestroom: 1,
} as const;

export interface JoyBreakProfile {
  /** Mood tier for tests / inspection. */
  vibe: 'high' | 'medium' | 'low';
  maxInRestroom: number;
  maxOutsideAir: number;
  restroomDelaySec: readonly [number, number];
  airDelaySec: readonly [number, number];
}

/**
 * Sweet-spot break frequency driven by partyJoy (0–100):
 * - High joy (>= 70): dance floor stays packed; rare restroom trip, at most 1 smoker/air guest.
 * - Medium joy (45–69): natural steady flow (up to 2 restroom, 2 outside).
 * - Low joy (< 45): guests visibly drift outside for fresh air / cigarettes (up to 4 outside).
 */
export function breakProfileForJoy(partyJoy: number): JoyBreakProfile {
  if (partyJoy >= 70) {
    return {
      vibe: 'high',
      maxInRestroom: 1,
      maxOutsideAir: 1,
      restroomDelaySec: [16, 26],
      airDelaySec: [22, 34],
    };
  }
  if (partyJoy >= 45) {
    return {
      vibe: 'medium',
      maxInRestroom: 2,
      maxOutsideAir: 2,
      restroomDelaySec: [14, 22],
      airDelaySec: [12, 20],
    };
  }
  return {
    vibe: 'low',
    maxInRestroom: 2,
    maxOutsideAir: 4,
    restroomDelaySec: [12, 20],
    airDelaySec: [6, 11],
  };
}

export function randBetween([min, max]: readonly [number, number], rng: () => number = Math.random): number {
  return min + (max - min) * rng();
}

/** Pick an eligible hall guest and send them on a restroom or courtyard (smoke / fresh air) break. */
export function sendGuestOnBreak(
  guests: BreakActor[],
  kind: 'restroom' | 'air',
  partyJoy: number,
  rng: () => number = Math.random
): BreakActor | null {
  const profile = breakProfileForJoy(partyJoy);
  const activeRestroom = guests.filter((g) => g.guestActivity === 'break' && g.breakState?.kind === 'restroom').length;
  const activeAir = guests.filter((g) => g.guestActivity === 'break' && g.breakState?.kind !== 'restroom').length;

  if (kind === 'restroom' && activeRestroom >= profile.maxInRestroom) return null;
  if (kind === 'air' && activeAir >= profile.maxOutsideAir) return null;

  const candidates = guests.filter(
    (g) =>
      (g.guestActivity === 'dancing' || g.guestActivity === 'seated') &&
      !g.isEnteringFloor &&
      !g.seekingMagnet &&
      g.celebrateTimer <= 0 &&
      (g.activityCooldown ?? 0) <= 0
  );
  // Keep at least 4 guests inside the hall so it never looks completely deserted
  if (candidates.length <= 4) return null;

  // For courtyard air breaks when vibe is high, prefer smokers; when low, anyone steps out for air
  const pool =
    kind === 'air' && profile.vibe === 'high'
      ? candidates.filter((g) => g.isSmoker)
      : candidates;
  const pickFrom = pool.length > 0 ? pool : candidates;
  const guest = pickFrom[Math.floor(rng() * pickFrom.length)];
  const returnActivity: 'dancing' | 'seated' = guest.guestActivity === 'seated' ? 'seated' : 'dancing';

  if (kind === 'restroom') {
    guest.guestActivity = 'break';
    guest.isSeated = false;
    guest.breakState = {
      kind: 'restroom',
      stage: 'going',
      waypoints: HALL_TO_RESTROOM.map((p) => ({ ...p })),
      wpIdx: 0,
      stayTimer: randBetween(VENUE_BREAKS.restroomStaySec, rng),
      returnActivity,
    };
    guest.speechBubbleText = '🚻 רגע לשירותים';
    guest.wantsPhotoTimer = 1.4;
    return guest;
  }

  const spot = COURTYARD_AIR_SPOTS[(guest.id + Math.floor(rng() * COURTYARD_AIR_SPOTS.length)) % COURTYARD_AIR_SPOTS.length];
  const breakKind: BreakKind = guest.isSmoker ? 'smoke' : 'fresh_air';
  guest.guestActivity = 'break';
  guest.isSeated = false;
  guest.breakState = {
    kind: breakKind,
    stage: 'going',
    waypoints: [...HALL_TO_COURTYARD.map((p) => ({ ...p })), { ...spot }],
    wpIdx: 0,
    stayTimer: randBetween(VENUE_BREAKS.airStaySec, rng),
    returnActivity,
  };
  guest.speechBubbleText =
    breakKind === 'smoke'
      ? profile.vibe === 'low'
        ? '🚬 צריך סיגריה בחוץ...'
        : '🚬 יוצא לעשן רגע'
      : profile.vibe === 'low'
      ? '😮‍💨 יוצא קצת לאוויר...'
      : '🌬️ יוצא לנשום אוויר';
  guest.wantsPhotoTimer = 1.6;
  return guest;
}

/** Step one frame of a hall guest currently on a restroom / smoke / fresh-air break. */
export function updateGuestOnBreak(guest: BreakActor, dt: number): void {
  const b = guest.breakState;
  if (!b) {
    guest.guestActivity = 'dancing';
    return;
  }
  guest.isSeated = false;

  if (b.stage === 'going') {
    const target = b.waypoints[b.wpIdx];
    const mv = moveTowardPoint(guest, target, VENUE_BREAKS.walkSpeed, dt, 6);
    const stepLen = Math.hypot(mv.x - guest.x, mv.y - guest.y);
    if (stepLen > 0) {
      const isoG = worldToIso(guest.x, guest.y);
      const isoT = worldToIso(target.x, target.y);
      guest.direction = angleToIsoDirection(Math.atan2(isoT.y - isoG.y, isoT.x - isoG.x));
      guest.strideDist += stepLen * 1.5;
    }
    guest.x = mv.x;
    guest.y = mv.y;
    if (mv.arrived) {
      if (b.wpIdx < b.waypoints.length - 1) {
        b.wpIdx++;
      } else {
        b.stage = 'staying';
      }
    }
    return;
  }

  if (b.stage === 'staying') {
    b.stayTimer -= dt;
    if (b.stayTimer <= 0) {
      b.stage = 'returning';
      b.wpIdx = Math.max(0, b.waypoints.length - 2);
    }
    return;
  }

  // Returning back into the hall along the waypoints in reverse
  const target = b.waypoints[b.wpIdx];
  const mv = moveTowardPoint(guest, target, VENUE_BREAKS.walkSpeed, dt, 8);
  const stepLen = Math.hypot(mv.x - guest.x, mv.y - guest.y);
  if (stepLen > 0) {
    const isoG = worldToIso(guest.x, guest.y);
    const isoT = worldToIso(target.x, target.y);
    guest.direction = angleToIsoDirection(Math.atan2(isoT.y - isoG.y, isoT.x - isoG.x));
    guest.strideDist += stepLen * 1.5;
  }
  guest.x = mv.x;
  guest.y = mv.y;
  if (mv.arrived) {
    if (b.wpIdx > 0) {
      b.wpIdx--;
    } else {
      guest.breakState = undefined;
      guest.guestActivity = b.returnActivity;
      guest.activityCooldown = 14;
    }
  }
}

/** True when a guest is currently standing outside smoking (so the renderer draws the cigarette + smoke). */
export function isGuestSmokingOutside(guest: Pick<BreakActor, 'guestActivity' | 'breakState'>): boolean {
  return guest.guestActivity === 'break' && guest.breakState?.kind === 'smoke' && guest.breakState.stage === 'staying';
}

/** Tick restroom and courtyard air/smoking timers for hall guests, scaled by current partyJoy. */
export function stepHallGuestBreaks(
  timers: { restroomBreakTimer: number; airBreakTimer: number },
  guests: BreakActor[],
  partyJoy: number,
  dt: number,
  rng: () => number = Math.random
): void {
  const profile = breakProfileForJoy(partyJoy);
  timers.restroomBreakTimer -= dt;
  if (timers.restroomBreakTimer <= 0) {
    sendGuestOnBreak(guests, 'restroom', partyJoy, rng);
    timers.restroomBreakTimer = randBetween(profile.restroomDelaySec, rng);
  }
  timers.airBreakTimer -= dt;
  if (timers.airBreakTimer <= 0) {
    sendGuestOnBreak(guests, 'air', partyJoy, rng);
    timers.airBreakTimer = randBetween(profile.airDelaySec, rng);
  }
}
