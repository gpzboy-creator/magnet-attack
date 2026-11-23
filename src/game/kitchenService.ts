/**
 * Hall kitchen double swinging doors, folding wooden tray stands ("חמורים" — 1 per 2 banquet
 * tables), oval catering trays with 3–4 plates (beef / chicken / fish / leftovers), and tray-drop
 * collision penalty rules.
 *
 * Pure logic, unit-tested in kitchenService.test.ts.
 */

export type DishKind = 'beef' | 'chicken' | 'fish';
export type PlateState = 'full' | 'leftover';

export interface ServedPlate {
  dish: DishKind;
  state: PlateState;
}

export interface TrayStand {
  readonly id: number;
  readonly x: number;
  readonly y: number;
  /** The 1–2 banquet table IDs this folding stand serves. */
  readonly tableIds: readonly number[];
  /** Plates currently sitting on a tray placed on this stand (empty when no tray is resting here). */
  trayPlates: ServedPlate[];
}

/**
 * Double swinging kitchen doors on the right hall wall (between the workstation and the lobby door)
 * so waiters carrying 3–4 plate trays cross the photographer's active lanes for real dodging action.
 */
export const KITCHEN_DOORS = {
  x: 428,
  y: 40,
  width: 58,
  pickupPoint: { x: 404, y: 40 },
} as const;

export const KITCHEN_SERVICE = {
  /** Plates carried per dinner tray run. */
  minPlatesPerTray: 3,
  maxPlatesPerTray: 4,
  /** Score lost when the photographer bumps into a waiter carrying a tray and knocks it down. */
  trayDropScorePenalty: 150,
  /** Collision radius when bumping a carrying waiter (generous enough to create real dodging tension). */
  carryingBumpRadius: 28,
  emptyBumpRadius: 20,
} as const;

/** Four folding tray stands ("חמורים") placed beside the 7 banquet tables (1 per every 2 tables). */
const STAND_LAYOUT: ReadonlyArray<{ id: number; x: number; y: number; tableIds: readonly number[] }> = [
  { id: 1, x: -242, y: 278, tableIds: [1, 5] },
  { id: 2, x: -65, y: 286, tableIds: [2, 5] },
  { id: 3, x: 65, y: 286, tableIds: [3, 6] },
  { id: 4, x: 242, y: 278, tableIds: [4, 7] },
];

export function createTrayStands(): TrayStand[] {
  return STAND_LAYOUT.map((s) => ({
    ...s,
    trayPlates: [],
  }));
}

const DISHES: readonly DishKind[] = ['beef', 'chicken', 'fish'];

/** Build a dinner tray of 3–4 full plates (beef, chicken, or fish). */
export function buildDinnerTray(rng: () => number = Math.random): ServedPlate[] {
  const span = KITCHEN_SERVICE.maxPlatesPerTray - KITCHEN_SERVICE.minPlatesPerTray + 1;
  const count = KITCHEN_SERVICE.minPlatesPerTray + Math.floor(rng() * span);
  return Array.from({ length: count }, () => ({
    dish: DISHES[Math.floor(rng() * DISHES.length)],
    state: 'full' as const,
  }));
}

/** Find the tray stand assigned to a given banquet table ID (falls back to stand 1). */
export function standForTable(stands: readonly TrayStand[], tableId: number | undefined): TrayStand {
  if (tableId != null) {
    const found = stands.find((s) => s.tableIds.includes(tableId));
    if (found) return found;
  }
  return stands[0];
}

/** Score penalty and drop flag when the photographer collides with a waiter. */
export function evaluateWaiterBump(carrying: boolean): { dropped: boolean; scorePenalty: number } {
  if (!carrying) return { dropped: false, scorePenalty: 0 };
  return { dropped: true, scorePenalty: KITCHEN_SERVICE.trayDropScorePenalty };
}
