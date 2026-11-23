/**
 * Opening equipment setup with a collapsible black camping wagon + player-chosen workstation
 * placement and nagging-guest dilemma:
 *  - Start by the photographer's car trunk: load printer, laptop, cutter & supplies into the wagon.
 *  - Pull the loaded wagon into the hall and press [E] to set up the workstation wherever you want.
 *  - Exposed spots (close to the dance floor / center) attract nagging guests demanding an instant
 *    print: either spend 3 s printing on the spot (keeps guests happy, +40 pts) or make them wait
 *    (saves time, −100 pts & −3 joy). Hidden corners attract far fewer interruptions.
 *
 * Pure logic, unit-tested in campingWagon.test.ts.
 */

import { HALL_LAYOUT } from './hallLayout.ts';
import { PLAYER_CAR_TRUNK_SPOT } from './venueOutside.ts';

export type WagonStage = 'at_car' | 'loading' | 'pulling' | 'unloading' | 'parked';
export type StationExposure = 'exposed' | 'semi_hidden' | 'hidden';
export type NagChoice = 'print_now' | 'wait';

export interface NaggingGuestState {
  guestId: number;
  x: number;
  y: number;
  timer: number;
}

export interface CampingWagonState {
  stage: WagonStage;
  x: number;
  y: number;
  /** Seconds remaining in loading (at car) or unloading (setting up desk). */
  actionTimer: number;
  /** True once the workstation equipment has been unloaded onto the desk. */
  stationPlaced: boolean;
  /** Chosen workstation desk center in world coordinates. */
  stationPos: { x: number; y: number };
  /** Seconds until the next nagging guest approaches an exposed workstation. */
  nagCooldown: number;
  /** Active nagging guest waiting at the workstation for the photographer's choice, or null. */
  activeNag: NaggingGuestState | null;
  /** Seconds the photographer is busy printing an instant photo for a nagging guest. */
  nagPrintDelay: number;
}

export const DEFAULT_STATION_POS = { x: 265, y: -262 } as const;

export const WAGON_RULES = {
  loadSec: 2.2,
  unloadSec: 1.8,
  /** Distance the wagon trails behind the photographer while pulling. */
  followDist: 30,
  pullSpeedMultiplier: 0.88,
  trunkInteractRadius: 56,
  /** Exposure thresholds from hall center (0, 0): < 235 = very exposed, 235..320 = semi, > 320 = hidden corner. */
  exposedMaxDist: 235,
  hiddenMinDist: 320,
  /** Cooldown (seconds) between nagging guests by exposure tier. */
  nagIntervalSec: {
    exposed: 16,
    semi_hidden: 32,
    hidden: 75,
  } as Record<StationExposure, number>,
  printNowDelaySec: 3.0,
  printNowScoreBonus: 40,
  printNowJoyBonus: 2,
  waitScorePenalty: 100,
  waitJoyPenalty: 3,
} as const;

/** Create wagon state: `alreadySetup = true` skips the opening wagon phase (for ?phase= shortcuts). */
export function createCampingWagon(alreadySetup = false): CampingWagonState {
  if (alreadySetup) {
    return {
      stage: 'parked',
      x: DEFAULT_STATION_POS.x + 64,
      y: DEFAULT_STATION_POS.y - 6,
      actionTimer: 0,
      stationPlaced: true,
      stationPos: { ...DEFAULT_STATION_POS },
      nagCooldown: WAGON_RULES.nagIntervalSec.hidden,
      activeNag: null,
      nagPrintDelay: 0,
    };
  }
  return {
    stage: 'at_car',
    x: PLAYER_CAR_TRUNK_SPOT.x - 24,
    y: PLAYER_CAR_TRUNK_SPOT.y + 18,
    actionTimer: 0,
    stationPlaced: false,
    stationPos: { ...DEFAULT_STATION_POS },
    nagCooldown: WAGON_RULES.nagIntervalSec.semi_hidden,
    activeNag: null,
    nagPrintDelay: 0,
  };
}

/** Classify how exposed the chosen workstation location is to wedding guests. */
export function evaluateStationExposure(x: number, y: number): StationExposure {
  const dist = Math.hypot(x, y);
  if (dist < WAGON_RULES.exposedMaxDist) return 'exposed';
  if (dist >= WAGON_RULES.hiddenMinDist) return 'hidden';
  return 'semi_hidden';
}

/** True when the photographer is inside the hall and may unload the wagon to set up the desk. */
export function canSetupStationAt(x: number, y: number): boolean {
  return Math.hypot(x, y) <= HALL_LAYOUT.hallRadius - 30;
}

