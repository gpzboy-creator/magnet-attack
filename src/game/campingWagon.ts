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
import { hasLineOfSight, insideHallFloor } from './playerMovement.ts';
import {
  GARDEN_GATE,
  HALL_EXIT,
  LOBBY,
  PLAYER_CAR,
  PLAYER_CAR_TRUNK_SPOT,
  SERVICE_EXIT,
  insideRect,
  isWalkableOutside,
} from './venueOutside.ts';
import { SIDE_ROOM_DOORWAYS, isInsideIndoorRoom } from './venueRooms.ts';

export type WagonStage = 'at_car' | 'loading' | 'pulling' | 'unloading' | 'parked';
export type StationExposure = 'exposed' | 'semi_hidden' | 'hidden';
export type OutletZone = 'indoor' | 'outdoor';
export type CordHazard = 'safe' | 'traffic';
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

/** Power outlets mounted on the hall, selected side rooms, and courtyard walls — some side rooms have no outlet and require an extension cord. */
export const POWER_OUTLETS: readonly PowerOutlet[] = [
  { id: 'hall_north_dj', x: 185, y: -425, stationPos: { x: 185, y: -365 }, zone: 'indoor', exposure: 'semi_hidden', labelHe: '⚡ שקע קיר במה' },
  { id: 'hall_west_bar', x: -426, y: -150, stationPos: { x: -355, y: -150 }, zone: 'indoor', exposure: 'hidden', labelHe: '⚡ שקע קיר הבר' },
  { id: 'hall_east_corner', x: 428, y: -235, stationPos: { x: 355, y: -235 }, zone: 'indoor', exposure: 'hidden', labelHe: '⚡ שקע קיר צד ימין' },
  { id: 'hall_south_tables', x: -90, y: 424, stationPos: { x: -90, y: 370 }, zone: 'indoor', exposure: 'hidden', labelHe: '⚡ שקע קיר שולחנות' },
  { id: 'staff_room_wall', x: -598, y: 130, stationPos: { x: -530, y: 130 }, zone: 'indoor', exposure: 'hidden', labelHe: '⚡ שקע חדר צוות' },
  { id: 'vip_office_wall', x: -248, y: 530, stationPos: { x: -165, y: 530 }, zone: 'indoor', exposure: 'hidden', labelHe: '⚡ שקע משרד אירועים' },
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
  /** True when the hostile event manager pulled the plug — photographer must reconnect with [E]. */
  powerDisconnected: boolean;
  /** Seconds left while the printer boots (after the station is set up, and after power comes back). */
  printerBootLeft: number;
  /** Seconds left while the angry event manager stands in front of the station (no printing, no cutting). */
  stationBlockedLeft: number;
  /** Wall-free routed polyline from the outlet through any doorways to the workstation. */
  cordPath: Array<{ x: number; y: number }>;
  /** Whether the active extension cord crosses a high-traffic walkway/doorway/dance floor. */
  cordHazard: CordHazard;
  /** Cooldown (seconds) before another guest or staff member can trip on the cord. */
  cordTripCooldown: number;
  /** Visual red-flash timer (seconds) after someone trips on the cord. */
  cordTripFlash: number;
  /** Total number of cord trips during the evening. */
  cordTripCount: number;
  /** Cooldown (seconds) before another guest or waiter can bump into a poorly placed workstation desk. */
  deskBumpCooldown: number;
  /** Visual shake/flash timer after someone bumps the workstation desk. */
  deskBumpFlash: number;
  /** Total number of times guests/staff bumped into the workstation desk. */
  deskBumpCount: number;
  /** True when the workstation is set up outdoors (exposed to rain & faster equipment wear). */
  isOutdoor: boolean;
  /** True when this evening has rain in the forecast (~28% of weddings); dry evenings never rain. */
  rainyEvening: boolean;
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
  /** The printer boots each time the station is set up and each time its power comes back (Shahar, 23.11). */
  printerBootSec: 8,
  unloadSec: 1.8,
  packSec: 1.6,
  /** Distance the wagon trails behind the photographer while pulling. */
  followDist: 30,
  pullSpeedMultiplier: 0.88,
  trunkInteractRadius: 125,
  /** Distance within which the station plugs directly into an outlet; farther stretches an extension cord. */
  outletInteractRadius: 105,
  /** Maximum reach of the extension cord (measured along its wall-free doorway-routed path). */
  maxExtensionCordLength: 360,
  /** Outdoor humidity/dust makes the printer jam & wear down faster. */
  outdoorJamMultiplier: 2.2,
  /** Rain weather cadence & damage timing for outdoor stations (most evenings stay completely dry). */
  rainyEveningChance: 0.28,
  rainCooldownSec: 75,
  rainDurationSec: 12,
  rainStartChance: 0.45,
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
export function createCampingWagon(alreadySetup = false, rng: () => number = Math.random): CampingWagonState {
  const rainyEvening = rng() < WAGON_RULES.rainyEveningChance;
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
      powerDisconnected: false,
      printerBootLeft: 0,
      stationBlockedLeft: 0,
      cordPath: [{ x: 428, y: -235 }, { ...DEFAULT_STATION_POS }],
      cordHazard: 'safe',
      cordTripCooldown: 0,
      cordTripFlash: 0,
      cordTripCount: 0,
      deskBumpCooldown: 0,
      deskBumpFlash: 0,
      deskBumpCount: 0,
      isOutdoor: false,
      rainyEvening,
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
    powerDisconnected: false,
    printerBootLeft: 0,
    stationBlockedLeft: 0,
    cordPath: [],
    cordHazard: 'safe',
    cordTripCooldown: 0,
    cordTripFlash: 0,
    cordTripCount: 0,
    deskBumpCooldown: 0,
    deskBumpFlash: 0,
    deskBumpCount: 0,
    isOutdoor: false,
    rainyEvening,
    isRaining: false,
    rainTimer: WAGON_RULES.rainCooldownSec,
    rainDamageTimer: 0,
    nagCooldown: WAGON_RULES.nagIntervalSec.semi_hidden,
    activeNag: null,
    nagPrintDelay: 0,
  };
}

