/**
 * Venue Event Manager ("מנהל אירוע"):
 *  - Patrols the venue to coordinate the evening (lobby, reception garden, hall bar, DJ, tables, kitchen).
 *  - Evaluates whether the photographer's workstation is placed in an appropriate spot:
 *      • Inappropriate spots: on/too close to the dance floor, blocking the kitchen doors or inside the
 *        kitchen, blocking main doorways/lobby, or stretching an extension cord across a busy walkway.
 *  - If placed poorly: marches over and issues a stern warning (~14 s to pack up with [M] and relocate).
 *  - If ignored (or if cord trips keep happening): holds a PERMANENT GRUDGE for the rest of the evening!
 *    A hostile event manager periodically shadows & harasses the photographer (score & joy penalties)
 *    and slows down workstation printing/processing for the entire rest of the game.
 *  - ANGER LADDER (Shahar, 23.11): reconnecting the power he pulled, or bumping into a waiter, raises his
 *    anger one level. Level 2+: he pulls the plug again sooner. Level 3: he drags the magnet board to a far
 *    corner. Level 4: also takes magnets off the board and stands in front of the station. Level 5+: also
 *    hides the paper and complains to the couple (lower tips for the rest of the evening).
 *  - WAY OUT (balance 1.2, Shahar 1.12): his anger drops one level after a quiet minute, reconnecting the power
 *    only angers him if you do it while he is still there (within 12 s), and a magnet of his own calms him
 *    down two levels (photograph him, then hand it to him with [E]). At anger 0 the grudge is over.
 *
 * Pure logic, unit-tested in eventManager.test.ts.
 */

import { moveTowardPoint } from './rules.ts';
import type { EventPhaseId } from './eventPhases.ts';
import { POWER_OUTLETS, type CampingWagonState } from './campingWagon.ts';
import { WAITER_BRIEFING_MANAGER_SPOT } from './drinkWaiters.ts';
import { KITCHEN_DOORS } from './kitchenService.ts';
import { HALL_EXIT, LOBBY, insideRect } from './venueOutside.ts';
import { KITCHEN_ROOM } from './venueRooms.ts';

export type StationViolation = 'ok' | 'dance_floor' | 'kitchen' | 'doorway' | 'cord_hazard';
export type ManagerMood = 'patrol' | 'warning' | 'hostile';

export interface EventManagerState {
  x: number;
  y: number;
  facing: number;
  stride: number;
  mood: ManagerMood;
  /** Once true, the manager holds a grudge against the photographer for the ENTIRE rest of the evening. */
  grudgeActive: boolean;
  /** Escalates 0..3 as violations persist; increases harassment frequency & penalties. */
  grudgeLevel: number;
  /** Active violation currently detected at the workstation, or 'ok'. */
  violation: StationViolation;
  /** Countdown while warning the photographer to move the station before escalating to permanent grudge. */
  warningTimer: number;
  /** Countdown between active harassment confrontations once hostile. */
  harassCooldown: number;
  /** Patient countdown before the hostile manager escalates to pulling the workstation's power plug. */
  unplugCooldown: number;
  /** True while the manager is marching over to the active power outlet to unplug it. */
  goingToUnplug: boolean;
  /** How many times the manager has unplugged the workstation this evening. */
  unplugCount: number;
  /** Anger ladder 0..6 (see the header). Raised by reconnecting his unplug and by bumping into waiters. */
  anger: number;
  /** Seconds until his next prank (anger 3+). */
  prankCooldown: number;
  /** The prank he is walking over to do, or null. */
  prank: { kind: ManagerPrank; x: number; y: number } | null;
  /** How many pranks he has played (rotates through the unlocked ones). */
  prankCount: number;
  /** He complained to the couple: tips are lower for the rest of the evening. */
  complainedToCouple: boolean;
  /** Seconds since he last pulled the plug (reconnecting soon after angers him). */
  sinceUnplugSec: number;
  /** Seconds without a new incident; every angerDecaySec of calm takes one anger level off. */
  calmSec: number;
  /** Cord trips already counted (so old trips don't restart a grudge after he calmed down). */
  cordTripsSeen: number;
  /** The photographer photographed him since his last magnet: a magnet of his own can calm him. */
  photographed: boolean;
  /** Seconds until a magnet can calm him again. */
  appeaseCooldown: number;
  /** Current patrol waypoint index. */
  patrolIndex: number;
  /** Pause timer at patrol checkpoints. */
  pauseTimer: number;
  /** Floating speech bubble text (Hebrew) and remaining duration. */
  bubbleText: string | null;
  bubbleTimer: number;
}

