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
import { PLAYER_CAR, PLAYER_CAR_TRUNK_SPOT } from './venueOutside.ts';

export type WagonStage = 'at_car' | 'loading' | 'pulling' | 'unloading' | 'parked';
export type StationExposure = 'exposed' | 'semi_hidden' | 'hidden';
export type OutletZone = 'indoor' | 'outdoor';
export type NagChoice = 'print_now' | 'wait';

export interface PowerOutlet {
  id: string;
  x: number;
  y: number;
  stationPos: { x: number; y: number };
  zone: OutletZone;
  exposure: StationExposure;
  labelHe: string;
}

/** Power outlets mounted on the hall and courtyard perimeter walls — extension cords stretch from the nearest wall outlet. */
export const POWER_OUTLETS: readonly PowerOutlet[] = [
  { id: 'hall_north_dj', x: 185, y: -425, stationPos: { x: 185, y: -365 }, zone: 'indoor', exposure: 'semi_hidden', labelHe: '⚡ שקע קיר במה' },
  { id: 'hall_west_bar', x: -426, y: -150, stationPos: { x: -355, y: -150 }, zone: 'indoor', exposure: 'hidden', labelHe: '⚡ שקע קיר הבר' },
  { id: 'hall_east_corner', x: 428, y: -235, stationPos: { x: 355, y: -235 }, zone: 'indoor', exposure: 'hidden', labelHe: '⚡ שקע קיר צד ימין' },
  { id: 'hall_south_tables', x: -90, y: 424, stationPos: { x: -90, y: 370 }, zone: 'indoor', exposure: 'hidden', labelHe: '⚡ שקע קיר שולחנות' },
  { id: 'courtyard_north_wall', x: 696, y: 85, stationPos: { x: 750, y: 85 }, zone: 'outdoor', exposure: 'hidden', labelHe: '⚡ שקע דופן חצר (צפון)' },
  { id: 'courtyard_south_wall', x: 696, y: 395, stationPos: { x: 750, y: 395 }, zone: 'outdoor', exposure: 'hidden', labelHe: '⚡ שקע דופן גן (דרום)' },
] as const;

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
  /** True once the tripod magnet board has been unpacked from the wagon alongside the workstation. */
  boardDeployed: boolean;
  /** Chosen workstation desk center in world coordinates. */
  stationPos: { x: number; y: number };
  /** ID of the power outlet powering the workstation, or null before setup. */
  outletId: string | null;
  /** True when the chosen spot is far enough from the nearest outlet to require an extension cord. */
  usesExtensionCord: boolean;
  /** True when the workstation is set up outdoors (exposed to rain & faster equipment wear). */
  isOutdoor: boolean;
  /** True during an active rain shower outside. */
  isRaining: boolean;
  /** Countdown to next rain check (when dry) or remaining shower duration (when raining). */
  rainTimer: number;
  /** Accumulated seconds of rain hitting an outdoor workstation before shorting/jamming the printer. */
  rainDamageTimer: number;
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
  packSec: 1.6,
  /** Distance the wagon trails behind the photographer while pulling. */
  followDist: 30,
  pullSpeedMultiplier: 0.88,
  trunkInteractRadius: 125,
  /** Distance within which the station plugs directly into an outlet; farther stretches an extension cord. */
  outletInteractRadius: 105,
  /** Maximum reach of the extension cord from the nearest wall power outlet. */
  maxExtensionCordLength: 320,
  /** Outdoor humidity/dust makes the printer jam & wear down faster. */
  outdoorJamMultiplier: 2.2,
  /** Rain weather cadence & damage timing for outdoor stations. */
  rainCooldownSec: 48,
  rainDurationSec: 14,
  rainStartChance: 0.65,
  rainJamSec: 6,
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
      boardDeployed: true,
      stationPos: { ...DEFAULT_STATION_POS },
      outletId: 'hall_east_corner',
      usesExtensionCord: false,
      isOutdoor: false,
      isRaining: false,
      rainTimer: WAGON_RULES.rainCooldownSec,
      rainDamageTimer: 0,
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
    boardDeployed: false,
    stationPos: { ...DEFAULT_STATION_POS },
    outletId: null,
    usesExtensionCord: false,
    isOutdoor: false,
    isRaining: false,
    rainTimer: WAGON_RULES.rainCooldownSec,
    rainDamageTimer: 0,
    nagCooldown: WAGON_RULES.nagIntervalSec.semi_hidden,
    activeNag: null,
    nagPrintDelay: 0,
  };
}