/** Open doorways & passages through which an extension cord can legally be routed without crossing walls. */
const CORD_DOORWAY_WAYPOINTS: ReadonlyArray<{ x: number; y: number }> = [
  { x: -424, y: -175 }, // storage room door threshold
  { x: -424, y: 130 },  // staff room door threshold
  { x: -424, y: 300 },  // kitchen swinging doors threshold
  { x: 424, y: -40 },   // media room door threshold
  { x: -165, y: 424 },  // VIP office door threshold
  { x: 424, y: 236 },   // hall -> lobby door (hall side)
  { x: 472, y: 236 },   // hall -> lobby door (lobby side)
  { x: 660, y: 236 },   // lobby -> courtyard gate (lobby side)
  { x: 695, y: 236 },   // lobby -> courtyard gate (courtyard side)
  { x: 424, y: -355 },  // hall -> service yard door
  { x: 472, y: -355 },  // service yard side
  { x: 678, y: -275 },  // service yard -> courtyard gate
  { x: 318, y: 424 },   // restroom foyer entrance
  { x: 619, y: 368 },   // bridal suite door
];

const isCordOpen = (x: number, y: number) => insideHallFloor(x, y) || isWalkableOutside(x, y);

function cordSegmentClear(a: { x: number; y: number }, b: { x: number; y: number }): boolean {
  return hasLineOfSight(a, b, isCordOpen, 8);
}

function polylineLength(pts: ReadonlyArray<{ x: number; y: number }>): number {
  let len = 0;
  for (let i = 1; i < pts.length; i++) {
    len += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
  }
  return len;
}

/**
 * Compute the shortest wall-free extension cord path from `outlet` to `target`:
 *  - Direct straight line if no wall lies between them.
 *  - Otherwise routes through 1 or 2 open doorways/passages (so the cord never passes through walls,
 *    and naturally crosses doorways where guests & staff walk).
 * Returns null if no wall-free route exists.
 */
