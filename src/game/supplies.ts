/**
 * Printing supplies & the photographer's car (pure logic, tested).
 *
 *  - Every printed magnet sheet uses 1 blank magnet sheet and some toner.
 *  - The car holds ONE spare toner cartridge per evening (Shahar 23.11: nobody swaps more than one
 *    toner at a wedding). It is only taken when the toner is low, so it is not wasted at 90%.
 *  - A print job can jam the printer; the first jam needs the repair kit from the car. The kit then stays at
 *    the station (balance 1.2, Shahar 1.12): later jams are fixed by standing at the station a few seconds.
 *  - At the car (parking lot) the photographer loads what the station needs and carries it back;
 *    the load is delivered when he reaches the workstation.
 */

export const SUPPLY = {
  /** Blank magnet sheets at the station at the start of an event. */
  startSheets: 10,
  /** Sheets in one pack taken from the car. */
  sheetsPerPack: 16,
  /** Most blank sheets the station holds. */
  maxSheets: 24,
  /** Toner %, used per printed sheet. */
  tonerStart: 70,
  tonerPerSheet: 6,
  /** Spare toner cartridges in the car, per evening. */
  spareToners: 1,
  /** The cartridge is taken from the trunk only below this toner % (about 4 sheets left). */
  tonerSwapBelow: 30,
  /** Photos printed on one magnet sheet (matches the workstation timing). */
  photosPerSheet: 4,
  /** Chance that a print job jams the printer. */
  jamChance: 0.12,
  /** Seconds standing at the open trunk to load the supplies. */
  loadSec: 1.6,
  /** Seconds standing at the station to fix a jam once the repair kit is there. */
  stationRepairSec: 4,
} as const;

export interface SupplyState {
  sheets: number;
  toner: number;
  jammed: boolean;
  /** Toner cartridges still in the car this evening. */
  spareToners: number;
  /** The repair kit was brought from the car and stays at the station. */
  kitAtStation: boolean;
  /** Seconds left of an on-the-spot repair (0 = not repairing). */
  repairLeft: number;
}

export interface CarriedLoad {
  sheets: number;
  toner: boolean;
  repairKit: boolean;
}

export const EMPTY_LOAD: CarriedLoad = { sheets: 0, toner: false, repairKit: false };

export function createSupplies(): SupplyState {
  return { sheets: SUPPLY.startSheets, toner: SUPPLY.tonerStart, jammed: false, spareToners: SUPPLY.spareToners, kitAtStation: false, repairLeft: 0 };
}

export type PrintBlock = 'jam' | 'toner' | 'sheets';

/**
 * How many of `photos` can be printed now. Partial jobs print what the sheets and toner allow;
 * the rest stays on the computer.
 */
export function planPrint(
  state: SupplyState,
  photos: number
): { photos: number; sheets: number; blockedBy: PrintBlock | null; limitedBy: PrintBlock | null } {
  if (state.jammed) return { photos: 0, sheets: 0, blockedBy: 'jam', limitedBy: null };
  const sheetsWanted = Math.ceil(Math.max(0, photos) / SUPPLY.photosPerSheet);
  const tonerSheets = Math.floor(state.toner / SUPPLY.tonerPerSheet);
  const sheets = Math.min(sheetsWanted, state.sheets, tonerSheets);
  if (sheets <= 0) {
    return { photos: 0, sheets: 0, blockedBy: state.sheets <= 0 ? 'sheets' : 'toner', limitedBy: null };
  }
  const limitedBy: PrintBlock | null =
    sheets < sheetsWanted ? (state.sheets < tonerSheets ? 'sheets' : 'toner') : null;
  return { photos: Math.min(photos, sheets * SUPPLY.photosPerSheet), sheets, blockedBy: null, limitedBy };
}

