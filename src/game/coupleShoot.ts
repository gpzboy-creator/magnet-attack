/**
 * The couple shoot — the first phase of the evening (Shahar, 22.11).
 *
 *   arrive — the couple gets out of their car (reserved stall, parking row B) and walks to the bridal
 *            suite; the groom waits in the lobby by the suite's door.
 *   bride  — only the bride, in the suite: BRIDE_SHOTS photos of her (no time limit).
 *   tour   — she joins the groom and both follow the photographer (along his own path) for TOUR_SEC.
 *            All unfinished corner rings are shown simultaneously; bringing the couple to a ring
 *            makes them walk to its center and pose facing the photographer. Taking CORNER_SHOTS (3)
 *            photos completes the corner so the couple follows the photographer to the next spot.
 *   home   — back to the suite; then the reception starts.
 *
 * Couple photos give score only (no magnets to print in this phase).
 */

import { moveTowardPoint, worldToIso, angleToIsoDirection } from './rules.ts';
import { FOUNTAIN_POS, PARKING, PHOTO_SPOT, STALLS_ROW_B } from './venueOutside.ts';
import { BRIDAL_SUITE, SUITE_SPOTS } from './venueRooms.ts';
import { CHUPPAH_CORNER_MEET, CHUPPAH_SPOTS } from './chuppahIsland.ts';

export const COUPLE_SHOOT = {
  carShots: 2,
  /** Optional car-shoot wait timeout before the couple walks on their own (skipping deducts points). */
  carWaitMaxSec: 20,
  brideShots: 3,
  cornerShots: 3,
  tourSec: 60,
  cornerRadius: 70,
  /** If the photographer walks farther than this from a posing corner, the couple resumes following. */
  cornerReleaseRadius: 260,
  /** Half-spacing between bride and groom when posing at a corner's center. */
  poseHalfGap: 14,
  walkSpeed: 90,
  followGap: 46,
  scoreCar: 250,
  scoreBride: 300,
  scoreCorner: 500,
  scoreRegular: 100,
} as const;

export interface CoupleCorner {
  id: 'garden' | 'flowers' | 'chuppah';
  nameHe: string;
  /** Where the couple poses (the ring's center, unless `meet` is set). */
  x: number;
  y: number;
  /** Where the photographer brings the couple, when he can't reach the pose spot (the chuppah stage). */
  meet?: { x: number; y: number };
}
/** The ring the photographer brings the couple into (drawn on the ground). */
export const cornerRing = (c: CoupleCorner) => c.meet ?? c;

/** The good spots, in the order of the route (sketch approved 22.11). */
export const COUPLE_CORNERS: CoupleCorner[] = [
  { id: 'garden', nameHe: 'הגן והמזרקה', x: FOUNTAIN_POS.x + 55, y: FOUNTAIN_POS.y + 30 },
  { id: 'flowers', nameHe: 'קיר הפרחים', x: PHOTO_SPOT.x, y: PHOTO_SPOT.y },
  {
    id: 'chuppah',
    nameHe: 'החופה',
    x: (CHUPPAH_SPOTS.bride.x + CHUPPAH_SPOTS.groom.x) / 2,
    y: (CHUPPAH_SPOTS.bride.y + CHUPPAH_SPOTS.groom.y) / 2,
    meet: CHUPPAH_CORNER_MEET,
  },
];

type Point = { x: number; y: number };

/** The couple's reserved stall (parking row B, nearest the plaza) and where they stand by the car. */
export const COUPLE_CAR = STALLS_ROW_B[0];
export const COUPLE_START: [Point, Point] = [
  { x: COUPLE_CAR.x - 14, y: COUPLE_CAR.y - 95 },
  { x: COUPLE_CAR.x + 16, y: COUPLE_CAR.y - 95 },
];

const SUITE_DOOR = { x: 619, y: BRIDAL_SUITE.minY + 14 };
const GROOM_WAIT = { x: 600, y: 345 };
const BRIDE_JOIN = { x: 622, y: 350 };
/** Car → aisle → sidewalk → plaza → courtyard path → garden gate → lobby. */
const CAR_TO_LOBBY: Point[] = [
  { x: COUPLE_CAR.x, y: 236 },
  { x: PARKING.minX - 22, y: 236 },
  { x: 1950, y: 236 },
  { x: 1796, y: 236 },
  { x: 700, y: 236 },
  { x: 619, y: 236 },
];