export function computeCordPath(
  outlet: { x: number; y: number },
  target: { x: number; y: number }
): { path: Array<{ x: number; y: number }>; length: number } | null {
  if (!isCordOpen(target.x, target.y)) return null;
  if (cordSegmentClear(outlet, target)) {
    return { path: [{ x: outlet.x, y: outlet.y }, { x: target.x, y: target.y }], length: Math.hypot(target.x - outlet.x, target.y - outlet.y) };
  }
  let bestPath: Array<{ x: number; y: number }> | null = null;
  let bestLen = Infinity;

  // 1-hop doorway routes
  for (const d1 of CORD_DOORWAY_WAYPOINTS) {
    if (!cordSegmentClear(outlet, d1) || !cordSegmentClear(d1, target)) continue;
    const path = [{ x: outlet.x, y: outlet.y }, d1, { x: target.x, y: target.y }];
    const len = polylineLength(path);
    if (len < bestLen) {
      bestLen = len;
      bestPath = path;
    }
  }
  if (bestPath) return { path: bestPath, length: bestLen };

  // 2-hop doorway routes (e.g. hall -> lobby -> courtyard)
  for (const d1 of CORD_DOORWAY_WAYPOINTS) {
    if (!cordSegmentClear(outlet, d1)) continue;
    for (const d2 of CORD_DOORWAY_WAYPOINTS) {
      if (d1 === d2) continue;
      if (!cordSegmentClear(d1, d2) || !cordSegmentClear(d2, target)) continue;
      const path = [{ x: outlet.x, y: outlet.y }, d1, d2, { x: target.x, y: target.y }];
      const len = polylineLength(path);
      if (len < bestLen) {
        bestLen = len;
        bestPath = path;
      }
    }
  }
  return bestPath ? { path: bestPath, length: bestLen } : null;
}

/** Find the closest strategic power outlet within `maxDist` (without crossing walls), or null if none is in reach. */
export function findNearestPowerOutlet(
  x: number,
  y: number,
  maxDist: number = WAGON_RULES.outletInteractRadius
): PowerOutlet | null {
  let best: PowerOutlet | null = null;
  let bestDist = maxDist;
  for (const o of POWER_OUTLETS) {
    const routed = computeCordPath(o, { x, y });
    if (routed && routed.length <= bestDist) {
      bestDist = routed.length;
      best = o;
    }
  }
  return best;
}

/**
 * Returns the power outlet with the shortest wall-free routed cord path to (x, y).
 * If no wall-free route exists, falls back to the nearest outlet by Euclidean distance with `blockedByWall = true`.
 */
export function findClosestPowerOutlet(
  x: number,
  y: number
): { outlet: PowerOutlet; dist: number; path: Array<{ x: number; y: number }>; blockedByWall: boolean } {
  let bestRouted: { outlet: PowerOutlet; dist: number; path: Array<{ x: number; y: number }> } | null = null;
  let nearestRaw = POWER_OUTLETS[0];
  let nearestRawDist = Math.hypot(x - nearestRaw.x, y - nearestRaw.y);

  for (const o of POWER_OUTLETS) {
    const rawD = Math.hypot(x - o.x, y - o.y);
    if (rawD < nearestRawDist) {
      nearestRawDist = rawD;
      nearestRaw = o;
    }
    const routed = computeCordPath(o, { x, y });
    if (routed && (!bestRouted || routed.length < bestRouted.dist)) {
      bestRouted = { outlet: o, dist: routed.length, path: routed.path };
    }
  }
  if (bestRouted) return { ...bestRouted, blockedByWall: false };
  return { outlet: nearestRaw, dist: Infinity, path: [{ x: nearestRaw.x, y: nearestRaw.y }, { x, y }], blockedByWall: true };
}