/** Uses the supplies for a print job; `roll` in [0,1) decides whether the printer jams afterwards. */
export function consumePrint(state: SupplyState, sheets: number, roll: number): SupplyState {
  return {
    sheets: Math.max(0, state.sheets - sheets),
    toner: Math.max(0, state.toner - sheets * SUPPLY.tonerPerSheet),
    jammed: roll < SUPPLY.jamChance,
    spareToners: state.spareToners,
    kitAtStation: state.kitAtStation,
    repairLeft: 0,
  };
}

/** The jam can only be fixed with the kit from the car (it is not at the station yet). */
export const needsKitFromCar = (state: SupplyState): boolean => state.jammed && !state.kitAtStation;

/** What to take from the trunk: sheets when not full, the (only) spare toner when low, the repair kit if jammed. */
export function loadFromCar(state: SupplyState): CarriedLoad {
  return {
    sheets: Math.max(0, Math.min(SUPPLY.sheetsPerPack, SUPPLY.maxSheets - state.sheets)),
    toner: state.toner < SUPPLY.tonerSwapBelow && state.spareToners > 0,
    repairKit: needsKitFromCar(state),
  };
}

export function isEmptyLoad(load: CarriedLoad): boolean {
  return load.sheets <= 0 && !load.toner && !load.repairKit;
}

/** Delivers the carried load at the workstation. */
export function deliverLoad(state: SupplyState, load: CarriedLoad): SupplyState {
  return {
    sheets: Math.min(SUPPLY.maxSheets, state.sheets + load.sheets),
    toner: load.toner ? 100 : state.toner,
    jammed: load.repairKit ? false : state.jammed,
    spareToners: load.toner ? Math.max(0, state.spareToners - 1) : state.spareToners,
    kitAtStation: state.kitAtStation || load.repairKit,
    repairLeft: 0,
  };
}

/**
 * With the kit at the station, standing by the station fixes a jam in stationRepairSec. Walking away
 * resets it. Returns the same state object when nothing changed.
 */
export function stepStationRepair(
  state: SupplyState,
  nearStation: boolean,
  dt: number
): { state: SupplyState; fixed: boolean; feedbackHe?: string } {
  if (!state.jammed || !state.kitAtStation) return { state, fixed: false };
  if (!nearStation) return state.repairLeft > 0 ? { state: { ...state, repairLeft: 0 }, fixed: false } : { state, fixed: false };
  const left = (state.repairLeft > 0 ? state.repairLeft : SUPPLY.stationRepairSec) - dt;
  if (left <= 0) return { state: { ...state, jammed: false, repairLeft: 0 }, fixed: true, feedbackHe: '🛠️✅ תיקנת את המדפסת — אפשר להמשיך להדפיס!' };
  const pct = Math.round((1 - left / SUPPLY.stationRepairSec) * 100);
  return { state: { ...state, repairLeft: left }, fixed: false, feedbackHe: `🛠️ מתקן את המדפסת עם הערכה… ${pct}%` };
}

/** Short Hebrew reason the printer can't print. */
export function printBlockMessageHe(block: PrintBlock, spareToners = 1, kitAtStation = false): string {
  if (block === 'jam')
    return kitAtStation ? '🛠️ המדפסת נתקעה — הערכה בעמדה: עמוד ליד העמדה כמה שניות לתיקון' : '⚠️ המדפסת נתקעה! צריך ערכת תיקון מהרכב בחניה 🚗';
  if (block === 'toner')
    return spareToners > 0 ? '🖨️ נגמר הטונר! יש מחסנית חדשה ברכב בחניה 🚗' : '🖨️ נגמר הטונר, והמחסנית הרזרבית כבר הוחלפה הערב — אין עוד הדפסות';
  return '📄 נגמרו דפי המגנט! יש חבילה ברכב בחניה 🚗';
}

export function describeLoadHe(load: CarriedLoad): string {
  const parts: string[] = [];
  if (load.sheets > 0) parts.push(`${load.sheets} דפי מגנט`);
  if (load.toner) parts.push('מחסנית טונר');
  if (load.repairKit) parts.push('ערכת תיקון');
  return parts.join(' + ');
}