export type ManagerPrank = 'move_board' | 'take_magnets' | 'block_station' | 'hide_paper' | 'complain_couple';

/** Which pranks each anger level unlocks. */
export function pranksForAnger(anger: number): ManagerPrank[] {
  const list: ManagerPrank[] = [];
  if (anger >= 3) list.push('move_board');
  if (anger >= 4) list.push('take_magnets', 'block_station');
  if (anger >= 5) list.push('hide_paper', 'complain_couple');
  return list;
}

export interface ManagerStepResult {
  scorePenalty: number;
  /** A prank he just played (the game applies its effect: managerPranks.ts). */
  prank?: ManagerPrank;
  powerUnplugged?: boolean;
  damagedPrinter?: boolean;
  feedbackHe?: string;
}

export const EVENT_MANAGER_RULES = {
  patrolSpeed: 76,
  chaseSpeed: 108,
  /** Seconds the photographer gets to move the workstation after the manager's warning. */
  warningGraceSec: 14,
  /** Seconds between harassment confrontations once the manager holds a grudge. */
  harassIntervalSec: 25,
  harassIntervalSevereSec: 11,
  /** Patient delay before the hostile manager decides to pull the power plug (he does not rush). */
  unplugDelaySec: 38,
  unplugRepeatDelaySec: 55,
  /** Chance that pulling the plug damages the printer (every time; balance 1.2: was 100% from the 2nd). */
  unplugDamageChance: 0.45,
  harassScorePenalty: 30,
  /** Workstation print speed multiplier while the event manager is hostile (affects the rest of the game). */
  hostilePrintSpeedMult: 0.78,
  /** Anger ladder: the unplug repeat delay shrinks by this much per level above 1 (never below the floor). */
  unplugRepeatStepSec: 12,
  unplugRepeatFloorSec: 18,
  maxAnger: 6,
  /** Seconds between pranks at anger 3+. */
  prankIntervalSec: 30,
  /** Tips multiplier for the rest of the evening once he complained to the couple. */
  complainTipMult: 0.75,
  /** Reconnecting the power within this many seconds of his unplug (in his face) raises his anger. */
  reconnectAngerWindowSec: 12,
  /** Every this many seconds without a new incident, his anger drops one level. */
  angerDecaySec: 60,
  /** A magnet of his own takes this many anger levels off… */
  appeaseAnger: 2,
  /** …once per this many seconds. */
  appeaseCooldownSec: 60,
  /** How close the photographer must be to hand him the magnet. */
  appeaseRadius: 80,
} as const;

const PRANK_LINES_HE: Record<ManagerPrank, string> = {
  move_board: '😤 הלוח הזה מפריע! אני מזיז אותו לפינה!',
  take_magnets: '😤 המגנטים האלה לא מאושרים! אני לוקח אותם!',
  block_station: '😤 עמדה סגורה! אני עומד פה ולא זז!',
  hide_paper: '😤 הנייר הזה מבלגן! אני מעלים אותו!',
  complain_couple: '😤 אני הולך להתלונן עליך לחתן ולכלה!',
};

const ANGER_LINES_HE = {
  reconnect: '😡 חיברת שוב?! עכשיו זה אישי!',
  waiter: '😡 נתקלת במלצר שלי?! תיזהר!',
  waiterWarning: '😠 תיזהר מהמלצרים! עוד פעם ואני מתעסק איתך!',
} as const;

const OUTDOOR_PATROL: ReadonlyArray<{ x: number; y: number; line: string }> = [
  { x: 560, y: 236, line: '📋 מוודא שהכניסה ללובי חלקה' },
  { x: 1180, y: 250, line: '📋 קבלת הפנים מתקתקת!' },
  { x: 1380, y: 420, line: '📋 עמדות האוכל מוכנות לאורחים' },
  { x: 760, y: 236, line: '📋 שער הגן פתוח ומסודר' },
];

const HALL_PATROL: ReadonlyArray<{ x: number; y: number; line: string }> = [
  { x: 340, y: 230, line: '📋 קבלת אורחים באולם — הכל מתוקתק' },
  { x: -120, y: -140, line: '📋 בודק שהבר והדיג׳יי מסונכרנים' },
  { x: -310, y: 280, line: '📋 המלצרים יוצאים בזמן מהמטבח!' },
  { x: 180, y: 260, line: '📋 השולחנות ערוכים פיקס' },
  { x: 240, y: -180, line: '📋 סאונד ותאורה — הכל בשליטה' },
];