/** Shortest distance from point (px, py) to segment (ax, ay) -> (bx, by), plus parameter t in [0, 1]. */
function pointToSegment(px: number, py: number, ax: number, ay: number, bx: number, by: number): { dist: number; t: number } {
  const dx = bx - ax;
  const dy = by - ay;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < 1e-6) return { dist: Math.hypot(px - ax, py - ay), t: 0 };
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / lenSq));
  return { dist: Math.hypot(px - (ax + dx * t), py - (ay + dy * t)), t };
}

const CORD_TRAFFIC_ZONES = [
  HALL_EXIT,
  SERVICE_EXIT,
  GARDEN_GATE,
  { minX: -195, maxX: -135, minY: -100, maxY: 100 }, // bar front serving aisle
  { minX: 285, maxX: 350, minY: 420, maxY: 465 }, // restroom entrance
  ...SIDE_ROOM_DOORWAYS,
];

/**
 * Evaluate whether an extension cord polyline crosses a busy walkway, doorway, or dance floor.
 * Setting up is still allowed, but a 'traffic' cord can trip guests and staff!
 */
export function evaluateCordHazard(
  outlet: { x: number; y: number },
  stationPos: { x: number; y: number },
  usesCord: boolean,
  path?: ReadonlyArray<{ x: number; y: number }>
): CordHazard {
  if (!usesCord) return 'safe';
  const pts = path && path.length >= 2 ? path : [outlet, stationPos];
  // Any multi-segment cord routed through a doorway automatically crosses a passage
  if (pts.length > 2) return 'traffic';
  for (let s = 1; s < pts.length; s++) {
    const a = pts[s - 1];
    const b = pts[s];
    if (pointToSegment(0, 0, a.x, a.y, b.x, b.y).dist < HALL_LAYOUT.danceFloorRadius + 16) {
      return 'traffic';
    }
    const steps = 12;
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      const x = a.x + (b.x - a.x) * t;
      const y = a.y + (b.y - a.y) * t;
      if (CORD_TRAFFIC_ZONES.some((r) => insideRect(r, x, y))) return 'traffic';
    }
  }
  return 'safe';
}

export interface CordTripEvent {
  kind: 'waiter' | 'cleaner' | 'guest';
  actorIndex: number;
  x: number;
  y: number;
  scorePenalty: number;
  joyPenalty: number;
  bubbleHe: string;
  feedbackHe: string;
}

/**
 * Check if any moving waiter, cleaner, or guest steps over any segment of an active extension cord
 * and trips. Always allowed to place a hazardous cord, but it actively impacts gameplay.
 */