export type CoupleShootStage = 'car_wait' | 'arrive' | 'bride' | 'tour' | 'home' | 'done';

export interface CoupleShootActor {
  x: number;
  y: number;
  direction: string;
  strideDist: number;
  celebrateTimer: number;
  speechBubbleText: string | null;
  wantsPhotoTimer: number;
  guestType?: string;
}

export interface CoupleShotResult {
  score: number;
  icon: string;
  color: string;
  textHe: string;
}

/** Waypoints from anywhere outside back to the suite (around the pool and through the garden gate). */
export function routeHome(from: Point): Point[] {
  const pts: Point[] = [];
  if (from.y < 120 && from.x > 900) pts.push({ x: Math.min(from.x, 1250), y: -200 }, { x: 915, y: -200 }, { x: 915, y: 236 });
  else if (from.x > 700) pts.push({ x: from.x, y: 236 });
  pts.push({ x: 700, y: 236 }, { x: 619, y: 236 }, SUITE_DOOR);
  return pts;
}

function facePoint(m: CoupleShootActor, target: Point): void {
  const a = worldToIso(m.x, m.y);
  const b = worldToIso(target.x, target.y);
  if (Math.hypot(b.x - a.x, b.y - a.y) > 0.5) {
    m.direction = angleToIsoDirection(Math.atan2(b.y - a.y, b.x - a.x));
  }
}

