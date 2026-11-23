/**
 * Movable tripod magnet board state, placement validation, and distance-based scoring rules.
 *
 * The photographer can pick up the magnet board ([T] / mobile button) and place it anywhere inside
 * the hall where it doesn't collide with furniture:
 *  - Ideal rim around the dance floor (172–245 units from center): +15% score/tips, fast guest notice.
 *  - Too close (< 172, inside/crowding the dance floor): −30% score/tips + dancers complain.
 *  - Too far (> 245, far corners/behind tables): −25% score/tips + guests notice magnets much slower.
 */

import { HALL_BAR, HALL_LAYOUT, HALL_TABLES } from './hallLayout.ts';
import { KITCHEN_DOORS } from './kitchenService.ts';
import { GARDEN_GATE, HALL_EXIT, RECEPTION_BAR, SERVICE_EXIT } from './venueOutside.ts';
import { SIDE_ROOM_DOORWAYS } from './venueRooms.ts';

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
  carrySpeedMultiplier: 0.85,
  dropOffset: 24,
  /** Dance floor radius is 168; closer than 172 interferes with dancing. */
  minIdealDist: HALL_LAYOUT.danceFloorRadius + 4,
  /** Beyond 245 from center, guests on the dance floor don't notice or walk to the board on their own. */
  maxIdealDist: 245,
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

const inPaddedRect = (r: { minX: number; maxX: number; minY: number; maxY: number }, x: number, y: number, pad: number) =>
  x >= r.minX - pad && x <= r.maxX + pad && y >= r.minY - pad && y <= r.maxY + pad;

/**
 * Returns a Hebrew reason why the magnet board cannot be placed at (x, y) — e.g. right next to
 * the bar, blocking the DJ stage, kitchen doors, banquet tables, or doorways — or null if allowed.
 */
export function findBoardPlacementBlockReason(x: number, y: number): string | null {
  // Never beside/in front of the hall bar (blocks bartenders & drinks)
  const barHalf = HALL_LAYOUT.bar.length / 2;
  if (
    x >= HALL_BAR.center.x - 65 &&
    x <= HALL_BAR.center.x + 85 &&
    y >= HALL_BAR.center.y - barHalf - 42 &&
    y <= HALL_BAR.center.y + barHalf + 42
  ) {
    return '❌ אי אפשר לשים את לוח המגנטים ליד הבר — הוא מסתיר ומפריע!';
  }
  // Never beside the courtyard reception bar
  if (inPaddedRect(RECEPTION_BAR, x, y, 36)) {
    return '❌ אי אפשר לשים את לוח המגנטים ליד הבר בחצר!';
  }
  // Never hiding the DJ booth/stage
  if (x >= -130 && x <= 130 && y >= -410 && y <= -235) {
    return '❌ אי אפשר להסתיר את עמדת הדיג׳יי עם לוח המגנטים!';
  }
  // Never blocking the kitchen swinging doors
  if (Math.hypot(x - KITCHEN_DOORS.x, y - KITCHEN_DOORS.y) < 88) {
    return '❌ אי אפשר לחסום את דלתות המטבח עם לוח המגנטים!';
  }
  // Never overlapping or hiding banquet tables
  for (const t of HALL_TABLES) {
    if (Math.hypot(x - t.x, y - t.y) < HALL_LAYOUT.reach + 14) {
      return '❌ הלוח קרוב מדי לשולחן ומסתיר לאורחים!';
    }
  }
  // Never blocking doorways or passages
  for (const d of [HALL_EXIT, GARDEN_GATE, SERVICE_EXIT, ...SIDE_ROOM_DOORWAYS]) {
    if (inPaddedRect(d, x, y, 16)) {
      return '❌ אי אפשר לחסום פתח או מעבר עם לוח המגנטים!';
    }
  }
  return null;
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

/** Pick up the board when near it, or drop it in front of the photographer (refused near the bar / obstructing props). */
export function tryToggleCarryBoard(
  board: MagnetBoardState,
  player: { x: number; y: number; isNearBoard: boolean; isSeatedAtStation: boolean; atCutter: boolean },
  aimWX: number,
  aimWY: number
): BoardToggleResult {
  if (board.carried) {
    const drop = computeBoardDropPos(player.x, player.y, aimWX, aimWY);
    const blockedReason = findBoardPlacementBlockReason(drop.x, drop.y);
    if (blockedReason) {
      return { ok: false, feedbackHe: blockedReason };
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