export function stepCordTripHazard(
  wagon: CampingWagonState,
  guests: ReadonlyArray<{ x: number; y: number; seatedAtTable?: number | null }>,
  waiters: ReadonlyArray<{ x: number; y: number }>,
  cleaner: { x: number; y: number; mode: string } | null,
  active: boolean,
  dt: number
): CordTripEvent | null {
  if (wagon.cordTripCooldown > 0) wagon.cordTripCooldown = Math.max(0, wagon.cordTripCooldown - dt);
  if (wagon.cordTripFlash > 0) wagon.cordTripFlash = Math.max(0, wagon.cordTripFlash - dt);
  if (!active || !wagon.stationPlaced || !wagon.usesExtensionCord || wagon.cordTripCooldown > 0 || !wagon.outletId) {
    return null;
  }
  const outlet = POWER_OUTLETS.find((o) => o.id === wagon.outletId);
  if (!outlet) return null;
  const pts = wagon.cordPath.length >= 2 ? wagon.cordPath : [outlet, wagon.stationPos];
  const totalLen = polylineLength(pts);
  if (totalLen < 45) return null;
  const hitsCord = (x: number, y: number) => {
    for (let s = 1; s < pts.length; s++) {
      const a = pts[s - 1];
      const b = pts[s];
      const segLen = Math.hypot(b.x - a.x, b.y - a.y);
      if (segLen < 12) continue;
      const hit = pointToSegment(x, y, a.x, a.y, b.x, b.y);
      const startMargin = s === 1 ? Math.min(0.2, 20 / segLen) : 0;
      const endMargin = s === pts.length - 1 ? Math.min(0.2, 20 / segLen) : 0;
      if (hit.dist < 18 && hit.t > startMargin && hit.t < 1 - endMargin) return true;
    }
    return false;
  };
  const nextCooldown = wagon.cordHazard === 'traffic' ? 6.0 : 8.5;

  for (let i = 0; i < waiters.length; i++) {
    const w = waiters[i];
    if (!hitsCord(w.x, w.y)) continue;
    wagon.cordTripCooldown = nextCooldown;
    wagon.cordTripFlash = 2.4;
    wagon.cordTripCount++;
    return {
      kind: 'waiter',
      actorIndex: i,
      x: w.x,
      y: w.y,
      scorePenalty: 65,
      joyPenalty: 3,
      bubbleHe: 'אוי! מעדתי על הכבל המאריך! 🍽️💥',
      feedbackHe: '⚠️ מלצר מעד על הכבל המאריך! (−65 נק׳, −3 שמחה) — אפשר להזיז עמדה עם [M]',
    };
  }
  if (cleaner && cleaner.mode !== 'offstage' && hitsCord(cleaner.x, cleaner.y)) {
    wagon.cordTripCooldown = nextCooldown;
    wagon.cordTripFlash = 2.4;
    wagon.cordTripCount++;
    return {
      kind: 'cleaner',
      actorIndex: 0,
      x: cleaner.x,
      y: cleaner.y,
      scorePenalty: 45,
      joyPenalty: 2,
      bubbleHe: 'איי! הכבל המאריך חוסם את המעבר! 🧹🔌',
      feedbackHe: '⚠️ העובד מעד על הכבל המאריך! (−45 נק׳, −2 שמחה) — עדיף להזיז עם [M]',
    };
  }
  for (let i = 0; i < guests.length; i++) {
    const g = guests[i];
    if (g.seatedAtTable != null) continue;
    if (!hitsCord(g.x, g.y)) continue;
    wagon.cordTripCooldown = nextCooldown;
    wagon.cordTripFlash = 2.4;
    wagon.cordTripCount++;
    return {
      kind: 'guest',
      actorIndex: i,
      x: g.x,
      y: g.y,
      scorePenalty: 45,
      joyPenalty: 2,
      bubbleHe: 'אאוץ׳! נתקלתי בכבל המאריך! 🔌😣',
      feedbackHe: '⚠️ אורח מעד על הכבל המאריך! (−45 נק׳, −2 שמחה) — אפשר להזיז עמדה עם [M]',
    };
  }
  return null;
}

export interface StationDeskBumpEvent {
  kind: 'waiter' | 'guest';
  actorIndex: number;
  x: number;
  y: number;
  scorePenalty: number;
  joyPenalty: number;
  jammedPrinter: boolean;
  bubbleHe: string;
  feedbackHe: string;
}

/**
 * Check if any moving guest or waiter bumps into a poorly placed workstation desk (outside the
 * quiet side rooms). Bumping the desk deducts score & joy, knocks waiter trays, and can shake/jam the printer!
 */
