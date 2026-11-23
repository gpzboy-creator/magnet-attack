/**
 * Movable tripod magnet board state, placement validation, and distance-based scoring rules.
 *
 * The photographer can pick up the magnet board ([T] / mobile button) and place it anywhere inside
 * the hall where it doesn't collide with furniture:
 *  - Ideal rim around the dance floor (172–245 units from center): +15% score/tips, fast guest notice.
 *  - Too close (< 172, inside/crowding the dance floor): −30% score/tips + dancers complain.
 *  - Too far (> 245, far corners/behind tables): −25% score/tips + guests notice magnets much slower.
 */

import { HALL_LAYOUT } from './hallLayout.ts';
import type { FloorObstacle } from './rules.ts';

export type BoardPlacementZone = 'ideal' | 'too_close' | 'too_far';

export interface MagnetBoardState {
  x: number;
  y: number;
  carried: boolean;
  /** Cooldown (seconds) until the next dancer complaint when the board crowds the dance floor. */
  interferenceCooldown: number;
}

export interface BoardZoneEffect {
  readonly scoreMultiplier: number;
  /** Seconds between autonomous guest visits to the board, or null if guests won't come on their own. */
  readonly guestNoticeIntervalSec: number | null;
}

/** Default starting spot: right next to the DJ stage, facing the dance floor (dist ≈ 208 → ideal). */
export const DEFAULT_BOARD_POS = { x: 12, y: -208 } as const;

export const BOARD_PLACEMENT_RULES = {
  obstacleRadius: 10,
  placementClearance: 4,
  carrySpeedMultiplier: 0.85,
  dropOffset: 24,
  /** Dance floor radius is 168; closer than 172 interferes with dancing. */
  minIdealDist: HALL_LAYOUT.danceFloorRadius + 4,
  /** Beyond 245 from center, guests on the dance floor don't notice or walk to the board on their own. */
  maxIdealDist: 245,
  /** Must stay inside the hall disk with wall clearance. */
  maxHallDist: HALL_LAYOUT.hallRadius - 25,
  danceInterferenceRadius: 48,
  danceInterferenceIntervalSec: 4.0,
  danceInterferenceScorePenalty: 25,
  danceInterferenceJoyPenalty: 2,
  farHintIntervalSec: 12.0,
} as const;

export const BOARD_ZONE_EFFECTS: Record<BoardPlacementZone, BoardZoneEffect> = {
  ideal: {
    scoreMultiplier: 1.15,
    guestNoticeIntervalSec: 3.0,
  },
  too_close: {
    scoreMultiplier: 0.7,
    guestNoticeIntervalSec: 3.2,
  },
  too_far: {
    scoreMultiplier: 0.75,
    guestNoticeIntervalSec: null,
  },
};

export function createMagnetBoardState(): MagnetBoardState {
  return {
    x: DEFAULT_BOARD_POS.x,
    y: DEFAULT_BOARD_POS.y,
    carried: false,
    interferenceCooldown: 0,
  };
}

/** Classify a board position by its distance from the dance floor center (0, 0). */
export function evaluateBoardPlacement(x: number, y: number): BoardPlacementZone {
  const dist = Math.hypot(x, y);
  if (dist < BOARD_PLACEMENT_RULES.minIdealDist) return 'too_close';
  if (dist > BOARD_PLACEMENT_RULES.maxIdealDist) return 'too_far';
  return 'ideal';
}

/** True if the board can be placed at (x, y): inside the hall and clear of all static obstacles. */
export function canPlaceBoardAt(
  x: number,
  y: number,
  staticObstacles: readonly FloorObstacle[]
): boolean {
  if (Math.hypot(x, y) > BOARD_PLACEMENT_RULES.maxHallDist) return false;
  const r = BOARD_PLACEMENT_RULES.obstacleRadius + BOARD_PLACEMENT_RULES.placementClearance;
  for (const obs of staticObstacles) {
    if (obs.kind === 'circle') {
      if (Math.hypot(x - obs.x, y - obs.y) < obs.r + r) return false;
    } else {
      const cx = Math.max(obs.minX, Math.min(obs.maxX, x));
      const cy = Math.max(obs.minY, Math.min(obs.maxY, y));
      if (Math.hypot(x - cx, y - cy) < r) return false;
    }
  }
  return true;
}