const HARASS_LINES_HE: ReadonlyArray<string> = [
  '😠 אמרתי לך לא לשים עמדה שם! אני רושם עליך דוח להנהלה!',
  '😤 צלם את כולם, רק לא אותי… אפילו מגנט אחד לא קיבלתי!',
  '📋🚫 המפיק ישמע על הבלאגן שאתה עושה פה!',
  '😠 אתה מפריע למהלך האירוע — אל תתקרב למלצרים שלי!',
  '📋⚠️ מבחינתי אין לך עדיפות יותר באולם הזה!',
];

const VIOLATION_WARNING_HE: Record<Exclude<StationViolation, 'ok'>, string> = {
  dance_floor: '😠 צלם! אי אפשר לשים עמדה באמצע הרחבה — תזיז עם [M]!',
  kitchen: '😠 אתה חוסם למלצרים את המטבח! תזיז את העמדה מיד עם [M]!',
  doorway: '😠 אי אפשר לחסום את הכניסה לאולם! תזיז עם [M]!',
  cord_hazard: '😠 הכבל המאריך שלך מסוכן במעבר! תזיז את העמדה עם [M]!',
};

const BRIEFING_LINES_HE: ReadonlyArray<string> = [
  '📋 תדריך מלצרים! חיוך, מגשים יציבים ושירות 5 כוכבים!',
  '🍽️ כל מלצר אחראי על השולחנות שלו — בלי עיכובים במנות!',
  '🥂 כוסות מלאות ושולחנות נקיים — האורחים תכף נכנסים!',
  '📋 שימו לב לצלם ולציוד שלו — שיהיה לנו ערב מושלם!',
];

export function createEventManager(): EventManagerState {
  return {
    x: WAITER_BRIEFING_MANAGER_SPOT.x,
    y: WAITER_BRIEFING_MANAGER_SPOT.y,
    facing: 1,
    stride: 0,
    mood: 'patrol',
    grudgeActive: false,
    grudgeLevel: 0,
    violation: 'ok',
    warningTimer: 0,
    harassCooldown: 10,
    unplugCooldown: EVENT_MANAGER_RULES.unplugDelaySec,
    goingToUnplug: false,
    unplugCount: 0,
    anger: 0,
    prankCooldown: EVENT_MANAGER_RULES.prankIntervalSec,
    prank: null,
    prankCount: 0,
    complainedToCouple: false,
    sinceUnplugSec: Infinity,
    calmSec: 0,
    cordTripsSeen: 0,
    photographed: false,
    appeaseCooldown: 0,
    patrolIndex: 0,
    pauseTimer: 2,
    bubbleText: BRIEFING_LINES_HE[0],
    bubbleTimer: 4.5,
  };
}

/** Check whether the placed workstation violates venue management rules. */
export function evaluateStationSuitability(wagon: CampingWagonState): StationViolation {
  if (!wagon.stationPlaced) return 'ok';
  const { x, y } = wagon.stationPos;
  if (Math.hypot(x, y) < 225) return 'dance_floor';
  if (Math.hypot(x - KITCHEN_DOORS.x, y - KITCHEN_DOORS.y) < 115 || insideRect(KITCHEN_ROOM, x, y)) {
    return 'kitchen';
  }
  if (insideRect(HALL_EXIT, x, y) || insideRect(LOBBY, x, y)) return 'doorway';
  if (Math.hypot(x - 318, y - 445) < 65) return 'doorway'; // restroom entrance
  if (wagon.usesExtensionCord && wagon.cordHazard === 'traffic') return 'cord_hazard';
  return 'ok';
}

/** Tips multiplier: lower for the rest of the evening once he complained to the couple. */
export function getManagerTipMultiplier(mgr: EventManagerState): number {
  return mgr.complainedToCouple ? EVENT_MANAGER_RULES.complainTipMult : 1;
}

/**
 * One step up the anger ladder. 'reconnect': the photographer plugged the power back in after he pulled
 * it. 'waiter': the photographer bumped into a waiter — the first bump is a warning, the next one makes
 * him hold a grudge.
 */