/** Find the closest strategic power outlet within `maxDist`, or null if none is in reach. */
export function findNearestPowerOutlet(
  x: number,
  y: number,
  maxDist: number = WAGON_RULES.outletInteractRadius
): PowerOutlet | null {
  let best: PowerOutlet | null = null;
  let bestDist = maxDist;
  for (const o of POWER_OUTLETS) {
    const d = Math.hypot(x - o.x, y - o.y);
    if (d <= bestDist) {
      bestDist = d;
      best = o;
    }
  }
  return best;
}

/** Always returns the closest power outlet (used to stretch an extension cord from anywhere). */
export function findClosestPowerOutlet(x: number, y: number): { outlet: PowerOutlet; dist: number } {
  let best = POWER_OUTLETS[0];
  let bestDist = Math.hypot(x - best.x, y - best.y);
  for (let i = 1; i < POWER_OUTLETS.length; i++) {
    const o = POWER_OUTLETS[i];
    const d = Math.hypot(x - o.x, y - o.y);
    if (d < bestDist) {
      bestDist = d;
      best = o;
    }
  }
  return { outlet: best, dist: bestDist };
}

/** Classify how exposed the chosen workstation location is to wedding guests. */
export function evaluateStationExposure(x: number, y: number): StationExposure {
  const dist = Math.hypot(x, y);
  if (dist < WAGON_RULES.exposedMaxDist) return 'exposed';
  if (dist >= WAGON_RULES.hiddenMinDist) return 'hidden';
  return 'semi_hidden';
}

/** Printer jam probability multiplier (outdoor stations wear down faster). */
export function getStationJamMultiplier(wagon: CampingWagonState): number {
  return wagon.isOutdoor ? WAGON_RULES.outdoorJamMultiplier : 1;
}

/** Workstation can be placed anywhere within extension-cord reach of a wall power outlet. */
export function canSetupStationAt(x: number, y: number): boolean {
  return findClosestPowerOutlet(x, y).dist <= WAGON_RULES.maxExtensionCordLength;
}

/** Pack up a placed workstation back into the camping wagon so the photographer can relocate it. */
export function packUpStation(
  wagon: CampingWagonState,
  player: { x: number; y: number }
): { ok: boolean; feedbackHe?: string } {
  if (!wagon.stationPlaced || wagon.stage !== 'parked') return { ok: false };
  const dDesk = Math.hypot(player.x - wagon.stationPos.x, player.y - wagon.stationPos.y);
  const dWagon = Math.hypot(player.x - wagon.x, player.y - wagon.y);
  if (Math.min(dDesk, dWagon) > 120) {
    return { ok: false, feedbackHe: '📦 התקרב לעמדה כדי לקפל ולהעביר אותה למקום אחר' };
  }
  wagon.stationPlaced = false;
  wagon.stage = 'loading';
  wagon.actionTimer = WAGON_RULES.packSec;
  wagon.outletId = null;
  wagon.usesExtensionCord = false;
  wagon.isOutdoor = false;
  wagon.activeNag = null;
  wagon.rainDamageTimer = 0;
  return { ok: true, feedbackHe: '📦 מקפל את העמדה חזרה לעגלת הקמפינג...' };
}