export function createCoupleShoot(onDone: () => void, onCarSkipped?: () => void) {
  let stage: CoupleShootStage = 'done';
  let legs: Point[][] = [[], []];
  let carShots = 0;
  let carWaitLeft: number = COUPLE_SHOOT.carWaitMaxSec;
  let brideShots = 0;
  let tourLeft: number = COUPLE_SHOOT.tourSec;
  let cornersDone = new Set<CoupleCorner['id']>();
  let cornerShotCounts = new Map<CoupleCorner['id'], number>();
  let posingCorner: CoupleCorner | null = null;
  let trail: Point[] = [];
  let homeSafety = 0;

  function walk(m: CoupleShootActor, target: Point, speed: number, dt: number): boolean {
    const mv = moveTowardPoint(m, target, speed, dt, 2);
    const step = Math.hypot(mv.x - m.x, mv.y - m.y);
    if (step > 0.01) {
      const a = worldToIso(m.x, m.y);
      const b = worldToIso(mv.x, mv.y);
      m.direction = angleToIsoDirection(Math.atan2(b.y - a.y, b.x - a.x));
      m.strideDist += step * 1.5;
    }
    m.x = mv.x;
    m.y = mv.y;
    return Math.hypot(target.x - m.x, target.y - m.y) < 4;
  }

  /** Follow one queue of waypoints; true when it is empty. */
  function followLeg(m: CoupleShootActor, leg: Point[], dt: number): boolean {
    while (leg.length && walk(m, leg[0], COUPLE_SHOOT.walkSpeed, dt)) leg.shift();
    return leg.length === 0;
  }

  function say(m: CoupleShootActor, text: string, sec = 2.2) {
    m.speechBubbleText = text;
    m.wantsPhotoTimer = sec;
  }

  /** The point `gap` world units behind the photographer along the path he walked. */
  function trailPoint(player: Point, gap: number): Point {
    let need = gap;
    let prev = player;
    for (let i = trail.length - 1; i >= 0; i--) {
      const p = trail[i];
      const d = Math.hypot(p.x - prev.x, p.y - prev.y);
      if (d >= need) {
        const t = need / d;
        return { x: prev.x + (p.x - prev.x) * t, y: prev.y + (p.y - prev.y) * t };
      }
      need -= d;
      prev = p;
    }
    return prev;
  }

  function inCorner(couple: CoupleShootActor[]): CoupleCorner | null {
    for (const c of COUPLE_CORNERS) {
      if (cornersDone.has(c.id)) continue;
      if (couple.every((m) => Math.hypot(m.x - c.x, m.y - c.y) <= COUPLE_SHOOT.cornerRadius)) return c;
    }
    return null;
  }

  /** Detect when the photographer brings the couple to an unfinished corner ring. */
  function findEnteredCorner(couple: CoupleShootActor[], player: Point): CoupleCorner | null {
    for (const c of COUPLE_CORNERS) {
      if (cornersDone.has(c.id)) continue;
      const ring = cornerRing(c);
      const playerDist = Math.hypot(player.x - ring.x, player.y - ring.y);
      if (playerDist > COUPLE_SHOOT.cornerReleaseRadius) continue;
      const coupleInRing = couple.some((m) => Math.hypot(m.x - ring.x, m.y - ring.y) <= COUPLE_SHOOT.cornerRadius);
      const playerBroughtClose =
        playerDist <= COUPLE_SHOOT.cornerRadius &&
        couple.some((m) => Math.hypot(m.x - ring.x, m.y - ring.y) <= COUPLE_SHOOT.cornerRadius + 85);
      if (coupleInRing || playerBroughtClose) return c;
    }
    return null;
  }

  function goHome(couple: CoupleShootActor[]) {
    stage = 'home';
    posingCorner = null;
    homeSafety = 30;
    const spots = [SUITE_SPOTS.bride, SUITE_SPOTS.groom];
    legs = couple.map((m, i) => [...routeHome(m), spots[i]]);
    say(couple[0], cornersDone.size === COUPLE_CORNERS.length ? '💕 איזה צילומים! חוזרים לחדר' : '⏰ חוזרים לחדר, האורחים מגיעים');
  }

  return {
    get stage() {
      return stage;
    },
    get carShots() {
      return carShots;
    },
    get brideShots() {
      return brideShots;
    },
    get tourLeft() {
      return tourLeft;
    },
    get cornersDone(): ReadonlySet<CoupleCorner['id']> {
      return cornersDone;
    },
    get posingCorner(): CoupleCorner | null {
      return posingCorner;
    },
    cornerShotsOf(id: CoupleCorner['id']): number {
      return cornerShotCounts.get(id) ?? 0;
    },

    start(couple: CoupleShootActor[]) {
      stage = 'car_wait';
      carShots = 0;
      carWaitLeft = COUPLE_SHOOT.carWaitMaxSec;
      brideShots = 0;
      tourLeft = COUPLE_SHOOT.tourSec;
      cornersDone = new Set();
      cornerShotCounts = new Map();
      posingCorner = null;
      trail = [];
      couple.forEach((m, i) => {
        m.x = COUPLE_START[i].x;
        m.y = COUPLE_START[i].y;
        m.direction = 'SE';
      });
      legs = [
        [...CAR_TO_LOBBY, GROOM_WAIT, SUITE_DOOR, SUITE_SPOTS.bride].map((p, k) => (k < CAR_TO_LOBBY.length ? { x: p.x - 8, y: p.y - 6 } : p)),
        [...CAR_TO_LOBBY.map((p) => ({ x: p.x + 10, y: p.y + 10 })), GROOM_WAIT],
      ];
      say(couple[0], '🚗💍 אנחנו ליד האוטו! (רשות — דילוג מוריד נק׳)', 5);
    },

    /** Debug (?phase= after the couple shoot): end it at once (the reception puts them in the suite). */
    skip() {
      stage = 'done';
      posingCorner = null;
    },

    step(couple: CoupleShootActor[], dt: number, player: Point) {
      if (stage === 'done' || couple.length < 2) return;
      const [bride, groom] = couple;
      couple.forEach((m) => {
        m.celebrateTimer = Math.max(0, m.celebrateTimer - dt);
        if (m.speechBubbleText) {
          m.wantsPhotoTimer -= dt;
          if (m.wantsPhotoTimer <= 0) m.speechBubbleText = null;
        }
      });

      if (stage === 'car_wait') {
        carWaitLeft = Math.max(0, carWaitLeft - dt);
        couple.forEach((m) => facePoint(m, player));
        // Optional car shoot: if the photographer walks away to the courtyard/hall or lets the timer expire, move on with a score penalty
        if (carWaitLeft <= 0 || player.x < 1780) {
          stage = 'arrive';
          say(bride, '🚗 חבל שדילגת על האוטו... ממשיכים לחדר', 3.5);
          onCarSkipped?.();
          return;
        }
        if (!bride.speechBubbleText) say(bride, '🚗📸 מחכים ליד האוטו (רשות · דילוג מוריד נק׳)', 4.5);
        return;
      }

      if (stage === 'arrive') {
        const brideIn = followLeg(bride, legs[0], dt);
        const groomWaiting = followLeg(groom, legs[1], dt);
        if (groomWaiting) groom.direction = 'S';
        if (brideIn) {
          bride.direction = 'W';
          stage = 'bride';
          say(bride, '👰 רק אני בתמונות!', 2.6);
          say(groom, '🤵 מחכה בחוץ', 2.6);
        }
        return;
      }

      if (stage === 'bride') {
        if (brideShots >= COUPLE_SHOOT.brideShots && followLeg(bride, legs[0], dt)) {
          stage = 'tour';
          trail = [{ x: player.x, y: player.y }];
          say(bride, '📸 יאללה, לפינות!');
        }
        return;
      }

      if (stage === 'tour') {
        // Release from posing if the corner was finished or the photographer walked far away
        if (posingCorner) {
          const playerDist = Math.hypot(player.x - posingCorner.x, player.y - posingCorner.y);
          if (cornersDone.has(posingCorner.id) || playerDist > COUPLE_SHOOT.cornerReleaseRadius) {
            posingCorner = null;
            trail = [{ x: player.x, y: player.y }];
          }
        }

        // Lock onto a corner when the photographer brings the couple into it
        if (!posingCorner) {
          const entered = findEnteredCorner(couple, player);
          if (entered) {
            posingCorner = entered;
            const remaining = COUPLE_SHOOT.cornerShots - (cornerShotCounts.get(entered.id) ?? 0);
            say(bride, `📸 נעמדים באמצע! עוד ${remaining} תמונות`, 2.4);
          }
        }

        if (posingCorner) {
          const targets: [Point, Point] = [
            { x: posingCorner.x - COUPLE_SHOOT.poseHalfGap, y: posingCorner.y },
            { x: posingCorner.x + COUPLE_SHOOT.poseHalfGap, y: posingCorner.y },
          ];
          couple.forEach((m, i) => {
            const arrived = walk(m, targets[i], COUPLE_SHOOT.walkSpeed * 1.4, dt);
            if (arrived) facePoint(m, player);
          });
        } else {
          const last = trail[trail.length - 1];
          if (!last || Math.hypot(player.x - last.x, player.y - last.y) > 10) {
            trail.push({ x: player.x, y: player.y });
            if (trail.length > 400) trail.shift();
          }
          couple.forEach((m, i) => {
            if (m.celebrateTimer > 0.6) return; // brief beat after completing a corner
            const target = trailPoint(player, COUPLE_SHOOT.followGap + i * 30);
            const far = Math.hypot(target.x - m.x, target.y - m.y);
            if (far > 6) walk(m, target, Math.min(260, Math.max(COUPLE_SHOOT.walkSpeed, far * 2.2)), dt);
          });
        }

        tourLeft = Math.max(0, tourLeft - dt);
        if (tourLeft <= 0 || cornersDone.size === COUPLE_CORNERS.length) goHome(couple);
        return;
      }

      if (stage === 'home') {
        const a = followLeg(bride, legs[0], dt);
        const b = followLeg(groom, legs[1], dt);
        homeSafety -= dt;
        if ((a && b) || homeSafety <= 0) {
          stage = 'done';
          onDone();
        }
      }
    },

    /** A photo hit `who`: the couple shoot's score for it, or null when it isn't a couple-shoot photo. */
    onShot(who: CoupleShootActor, couple: CoupleShootActor[], player: Point): CoupleShotResult | null {
      if (stage === 'done' || !couple.includes(who)) return null;
      if (stage === 'car_wait') {
        carShots++;
        couple.forEach((m) => (m.celebrateTimer = 0.65));
        if (carShots >= COUPLE_SHOOT.carShots) {
          stage = 'arrive';
          say(couple[0], '✨ איזה תמונות! עכשיו לחדר הכלה 💍', 3.2);
        } else {
          say(couple[0], `📸 עוד תמונה אחת ליד האוטו!`, 2.2);
        }
        return {
          score: COUPLE_SHOOT.scoreCar,
          icon: '🚗',
          color: '#fbbf24',
          textHe: `🚗 תמונת הגעה ליד האוטו ${carShots}/${COUPLE_SHOOT.carShots}`,
        };
      }
      if (stage === 'bride') {
        const inSuite = (p: Point) => p.x >= BRIDAL_SUITE.minX && p.x <= BRIDAL_SUITE.maxX && p.y >= BRIDAL_SUITE.minY && p.y <= BRIDAL_SUITE.maxY;
        if (who !== couple[0] || !inSuite(player) || brideShots >= COUPLE_SHOOT.brideShots) return null;
        brideShots++;
        if (brideShots >= COUPLE_SHOOT.brideShots) {
          legs[0] = [SUITE_DOOR, BRIDE_JOIN];
          say(who, '✨ מושלם! הולכים לחתן');
        }
        return { score: COUPLE_SHOOT.scoreBride, icon: '👰', color: '#fbbf24', textHe: `👰 הכלה ${brideShots}/${COUPLE_SHOOT.brideShots}` };
      }
      if (stage === 'tour') {
        const corner = posingCorner ?? inCorner(couple);
        if (corner && !cornersDone.has(corner.id)) {
          const count = (cornerShotCounts.get(corner.id) ?? 0) + 1;
          cornerShotCounts.set(corner.id, count);
          if (count >= COUPLE_SHOOT.cornerShots) {
            cornersDone.add(corner.id);
            posingCorner = null;
            trail = [{ x: player.x, y: player.y }];
            couple.forEach((m) => (m.celebrateTimer = 1.0));
            say(
              couple[0],
              cornersDone.size === COUPLE_CORNERS.length
                ? '💕 מושלם! סיימנו את כל הפינות'
                : '✨ מעולה! ממשיכים למיקום הבא'
            );
            return {
              score: COUPLE_SHOOT.scoreCorner,
              icon: '✨',
              color: '#fbbf24',
              textHe: `✨ ${corner.nameHe} הושלם (${count}/${COUPLE_SHOOT.cornerShots})!`,
            };
          }
          couple.forEach((m) => (m.celebrateTimer = 0.45));
          return {
            score: COUPLE_SHOOT.scoreCorner,
            icon: '📸',
            color: '#fbbf24',
            textHe: `📸 ${corner.nameHe} ${count}/${COUPLE_SHOOT.cornerShots}`,
          };
        }
      }
      return { score: COUPLE_SHOOT.scoreRegular, icon: '📸', color: '#e2e8f0', textHe: '📸 תמונה של הזוג' };
    },

    /** The ring the couple is posing/standing in right now. */
    activeCorner(couple: CoupleShootActor[]): CoupleCorner | null {
      if (stage !== 'tour') return null;
      if (posingCorner && !cornersDone.has(posingCorner.id)) return posingCorner;
      return inCorner(couple);
    },

    get labelHe(): string {
      if (stage === 'car_wait') return `🚗 צלם ליד הרכב (רשות · דילוג = −150 נק׳) · ${carShots}/${COUPLE_SHOOT.carShots}`;
      if (stage === 'arrive') return '💍 הזוג הולך לחדר החתן והכלה · בוא אחריהם';
      if (stage === 'bride') return `👰 צלם את הכלה בחדר · ${brideShots}/${COUPLE_SHOOT.brideShots}`;
      if (stage === 'tour') {
        const s = Math.ceil(tourLeft);
        const clock = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
        if (posingCorner) {
          const done = cornerShotCounts.get(posingCorner.id) ?? 0;
          return `📸 ${posingCorner.nameHe} · ${done}/${COUPLE_SHOOT.cornerShots} תמונות · ${clock}`;
        }
        return `📸 פינות ${cornersDone.size}/${COUPLE_CORNERS.length} · ${clock} · הבא את הזוג לעיגול`;
      }
      if (stage === 'home') return '🚪 הזוג חוזר לחדר · עוד רגע מגיעים האורחים';
      return '';
    },
  };
}

export type CoupleShootController = ReturnType<typeof createCoupleShoot>;