/** Handle [E] interaction with the camping wagon (load at car trunk, or set up station inside hall). */
export function interactWithWagon(
  wagon: CampingWagonState,
  player: { x: number; y: number }
): { ok: boolean; feedbackHe?: string } {
  if (wagon.stage === 'at_car') {
    const d = Math.hypot(player.x - PLAYER_CAR_TRUNK_SPOT.x, player.y - PLAYER_CAR_TRUNK_SPOT.y);
    if (d > WAGON_RULES.trunkInteractRadius) return { ok: false };
    wagon.stage = 'loading';
    wagon.actionTimer = WAGON_RULES.loadSec;
    return { ok: true, feedbackHe: '🛒 מעמיס מדפסת, לפטופ וחותך לעגלת הקמפינג...' };
  }
  if (wagon.stage === 'pulling') {
    if (!canSetupStationAt(player.x, player.y)) {
      return { ok: false, feedbackHe: '🏛️ היכנס עם העגלה לתוך האולם כדי להקים את העמדה!' };
    }
    wagon.stage = 'unloading';
    wagon.actionTimer = WAGON_RULES.unloadSec;
    wagon.stationPos = { x: Math.round(player.x), y: Math.round(player.y - 34) };
    return { ok: true, feedbackHe: '🖨️ מקים את עמדת המגנטים במקום שבחרת...' };
  }
  return { ok: false };
}

/** Step wagon loading, smooth trailing while pulling, and unloading into the placed workstation. */
export function stepCampingWagon(
  wagon: CampingWagonState,
  player: { x: number; y: number },
  dt: number
): { justLoaded?: boolean; justSetup?: boolean } {
  if (wagon.nagPrintDelay > 0) {
    wagon.nagPrintDelay = Math.max(0, wagon.nagPrintDelay - dt);
  }

  if (wagon.stage === 'loading') {
    wagon.actionTimer = Math.max(0, wagon.actionTimer - dt);
    if (wagon.actionTimer <= 0) {
      wagon.stage = 'pulling';
      return { justLoaded: true };
    }
    return {};
  }

  if (wagon.stage === 'pulling') {
    const dx = wagon.x - player.x;
    const dy = wagon.y - player.y;
    const dist = Math.hypot(dx, dy);
    if (dist > WAGON_RULES.followDist) {
      const pull = Math.min(1, dt * 8);
      const tx = player.x + (dx / dist) * WAGON_RULES.followDist;
      const ty = player.y + (dy / dist) * WAGON_RULES.followDist;
      wagon.x += (tx - wagon.x) * pull;
      wagon.y += (ty - wagon.y) * pull;
    }
    return {};
  }

  if (wagon.stage === 'unloading') {
    wagon.actionTimer = Math.max(0, wagon.actionTimer - dt);
    if (wagon.actionTimer <= 0) {
      wagon.stage = 'parked';
      wagon.stationPlaced = true;
      wagon.x = wagon.stationPos.x + 64;
      wagon.y = wagon.stationPos.y - 4;
      const exp = evaluateStationExposure(wagon.stationPos.x, wagon.stationPos.y);
      wagon.nagCooldown = WAGON_RULES.nagIntervalSec[exp];
      return { justSetup: true };
    }
  }
  return {};
}

/** Resolve the photographer's choice when a nagging guest arrives at an exposed workstation. */
export function resolveNaggingGuest(
  wagon: CampingWagonState,
  choice: NagChoice
): { scoreDelta: number; joyDelta: number; delaySec: number; feedbackHe: string } {
  wagon.activeNag = null;
  const exp = evaluateStationExposure(wagon.stationPos.x, wagon.stationPos.y);
  wagon.nagCooldown = WAGON_RULES.nagIntervalSec[exp];

  if (choice === 'print_now') {
    wagon.nagPrintDelay = WAGON_RULES.printNowDelaySec;
    return {
      scoreDelta: WAGON_RULES.printNowScoreBonus,
      joyDelta: WAGON_RULES.printNowJoyBonus,
      delaySec: WAGON_RULES.printNowDelaySec,
      feedbackHe: `🖨️ מדפיס לאורח במקום (${WAGON_RULES.printNowDelaySec} שנ') — מרוצה! +${WAGON_RULES.printNowScoreBonus} נק'`,
    };
  }
  return {
    scoreDelta: -WAGON_RULES.waitScorePenalty,
    joyDelta: -WAGON_RULES.waitJoyPenalty,
    delaySec: 0,
    feedbackHe: `⏳ נתת לאורח להמתין — חסכת זמן, אבל ירדו −${WAGON_RULES.waitScorePenalty} נק'`,
  };
}

/** Tick nagging-guest spawn timer during active hall phases once the workstation is placed. */
export function stepStationNagging(
  wagon: CampingWagonState,
  guests: ReadonlyArray<{ id: number; x: number; y: number }>,
  activeInHall: boolean,
  dt: number
): NaggingGuestState | null {
  if (!wagon.stationPlaced || !activeInHall || wagon.activeNag || guests.length === 0) return null;
  wagon.nagCooldown = Math.max(0, wagon.nagCooldown - dt);
  if (wagon.nagCooldown > 0) return null;

  // Pick the closest guest to the workstation to come ask for their print
  let best = guests[0];
  let bestD = Infinity;
  for (const g of guests) {
    const d = Math.hypot(g.x - wagon.stationPos.x, g.y - wagon.stationPos.y);
    if (d < bestD) {
      bestD = d;
      best = g;
    }
  }
  wagon.activeNag = {
    guestId: best.id,
    x: wagon.stationPos.x - 24,
    y: wagon.stationPos.y + 42,
    timer: 10,
  };
  return wagon.activeNag;
}