/** Handle [E] interaction with the camping wagon (load at car trunk, or set up station within extension cord reach). */
export function interactWithWagon(
  wagon: CampingWagonState,
  player: { x: number; y: number }
): { ok: boolean; feedbackHe?: string } {
  if (wagon.stage === 'at_car') {
    const dTrunk = Math.hypot(player.x - PLAYER_CAR_TRUNK_SPOT.x, player.y - PLAYER_CAR_TRUNK_SPOT.y);
    const dWagon = Math.hypot(player.x - wagon.x, player.y - wagon.y);
    const dCar = Math.hypot(player.x - PLAYER_CAR.x, player.y - PLAYER_CAR.y);
    if (Math.min(dTrunk, dWagon, dCar) > WAGON_RULES.trunkInteractRadius) {
      return { ok: false, feedbackHe: '🚗 התקרב לרכב או לעגלת הקמפינג ולחץ [E] כדי להעמיס ציוד' };
    }
    wagon.stage = 'loading';
    wagon.actionTimer = WAGON_RULES.loadSec;
    return { ok: true, feedbackHe: '🛒 מעמיס מדפסת, לפטופ וחותך לעגלת הקמפינג...' };
  }
  if (wagon.stage === 'pulling') {
    const pos = { x: Math.round(player.x), y: Math.round(player.y - 34) };
    const { outlet, dist } = findClosestPowerOutlet(pos.x, pos.y);
    if (dist > WAGON_RULES.maxExtensionCordLength) {
      return { ok: false, feedbackHe: '❌ הכבל מאריך קצר מדי! התקרב לאחד משקעי החשמל (⚡) על דפנות האולם או החצר' };
    }
    const usesCord = dist > WAGON_RULES.outletInteractRadius;
    const isOutdoor = Math.hypot(pos.x, pos.y) > HALL_LAYOUT.hallRadius + 20;
    wagon.stage = 'unloading';
    wagon.actionTimer = WAGON_RULES.unloadSec;
    wagon.stationPos = pos;
    wagon.outletId = outlet.id;
    wagon.usesExtensionCord = usesCord;
    wagon.isOutdoor = isOutdoor;
    return {
      ok: true,
      feedbackHe: isOutdoor
        ? usesCord
          ? '🔌 מותח כבל מאריך ומקים עמדה בחוץ — שים לב לגשם ובלאי מוגבר! 🌧️'
          : '🔌 מחבר חשמל ומקים עמדה בחוץ — שים לב לגשם ובלאי מוגבר! 🌧️'
        : usesCord
        ? '🔌 מותח כבל מאריך מנקודת החשמל הקרובה ומקים עמדה כאן...'
        : `🔌 מחבר חשמל ומקים עמדה (${outlet.labelHe})...`,
    };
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

/**
 * Step outdoor weather: rain showers can roll in during the evening. If the workstation is set up
 * outdoors, sustained rain shorts/jams the printer and requires the repair kit from the car.
 */
export function stepOutdoorWeather(
  wagon: CampingWagonState,
  dt: number,
  rng: () => number = Math.random
): { rainStarted?: boolean; rainEnded?: boolean; rainJammedPrinter?: boolean } {
  if (!wagon.stationPlaced) return {};

  wagon.rainTimer = Math.max(0, wagon.rainTimer - dt);
  if (!wagon.isRaining) {
    if (wagon.rainTimer <= 0) {
      if (rng() < WAGON_RULES.rainStartChance) {
        wagon.isRaining = true;
        wagon.rainTimer = WAGON_RULES.rainDurationSec;
        wagon.rainDamageTimer = 0;
        return { rainStarted: true };
      }
      wagon.rainTimer = WAGON_RULES.rainCooldownSec * 0.65;
    }
    return {};
  }

  // Active rain shower
  let rainJammedPrinter = false;
  if (wagon.isOutdoor) {
    wagon.rainDamageTimer += dt;
    if (wagon.rainDamageTimer >= WAGON_RULES.rainJamSec) {
      wagon.rainDamageTimer = 0;
      rainJammedPrinter = true;
    }
  }
  if (wagon.rainTimer <= 0) {
    wagon.isRaining = false;
    wagon.rainDamageTimer = 0;
    wagon.rainTimer = WAGON_RULES.rainCooldownSec;
    return { rainEnded: true, rainJammedPrinter };
  }
  return rainJammedPrinter ? { rainJammedPrinter: true } : {};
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