/** Compute where the carried board will land in front of the photographer. */
export function computeBoardDropPos(
  playerX: number,
  playerY: number,
  aimWX: number,
  aimWY: number
): { x: number; y: number } {
  const len = Math.hypot(aimWX, aimWY);
  const dx = len > 0.001 ? aimWX / len : 0;
  const dy = len > 0.001 ? aimWY / len : 1;
  return {
    x: playerX + dx * BOARD_PLACEMENT_RULES.dropOffset,
    y: playerY + dy * BOARD_PLACEMENT_RULES.dropOffset,
  };
}

/** Scale a board-related score/tip reward by the current board placement zone. */
export function scaleBoardScore(basePoints: number, zone: BoardPlacementZone): number {
  return Math.round(basePoints * BOARD_ZONE_EFFECTS[zone].scoreMultiplier);
}

export interface BoardToggleResult {
  ok: boolean;
  action?: 'picked_up' | 'placed';
  zone?: BoardPlacementZone;
  feedbackHe?: string;
}

/** Pick up the board when near it, or drop it in front of the photographer if the spot is clear. */
export function tryToggleCarryBoard(
  board: MagnetBoardState,
  player: { x: number; y: number; isNearBoard: boolean; isSeatedAtStation: boolean; atCutter: boolean },
  aimWX: number,
  aimWY: number,
  staticObstacles: readonly FloorObstacle[]
): BoardToggleResult {
  if (board.carried) {
    const drop = computeBoardDropPos(player.x, player.y, aimWX, aimWY);
    if (!canPlaceBoardAt(drop.x, drop.y, staticObstacles)) {
      return { ok: false, feedbackHe: '⛔ אי אפשר להניח כאן — בחר מקום פנוי באולם' };
    }
    board.x = drop.x;
    board.y = drop.y;
    board.carried = false;
    board.interferenceCooldown = 0;
    const zone = evaluateBoardPlacement(board.x, board.y);
    return { ok: true, action: 'placed', zone, feedbackHe: '📍 לוח המגנטים הונח' };
  }
  if (!player.isNearBoard || player.isSeatedAtStation || player.atCutter) return { ok: false };
  board.carried = true;
  return { ok: true, action: 'picked_up', feedbackHe: '🚚 מזיז את לוח המגנטים · [T] להניח' };
}

export interface DanceInterferenceGuest {
  x: number;
  y: number;
  hasMagnet?: boolean;
  guestActivity?: string;
  speechBubbleText: string | null;
}

/**
 * Subtle in-world reactions to board placement (no explicit UI tips):
 * - Too close to dance floor: nearby dancers complain and penalize score & joy.
 * - Too far from dance floor with uncollected magnets: occasionally a guest wonders where the board is.
 */
export function stepBoardDanceInterference<G extends DanceInterferenceGuest>(
  board: MagnetBoardState,
  guests: readonly G[],
  isDancing: boolean,
  dt: number,
  availableMagnetsOnBoard = 0
): { guest: G; scorePenalty: number; joyPenalty: number; bubbleHe: string } | null {
  board.interferenceCooldown = Math.max(0, board.interferenceCooldown - dt);
  if (board.carried || !isDancing || board.interferenceCooldown > 0) return null;

  const zone = evaluateBoardPlacement(board.x, board.y);
  if (zone === 'too_close') {
    const r = BOARD_PLACEMENT_RULES.danceInterferenceRadius;
    const annoyed = guests.find(
      (g) => g.guestActivity === 'dancing' && Math.hypot(g.x - board.x, g.y - board.y) <= r
    );
    if (!annoyed) return null;
    board.interferenceCooldown = BOARD_PLACEMENT_RULES.danceInterferenceIntervalSec;
    return {
      guest: annoyed,
      scorePenalty: BOARD_PLACEMENT_RULES.danceInterferenceScorePenalty,
      joyPenalty: BOARD_PLACEMENT_RULES.danceInterferenceJoyPenalty,
      bubbleHe: '😤 הלוח באמצע הרחבה!',
    };
  }

  if (zone === 'too_far' && availableMagnetsOnBoard > 0) {
    const puzzled = guests.find((g) => !g.hasMagnet && g.guestActivity === 'dancing');
    if (!puzzled) return null;
    board.interferenceCooldown = BOARD_PLACEMENT_RULES.farHintIntervalSec;
    return {
      guest: puzzled,
      scorePenalty: 0,
      joyPenalty: 0,
      bubbleHe: 'איפה לוח המגנטים? 🤔',
    };
  }

  return null;
}
