/**
 * What the angry event manager's pranks do to the game (anger ladder, eventManager.ts; Shahar 23.11).
 * The manager decides and walks over; this applies the effect through a small host the game provides.
 */

import type { ManagerPrank } from './eventManager.ts';
import type { MagnetBoardState } from './magnetBoardPlacement.ts';

export const PRANK_RULES = {
  /** Most magnets he takes off the board at once. */
  takeMagnets: 2,
  /** Seconds he stands in front of the station. */
  blockSec: 8,
  /** Party joy lost when he complains to the couple. */
  complainJoy: 8,
} as const;

/** Far corners of the hall where he dumps the magnet board (walkable floor, away from the dance floor). */
export const BOARD_DUMP_SPOTS: ReadonlyArray<{ x: number; y: number }> = [
  { x: -360, y: 360 },
  { x: 360, y: 380 },
  { x: -380, y: -300 },
  { x: 380, y: 60 },
];

export interface PrankHost {
  board: MagnetBoardState;
  wagon: { stationPos: { x: number; y: number }; stationBlockedLeft: number };
  /** Take up to n magnets off the board; returns how many were there. */
  takeBoardMagnets(n: number): number;
  /** k random guests (whose magnets those were) lose a heart. */
  guestsLoseHeart(k: number): void;
  /** The blank paper at the station disappears. */
  clearPaper(): void;
  /** Lower the party joy; the bride says something. */
  coupleUpset(joy: number): void;
}

/** Apply one prank; returns the message for the photographer. */
export function applyManagerPrank(kind: ManagerPrank, host: PrankHost): string {
  if (kind === 'move_board') {
    if (host.board.carried) return '😤 מנהל האירוע ניסה לקחת לך את הלוח — טוב שהוא אצלך ביד';
    const far = [...BOARD_DUMP_SPOTS].sort(
      (a, b) => Math.hypot(b.x - host.wagon.stationPos.x, b.y - host.wagon.stationPos.y) - Math.hypot(a.x - host.wagon.stationPos.x, a.y - host.wagon.stationPos.y)
    )[0];
    host.board.x = far.x;
    host.board.y = far.y;
    return '😤🧲 מנהל האירוע גרר את לוח המגנטים לפינה רחוקה! קח אותו חזרה עם [T]';
  }
  if (kind === 'take_magnets') {
    const k = host.takeBoardMagnets(PRANK_RULES.takeMagnets);
    if (k > 0) host.guestsLoseHeart(k);
    return k > 0 ? `😤🧲 מנהל האירוע לקח ${k} מגנטים מהלוח! (−❤ לאורחים שלהם)` : '😤 מנהל האירוע חיפש מגנטים לקחת — הלוח היה ריק';
  }
  if (kind === 'block_station') {
    host.wagon.stationBlockedLeft = PRANK_RULES.blockSec;
    return `😤🚫 מנהל האירוע עומד מול העמדה! אין הדפסה ואין חיתוך ${PRANK_RULES.blockSec} שנ'`;
  }
  if (kind === 'hide_paper') {
    host.clearPaper();
    return '😤📄 מנהל האירוע העלים את הנייר מהעמדה! צריך להביא עוד מהרכב 🚗';
  }
  host.coupleUpset(PRANK_RULES.complainJoy);
  return '😤💍 מנהל האירוע התלונן עליך לחתן ולכלה! הטיפים נמוכים יותר עד סוף הערב';
}
