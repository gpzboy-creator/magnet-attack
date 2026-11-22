/**
 * The couple shoot — the first phase of the evening (Shahar, 22.11).
 *
 *   arrive — the couple gets out of their car (reserved stall, parking row B) and walks to the bridal
 *            suite; the groom waits in the lobby by the suite's door.
 *   bride  — only the bride, in the suite: BRIDE_SHOTS photos of her (no time limit).
 *   tour   — she joins the groom and both follow the photographer (along his own path) for TOUR_SEC.
 *            Three corners have a gold ring; a shot of the couple while both stand in a ring is the
 *            corner's gold photo. Shots elsewhere are regular photos.
 *   home   — back to the suite; then the reception starts.
 *
 * Couple photos give score only (no magnets to print in this phase).
 */

import { moveTowardPoint, worldToIso, angleToIsoDirection } from './rules.ts';
import { FOUNTAIN_POS, PARKING, PHOTO_SPOT, STALLS_ROW_B, STALL_WIDTH } from './venueOutside.ts';
import { BRIDAL_SUITE, SUITE_SPOTS } from './venueRooms.ts';
import { CHUPPAH_SPOTS } from './chuppahIsland.ts';

export const COUPLE_SHOOT = {
  brideShots: 3,
  tourSec: 60,
  cornerRadius: 70,
  walkSpeed: 90,
  followGap: 46,
  scoreBride: 300,
  scoreCorner: 500,
  scoreRegular: 100,
} as const;

export interface CoupleCorner {
  id: 'garden' | 'flowers' | 'chuppah';
  nameHe: string;
  x: number;
  y: number;
}
/** The good spots, in the order of the route (sketch approved 22.11). */
export const COUPLE_CORNERS: CoupleCorner[] = [
  { id: 'garden', nameHe: 'הגן והמזרקה', x: FOUNTAIN_POS.x + 55, y: FOUNTAIN_POS.y + 30 },
  { id: 'flowers', nameHe: 'קיר הפרחים', x: PHOTO_SPOT.x, y: PHOTO_SPOT.y },
  { id: 'chuppah', nameHe: 'החופה', x: (CHUPPAH_SPOTS.bride.x + CHUPPAH_SPOTS.groom.x) / 2, y: (CHUPPAH_SPOTS.bride.y + CHUPPAH_SPOTS.groom.y) / 2 },
];

type Point = { x: number; y: number };

/** The couple's reserved stall (parking row B, nearest the plaza) and where they stand by the car. */
export const COUPLE_CAR = STALLS_ROW_B[0];
export const COUPLE_START: [Point, Point] = [
  { x: COUPLE_CAR.x - 14, y: COUPLE_CAR.y - 95 },
  { x: COUPLE_CAR.x + 16, y: COUPLE_CAR.y - 95 },
];
/** Where the photographer starts: in the aisle by the couple's car. */
export const COUPLE_SHOOT_PLAYER_START: Point = { x: COUPLE_CAR.x + STALL_WIDTH, y: 236 };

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

export type CoupleShootStage = 'arrive' | 'bride' | 'tour' | 'home' | 'done';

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

export function createCoupleShoot(onDone: () => void) {
  let stage: CoupleShootStage = 'done';
  let legs: Point[][] = [[], []];
  let brideShots = 0;
  let tourLeft: number = COUPLE_SHOOT.tourSec;
  let cornersDone = new Set<CoupleCorner['id']>();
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

  function goHome(couple: CoupleShootActor[]) {
    stage = 'home';
    homeSafety = 30;
    const spots = [SUITE_SPOTS.bride, SUITE_SPOTS.groom];
    legs = couple.map((m, i) => [...routeHome(m), spots[i]]);
    say(couple[0], cornersDone.size === COUPLE_CORNERS.length ? '💕 איזה צילומים! חוזרים לחדר' : '⏰ חוזרים לחדר, האורחים מגיעים');
  }

  return {
    get stage() {
      return stage;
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

    start(couple: CoupleShootActor[]) {
      stage = 'arrive';
      brideShots = 0;
      tourLeft = COUPLE_SHOOT.tourSec;
      cornersDone = new Set();
      trail = [];
      couple.forEach((m, i) => {
        m.x = COUPLE_START[i].x;
        m.y = COUPLE_START[i].y;
        m.direction = 'NW';
      });
      legs = [
        [...CAR_TO_LOBBY, GROOM_WAIT, SUITE_DOOR, SUITE_SPOTS.bride].map((p, k) => (k < CAR_TO_LOBBY.length ? { x: p.x - 8, y: p.y - 6 } : p)),
        [...CAR_TO_LOBBY.map((p) => ({ x: p.x + 10, y: p.y + 10 })), GROOM_WAIT],
      ];
      say(couple[0], '💍 הגענו! לחדר הכלה');
    },

    /** Debug (?phase= after the couple shoot): end it at once (the reception puts them in the suite). */
    skip() {
      stage = 'done';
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
        const last = trail[trail.length - 1];
        if (!last || Math.hypot(player.x - last.x, player.y - last.y) > 10) {
          trail.push({ x: player.x, y: player.y });
          if (trail.length > 400) trail.shift();
        }
        couple.forEach((m, i) => {
          if (m.celebrateTimer > 0.6) return; // posing for a corner photo
          const target = trailPoint(player, COUPLE_SHOOT.followGap + i * 30);
          const far = Math.hypot(target.x - m.x, target.y - m.y);
          if (far > 6) walk(m, target, Math.min(260, Math.max(COUPLE_SHOOT.walkSpeed, far * 2.2)), dt);
        });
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
        const corner = inCorner(couple);
        if (corner) {
          cornersDone.add(corner.id);
          couple.forEach((m) => (m.celebrateTimer = 1.6));
          return { score: COUPLE_SHOOT.scoreCorner, icon: '✨', color: '#fbbf24', textHe: `✨ ${corner.nameHe} — תמונת זהב!` };
        }
      }
      return { score: COUPLE_SHOOT.scoreRegular, icon: '📸', color: '#e2e8f0', textHe: '📸 תמונה של הזוג' };
    },

    /** The ring the couple can stand in right now (drawn with "כאן" over the couple). */
    activeCorner(couple: CoupleShootActor[]): CoupleCorner | null {
      return stage === 'tour' ? inCorner(couple) : null;
    },

    get labelHe(): string {
      if (stage === 'arrive') return '💍 הזוג הגיע · לך איתם לחדר החתן והכלה';
      if (stage === 'bride') return `👰 צלם את הכלה בחדר · ${brideShots}/${COUPLE_SHOOT.brideShots}`;
      if (stage === 'tour') {
        const s = Math.ceil(tourLeft);
        return `📸 פינות ${cornersDone.size}/${COUPLE_CORNERS.length} · ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')} · הזוג הולך אחריך`;
      }
      if (stage === 'home') return '🚪 הזוג חוזר לחדר · עוד רגע מגיעים האורחים';
      return '';
    },
  };
}

export type CoupleShootController = ReturnType<typeof createCoupleShoot>;