export function stepStationDeskBump(
  wagon: CampingWagonState,
  guests: ReadonlyArray<{ x: number; y: number; seatedAtTable?: number | null }>,
  waiters: ReadonlyArray<{ x: number; y: number }>,
  active: boolean,
  dt: number,
  rng: () => number = Math.random
): StationDeskBumpEvent | null {
  if (wagon.deskBumpCooldown > 0) wagon.deskBumpCooldown = Math.max(0, wagon.deskBumpCooldown - dt);
  if (wagon.deskBumpFlash > 0) wagon.deskBumpFlash = Math.max(0, wagon.deskBumpFlash - dt);
  if (!active || !wagon.stationPlaced || wagon.deskBumpCooldown > 0) return null;
  if (isInsideIndoorRoom(wagon.stationPos.x, wagon.stationPos.y)) return null;

  const sx = wagon.stationPos.x;
  const sy = wagon.stationPos.y;
  const bumpRadius = 54;

  for (let i = 0; i < waiters.length; i++) {
    const w = waiters[i];
    if (Math.hypot(w.x - sx, w.y - sy) > bumpRadius) continue;
    wagon.deskBumpCooldown = 7.5;
    wagon.deskBumpFlash = 2.0;
    wagon.deskBumpCount++;
    const jammed = rng() < 0.35;
    return {
      kind: 'waiter',
      actorIndex: i,
      x: w.x,
      y: w.y,
      scorePenalty: 75,
      joyPenalty: 3,
      jammedPrinter: jammed,
      bubbleHe: 'אוי! השולחן של הצלם תקוע פה באמצע! 🍽️💥',
      feedbackHe: jammed
        ? '💥 מלצר נתקע בעמדה, הפיל מגש וטלטל את המדפסת! (−75 נק׳) — הזז עמדה עם [M]'
        : '⚠️ מלצר נתקל בעמדה שלך! (−75 נק׳, −3 שמחה) — עדיף למקם בצד עם [M]',
    };
  }
  for (let i = 0; i < guests.length; i++) {
    const g = guests[i];
    if (g.seatedAtTable != null) continue;
    if (Math.hypot(g.x - sx, g.y - sy) > bumpRadius) continue;
    wagon.deskBumpCooldown = 7.5;
    wagon.deskBumpFlash = 2.0;
    wagon.deskBumpCount++;
    const jammed = rng() < 0.3;
    return {
      kind: 'guest',
      actorIndex: i,
      x: g.x,
      y: g.y,
      scorePenalty: 55,
      joyPenalty: 2,
      jammedPrinter: jammed,
      bubbleHe: 'אאוץ׳! נתקלתי בעמדה של הצלם! 💥😣',
      feedbackHe: jammed
        ? '💥 אורח נתקע בעמדה וגרם לתקיעה במדפסת! (−55 נק׳) — הזז עמדה עם [M]'
        : '⚠️ אורח נתקל בעמדה שלך! (−55 נק׳, −2 שמחה) — עדיף להזיז עם [M]',
    };
  }
  return null;
}

/** Classify how exposed the chosen workstation location is to wedding guests. */
export function evaluateStationExposure(x: number, y: number): StationExposure {
  if (isInsideIndoorRoom(x, y)) return 'hidden';
  const dist = Math.hypot(x, y);
  if (dist < WAGON_RULES.exposedMaxDist) return 'exposed';
  if (dist >= WAGON_RULES.hiddenMinDist) return 'hidden';
  return 'semi_hidden';
}

/** Printer jam probability multiplier (outdoor stations wear down faster). */
export function getStationJamMultiplier(wagon: CampingWagonState): number {
  return wagon.isOutdoor ? WAGON_RULES.outdoorJamMultiplier : 1;
}

/** Workstation can be placed anywhere reachable by a wall-free extension cord within its length limit. */
export function canSetupStationAt(x: number, y: number): boolean {
  const closest = findClosestPowerOutlet(x, y);
  return !closest.blockedByWall && closest.dist <= WAGON_RULES.maxExtensionCordLength;
}

/** The printer can run: power is on and it has finished booting (the manual cutter needs neither). */
export function printerReady(wagon: Pick<CampingWagonState, 'powerDisconnected' | 'printerBootLeft' | 'stationBlockedLeft'>): boolean {
  return !wagon.powerDisconnected && wagon.printerBootLeft <= 0 && wagon.stationBlockedLeft <= 0;
}