export function raiseManagerAnger(mgr: EventManagerState, reason: 'reconnect' | 'waiter'): { feedbackHe: string } {
  if (reason === 'waiter' && !mgr.grudgeActive && mgr.anger < 1) {
    mgr.anger = 1;
    mgr.calmSec = 0;
    mgr.bubbleText = ANGER_LINES_HE.waiterWarning;
    mgr.bubbleTimer = 4;
    return { feedbackHe: '📋⚠️ מנהל האירוע ראה שנתקלת במלצר — עוד פעם והוא יתנכל לך' };
  }
  mgr.calmSec = 0;
  mgr.anger = Math.min(EVENT_MANAGER_RULES.maxAnger, Math.max(1, mgr.anger) + 1);
  if (!mgr.grudgeActive) {
    mgr.grudgeActive = true;
    mgr.grudgeLevel = Math.max(1, mgr.grudgeLevel);
    mgr.mood = 'hostile';
  }
  mgr.unplugCooldown = Math.min(mgr.unplugCooldown, unplugRepeatDelay(mgr));
  mgr.bubbleText = ANGER_LINES_HE[reason];
  mgr.bubbleTimer = 4;
  return { feedbackHe: `📋😡 מנהל האירוע כועס יותר (רמה ${mgr.anger})${mgr.anger >= 3 ? ' — הוא יתחיל להציק לך גם בעמדה ובלוח' : ''}` };
}

/**
 * The photographer plugged the power back in. Only angers him if he just pulled it (within
 * reconnectAngerWindowSec): waiting costs printing time but does not escalate.
 */
export function onPowerReconnected(mgr: EventManagerState): { angered: boolean; feedbackHe?: string } {
  if (mgr.sinceUnplugSec > EVENT_MANAGER_RULES.reconnectAngerWindowSec) return { angered: false };
  return { angered: true, feedbackHe: raiseManagerAnger(mgr, 'reconnect').feedbackHe };
}

/** He holds no grudge any more: back to his normal patrol, the station prints at full speed. */
function endGrudge(mgr: EventManagerState, wagon: CampingWagonState): void {
  mgr.anger = 0;
  mgr.grudgeActive = false;
  mgr.grudgeLevel = 0;
  mgr.mood = 'patrol';
  mgr.prank = null;
  mgr.goingToUnplug = false;
  mgr.unplugCooldown = EVENT_MANAGER_RULES.unplugDelaySec;
  mgr.prankCooldown = EVENT_MANAGER_RULES.prankIntervalSec;
  mgr.cordTripsSeen = wagon.cordTripCount;
  mgr.calmSec = 0;
}

/** A shot of the photographer's flash caught him: a magnet of his own can now calm him. */
export function notePhotoOfManager(mgr: EventManagerState): void {
  if (mgr.anger > 0) mgr.photographed = true;
}

/** Can the photographer hand him a magnet right now? */
export function canAppeaseManager(mgr: EventManagerState, player: { x: number; y: number }, magnetsInHand: number): boolean {
  return (
    mgr.anger > 0 &&
    mgr.photographed &&
    mgr.appeaseCooldown <= 0 &&
    magnetsInHand > 0 &&
    Math.hypot(player.x - mgr.x, player.y - mgr.y) <= EVENT_MANAGER_RULES.appeaseRadius
  );
}

/** Hand him a magnet of his own: two anger levels off; at 0 the grudge is over and he steps aside. */
export function appeaseManager(mgr: EventManagerState, wagon: CampingWagonState): { feedbackHe: string } {
  const R = EVENT_MANAGER_RULES;
  mgr.anger = Math.max(0, mgr.anger - R.appeaseAnger);
  mgr.photographed = false;
  mgr.appeaseCooldown = R.appeaseCooldownSec;
  mgr.calmSec = 0;
  wagon.stationBlockedLeft = 0;
  mgr.prank = null;
  mgr.goingToUnplug = false;
  if (mgr.anger === 0) endGrudge(mgr, wagon);
  mgr.bubbleText = mgr.anger === 0 ? '🙂 וואו, מגנט שלי? טוב… סלחתי. רק תיזהר.' : '🙂 מגנט שלי? נו… טוב, קצת יותר טוב.';
  mgr.bubbleTimer = 4.5;
  return { feedbackHe: mgr.anger === 0 ? '🧲🙂 נתת למנהל האירוע מגנט — הוא נרגע לגמרי!' : `🧲🙂 נתת למנהל האירוע מגנט — הכעס ירד (רמה ${mgr.anger})` };
}