/** Reconnect workstation power after the hostile event manager pulled the plug. */
export function reconnectStationPower(
  wagon: CampingWagonState,
  player: { x: number; y: number }
): { ok: boolean; feedbackHe?: string } {
  if (!wagon.stationPlaced || !wagon.powerDisconnected) return { ok: false };
  const outlet = POWER_OUTLETS.find((o) => o.id === wagon.outletId);
  const dDesk = Math.hypot(player.x - wagon.stationPos.x, player.y - wagon.stationPos.y);
  const dWagon = Math.hypot(player.x - wagon.x, player.y - wagon.y);
  const dOutlet = outlet ? Math.hypot(player.x - outlet.x, player.y - outlet.y) : Infinity;
  if (Math.min(dDesk, dWagon, dOutlet) > 170) {
    return { ok: false, feedbackHe: '🔌❌ החשמל מנותק! התקרב לשקע או לעמדה ולחץ [E] לחיבור מחדש' };
  }
  wagon.powerDisconnected = false;
  wagon.printerBootLeft = WAGON_RULES.printerBootSec;
  return { ok: true, feedbackHe: '🔌✅ חיברת את החשמל מחדש! המדפסת מאתחלת…' };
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
  wagon.powerDisconnected = false;
  wagon.cordPath = [];
  wagon.cordHazard = 'safe';
  wagon.cordTripFlash = 0;
  wagon.isOutdoor = false;
  wagon.activeNag = null;
  wagon.rainDamageTimer = 0;
  return { ok: true, feedbackHe: '📦 מקפל את העמדה חזרה לעגלת הקמפינג...' };
}

/** Handle [E] interaction with the camping wagon (load at car trunk, or set up station within wall-free cord reach). */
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
    const { outlet, dist, path, blockedByWall } = findClosestPowerOutlet(pos.x, pos.y);
    if (blockedByWall) {
      return { ok: false, feedbackHe: '❌ לא ניתן להעביר כבל דרך קיר! התקרב לפתח דלת או לשקע חשמל ⚡' };
    }
    if (dist > WAGON_RULES.maxExtensionCordLength) {
      return { ok: false, feedbackHe: '❌ הכבל מאריך קצר מדי! התקרב לשקע חשמל (⚡) או לפתח דלת' };
    }
    const usesCord = dist > WAGON_RULES.outletInteractRadius || path.length > 2;
    const cordHazard = evaluateCordHazard(outlet, pos, usesCord, path);
    const inIndoorArea =
      (Math.abs(pos.x) <= 440 && Math.abs(pos.y) <= 440) ||
      isInsideIndoorRoom(pos.x, pos.y) ||
      insideRect(LOBBY, pos.x, pos.y);
    const isOutdoor = !inIndoorArea;
    wagon.stage = 'unloading';
    wagon.actionTimer = WAGON_RULES.unloadSec;
    wagon.stationPos = pos;
    wagon.outletId = outlet.id;
    wagon.usesExtensionCord = usesCord;
    wagon.powerDisconnected = false;
    wagon.cordPath = path;
    wagon.cordHazard = cordHazard;
    wagon.isOutdoor = isOutdoor;
    return {
      ok: true,
      feedbackHe: isOutdoor
        ? cordHazard === 'traffic'
          ? '⚠️🔌 מקים בחוץ עם כבל שעובר במעבר/דלת — זהירות מגשם ומעידות! 🌧️'
          : '🔌 מחבר חשמל ומקים עמדה בחוץ — שים לב לגשם ובלאי מוגבר! 🌧️'
        : cordHazard === 'traffic'
        ? '⚠️🔌 מושך כבל מאריך דרך הדלת/המעבר — אורחים ועובדים עלולים למעוד עליו!'
        : usesCord
        ? '🔌 מותח כבל מאריך בבטחה מנקודת החשמל הקרובה ומקים עמדה כאן...'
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
  if (wagon.stationBlockedLeft > 0) wagon.stationBlockedLeft = Math.max(0, wagon.stationBlockedLeft - dt);
  if (wagon.stationPlaced && !wagon.powerDisconnected && wagon.printerBootLeft > 0) {
    wagon.printerBootLeft = Math.max(0, wagon.printerBootLeft - dt);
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
      wagon.printerBootLeft = WAGON_RULES.printerBootSec;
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
  if (!wagon.rainyEvening && !wagon.isRaining) return {};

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