/** Seconds until he pulls the plug again: shorter the angrier he is. */
function unplugRepeatDelay(mgr: EventManagerState): number {
  const R = EVENT_MANAGER_RULES;
  return Math.max(R.unplugRepeatFloorSec, R.unplugRepeatDelaySec - R.unplugRepeatStepSec * Math.max(0, mgr.anger - 1));
}

/** Workstation print speed multiplier: slower for the rest of the evening once the manager holds a grudge. */
export function getManagerPrintSpeedMultiplier(mgr: EventManagerState): number {
  return mgr.grudgeActive ? EVENT_MANAGER_RULES.hostilePrintSpeedMult : 1;
}

function walkManagerToward(
  mgr: EventManagerState,
  target: { x: number; y: number },
  speed: number,
  dt: number,
  arrivalDist: number,
  strideRate: number
): boolean {
  const prevX = mgr.x;
  const mv = moveTowardPoint(mgr, target, speed, dt, arrivalDist);
  mgr.x = mv.x;
  mgr.y = mv.y;
  if (!mv.arrived) {
    if (Math.abs(mv.x - prevX) > 0.01) mgr.facing = mv.x >= prevX ? 1 : -1;
    mgr.stride += dt * strideRate;
  }
  return mv.arrived;
}

/** Step the event manager's patrol, inspection of the workstation, warning countdown, and lasting harassment. */
export function stepEventManager(
  mgr: EventManagerState,
  wagon: CampingWagonState,
  player: { x: number; y: number },
  phase: EventPhaseId,
  dt: number,
  rng: () => number = Math.random,
  /** Where his pranks go: the magnet board and the bride (for the complaint). */
  targets?: { board: { x: number; y: number }; couple: { x: number; y: number } | null }
): ManagerStepResult {
  const result: ManagerStepResult = { scorePenalty: 0 };
  if (mgr.bubbleTimer > 0) {
    mgr.bubbleTimer = Math.max(0, mgr.bubbleTimer - dt);
    if (mgr.bubbleTimer === 0) mgr.bubbleText = null;
  }

  const violation = evaluateStationSuitability(wagon);
  mgr.violation = violation;
  mgr.sinceUnplugSec += dt;
  mgr.appeaseCooldown = Math.max(0, mgr.appeaseCooldown - dt);

  // Calming down: a quiet minute (no new incident, station in an allowed spot) takes one anger level off
  if (mgr.anger > 0) {
    mgr.calmSec = violation !== 'ok' ? 0 : mgr.calmSec + dt;
    if (mgr.calmSec >= EVENT_MANAGER_RULES.angerDecaySec) {
      mgr.calmSec = 0;
      mgr.anger -= 1;
      if (mgr.anger <= 0) {
        endGrudge(mgr, wagon);
        mgr.bubbleText = '📋 טוב, נרגעתי. רק בלי עוד תקלות.';
        mgr.bubbleTimer = 4;
        result.feedbackHe = '📋🙂 מנהל האירוע נרגע — העמדה חוזרת למהירות רגילה';
        return result;
      }
      result.feedbackHe = `📋 מנהל האירוע נרגע קצת (רמה ${mgr.anger})`;
    }
  }

  // Escalate immediately to grudge if cord trips pile up (2+ new trips since he last calmed down)
  if (wagon.cordTripCount > mgr.cordTripsSeen && mgr.grudgeActive) {
    mgr.cordTripsSeen = wagon.cordTripCount;
    mgr.calmSec = 0;
  }
  if (!mgr.grudgeActive && wagon.cordTripCount - mgr.cordTripsSeen >= 2) {
    mgr.cordTripsSeen = wagon.cordTripCount;
    mgr.calmSec = 0;
    mgr.grudgeActive = true;
    mgr.grudgeLevel = Math.max(1, mgr.grudgeLevel);
    mgr.mood = 'hostile';
    mgr.harassCooldown = 5;
    mgr.bubbleText = '😠 מספיק עם המעידות על הכבל! מעכשיו אני יושב עליך כל הערב!';
    mgr.bubbleTimer = 5;
    result.feedbackHe = '📋😠 מנהל האירוע התעצבן מהכבל המאריך — הוא מתנכל אליך להמשך כל הערב!';
  }

  // Handle warning -> permanent grudge escalation when station is placed poorly
  if (violation !== 'ok' && !mgr.grudgeActive) {
    if (mgr.mood !== 'warning') {
      mgr.mood = 'warning';
      mgr.warningTimer = EVENT_MANAGER_RULES.warningGraceSec;
      mgr.bubbleText = VIOLATION_WARNING_HE[violation];
      mgr.bubbleTimer = 5;
      result.feedbackHe = `📋⚠️ מנהל האירוע מזהיר: ${VIOLATION_WARNING_HE[violation]}`;
    } else {
      mgr.warningTimer = Math.max(0, mgr.warningTimer - dt);
      // Walk toward the offending workstation to confront the photographer
      walkManagerToward(mgr, { x: wagon.stationPos.x + 42, y: wagon.stationPos.y + 34 }, EVENT_MANAGER_RULES.chaseSpeed, dt, 10, 9);
      if (mgr.warningTimer <= 0) {
        mgr.grudgeActive = true;
        mgr.grudgeLevel = 2;
        mgr.mood = 'hostile';
        mgr.harassCooldown = 6;
        mgr.bubbleText = '😠 התעלמת ממני! מעכשיו אני רודף אותך כל הערב!';
        mgr.bubbleTimer = 5;
        result.scorePenalty = EVENT_MANAGER_RULES.harassScorePenalty;
        result.feedbackHe = '📋😠 מנהל האירוע מתנכל אליך! העמדה איטית יותר עד שהוא יירגע';
      }
    }
    return result;
  }

  // If the photographer moved the station in time before grudge locked in, stand down!
  if (violation === 'ok' && mgr.mood === 'warning' && !mgr.grudgeActive) {
    mgr.mood = 'patrol';
    mgr.warningTimer = 0;
    mgr.bubbleText = '📋 יופי, ככה שמים עמדה כמו מקצוען.';
    mgr.bubbleTimer = 3.5;
  }

  // Permanent hostile mode: lasts for the ENTIRE rest of the evening!
  if (mgr.grudgeActive) {
    mgr.mood = 'hostile';
    mgr.grudgeLevel = violation !== 'ok' ? 3 : Math.max(1, mgr.grudgeLevel);
    mgr.harassCooldown = Math.max(0, mgr.harassCooldown - dt);

    // Patient escalation: if hostility continues and power is plugged in, he can eventually walk over and pull the plug!
    const activeOutlet = wagon.stationPlaced && !wagon.powerDisconnected && wagon.outletId
      ? POWER_OUTLETS.find((o) => o.id === wagon.outletId) ?? null
      : null;
    if (activeOutlet) {
      if (!mgr.goingToUnplug) {
        // Counts down slowly (won't rush); slightly faster if the station is still violating rules
        const rate = violation !== 'ok' ? 1.0 : 0.45;
        mgr.unplugCooldown = Math.max(0, mgr.unplugCooldown - dt * rate);
        if (mgr.unplugCooldown <= 0) {
          mgr.goingToUnplug = true;
          mgr.bubbleText = '🔌😠 נמאס לי! אני הולך לנתק לך את החשמל!';
          mgr.bubbleTimer = 4.5;
          result.feedbackHe = '🔌⚠️ מנהל האירוע צועד לשקע לנתק לך את החשמל!';
        }
      }
      if (mgr.goingToUnplug) {
        const arrived = walkManagerToward(mgr, activeOutlet, EVENT_MANAGER_RULES.chaseSpeed, dt, 16, 9.5);
        if (arrived) {
          wagon.powerDisconnected = true;
          mgr.goingToUnplug = false;
          mgr.unplugCount++;
          mgr.sinceUnplugSec = 0;
          mgr.unplugCooldown = unplugRepeatDelay(mgr);
          const damaged = rng() < EVENT_MANAGER_RULES.unplugDamageChance;
          mgr.bubbleText = damaged ? '🔌💥 ניתקתי לך את החשמל! מקווה שהמדפסת שרדה...' : '🔌😠 ניתקתי לך את החשמל! תחבר לבד!';
          mgr.bubbleTimer = 5;
          result.powerUnplugged = true;
          result.damagedPrinter = damaged;
          result.scorePenalty = 40;
          result.feedbackHe = damaged
            ? '🔌💥 מנהל האירוע ניתק את החשמל וגרם לתקלה במדפסת! חבר [E] ותקן את המדפסת'
            : '🔌❌ מנהל האירוע ניתק לך את החשמל! חיבור מיד מול העיניים שלו ירגיז אותו — [E] בשקע או בעמדה';
        }
        return result;
      }
    } else {
      mgr.goingToUnplug = false;
    }

    // Anger ladder: pranks at anger 3+ (walks over, then does it)
    mgr.anger = Math.max(1, mgr.anger);
    const unlocked = pranksForAnger(mgr.anger);
    if (targets && unlocked.length && wagon.stationPlaced) {
      if (!mgr.prank) {
        mgr.prankCooldown = Math.max(0, mgr.prankCooldown - dt);
        if (mgr.prankCooldown <= 0) {
          let kind = unlocked[mgr.prankCount % unlocked.length];
          if (kind === 'complain_couple' && (mgr.complainedToCouple || !targets.couple)) kind = unlocked[0];
          const at = kind === 'move_board' || kind === 'take_magnets' ? targets.board : kind === 'complain_couple' ? targets.couple! : wagon.stationPos;
          mgr.prank = { kind, x: at.x + 18, y: at.y + 14 };
          mgr.bubbleText = PRANK_LINES_HE[kind];
          mgr.bubbleTimer = 4;
        }
      }
      if (mgr.prank) {
        if (walkManagerToward(mgr, mgr.prank, EVENT_MANAGER_RULES.chaseSpeed, dt, 14, 9.5)) {
          result.prank = mgr.prank.kind;
          if (mgr.prank.kind === 'complain_couple') mgr.complainedToCouple = true;
          mgr.prank = null;
          mgr.prankCount++;
          mgr.prankCooldown = EVENT_MANAGER_RULES.prankIntervalSec;
        }
        return result;
      }
    }

    // Shadow the photographer when harassCooldown is low, otherwise patrol the hall menacingly
    if (mgr.harassCooldown < 5) {
      walkManagerToward(mgr, { x: player.x + 36, y: player.y + 24 }, EVENT_MANAGER_RULES.chaseSpeed, dt, 12, 9.5);
      if (mgr.harassCooldown <= 0) {
        const line = HARASS_LINES_HE[Math.floor((mgr.stride + mgr.grudgeLevel) % HARASS_LINES_HE.length)];
        mgr.bubbleText = line;
        mgr.bubbleTimer = 4.5;
        mgr.harassCooldown =
          violation !== 'ok'
            ? EVENT_MANAGER_RULES.harassIntervalSevereSec
            : EVENT_MANAGER_RULES.harassIntervalSec;
        result.scorePenalty = EVENT_MANAGER_RULES.harassScorePenalty;
        result.feedbackHe = `📋😠 מנהל האירוע מתנכל אליך (−${result.scorePenalty} נק׳, הדפסה איטית)`;
      }
      return result;
    }
  }

  // Pre-event waiter briefing at the start of the evening (couple_shoot & arrival)
  if ((phase === 'couple_shoot' || phase === 'arrival') && !mgr.grudgeActive) {
    const arrived = walkManagerToward(mgr, WAITER_BRIEFING_MANAGER_SPOT, EVENT_MANAGER_RULES.patrolSpeed, dt, 6, 7);
    if (arrived) {
      mgr.facing = 1;
      if (!mgr.bubbleText) {
        mgr.patrolIndex = (mgr.patrolIndex + 1) % BRIEFING_LINES_HE.length;
        mgr.bubbleText = BRIEFING_LINES_HE[mgr.patrolIndex];
        mgr.bubbleTimer = 4.5;
      }
    }
    return result;
  }

  // Normal event management patrol
  const route = phase === 'ceremony' ? OUTDOOR_PATROL : HALL_PATROL;
  const wp = route[mgr.patrolIndex % route.length];
  if (mgr.pauseTimer > 0) {
    mgr.pauseTimer = Math.max(0, mgr.pauseTimer - dt);
    return result;
  }
  const arrived = walkManagerToward(mgr, wp, EVENT_MANAGER_RULES.patrolSpeed, dt, 10, 7);
  if (arrived) {
    mgr.patrolIndex = (mgr.patrolIndex + 1) % route.length;
    mgr.pauseTimer = 3.2;
    if (!mgr.bubbleText) {
      mgr.bubbleText = mgr.grudgeActive ? '😠 עין עליך, צלם...' : wp.line;
      mgr.bubbleTimer = 3.2;
    }
  }
  return result;
}
