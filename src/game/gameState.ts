/**
 * One game-state board (GameState), split by topic. See "כיוון הארכיטקטורה" in docs/REFACTOR_MAP.md.
 *
 * Today most state still lives as `let` variables inside IsoArenaCanvas.tsx. Every "move, don't
 * change" extraction moves its area's variables here (into the matching topic) and its code into a
 * system in systems.ts. Topics that are still empty list what is expected to move into them.
 */

import { createEveningLog, type EveningLog } from './eveningLog.ts';
import type { BarGoer } from './hallBarVisits.ts';
import type { DrinkGuest, DrinkWaiter } from './drinkWaiters.ts';
import type { VipEventState } from './rules.ts';
import type { EventPhaseId } from './eventPhases.ts';
import { createMagnetBoardState, type MagnetBoardState } from './magnetBoardPlacement.ts';
import { createNapkinCleaner, type NapkinCleanerState } from './napkinCleaner.ts';
import { createTrayStands, type TrayStand } from './kitchenService.ts';
import { createCampingWagon, type CampingWagonState } from './campingWagon.ts';
import { createStaffBreaks, type StaffBreaksState } from './venueBreaks.ts';
import { createEventManager, type EventManagerState } from './eventManager.ts';
import { createMandatoryMissions, type MandatoryMissionsState } from './mandatoryMissions.ts';
import { createSupplyRun, type SupplyRunState } from './supplyRun.ts';

/** The evening: event phase, dance set clock, VIP moments. (score, waves: still in IsoArenaCanvas.tsx) */
export interface EveningState {
  /** The current phase of the evening (eventPhases.ts). */
  phase: EventPhaseId;
  /** Seconds left on the phase title card (PHASE_INTRO_SEC when a phase starts). */
  phaseIntroTimer: number;
  /** Seconds since the current phase started (drives the arrival schedule). */
  phaseTime: number;
  /** Seconds left in the current hall phase; it moves on at 0, after the last one the evening is settled (eveningFlow.ts). */
  phaseTimeLeft: number;
  /** The active VIP moment ("צילום האירוע הנכון"), or null between moments (vipEvents.ts). */
  vipEvent: VipEventState | null;
  /** Counts the VIP moments created; picks the next kind and the guest who says "missed it". */
  vipEventSeq: number;
  /** Seconds until the next VIP moment starts (dancing phase only). */
  nextVipCooldown: number;
  /** Mandatory & optional wedding photography missions (mandatoryMissions.ts). */
  missions: MandatoryMissionsState;
}

/** The photographer: position, camera card, dash, chair, carried load. (still in IsoArenaCanvas.tsx) */
export type PhotographerState = Record<string, never>;

/** The guests, what they do on their own, and the hall staff serving them. */
export interface GuestsState {
  /**
   * TEMPORARY BRIDGE: the guest list itself still lives in IsoArenaCanvas.tsx (`guests`, ~80 uses).
   * tick points this at it right before runSystems; it disappears when the guests topic moves here.
   */
  actors: Array<BarGoer & DrinkGuest>;
  /** Smoothed crowd vibe: follows partyJoy gradually so a joy jump doesn't reshuffle the crowd at once (crowdControl.ts). */
  crowdJoy: number;
  /** Seconds until the next crowd move (someone sits down / gets up). */
  crowdMoveCooldown: number;
  /** Seconds until the next bar visit is considered (hallBarVisits.ts). */
  barVisitTimer: number;
  /** Seconds until the next hall guest restroom break (venueBreaks.ts). */
  restroomBreakTimer: number;
  /** Seconds until the next hall guest steps outside to smoke / catch fresh air (venueBreaks.ts). */
  airBreakTimer: number;
  /** The drink waiters (drinkWaiters.ts); created per wave by createDrinkWaiters. */
  waiters: DrinkWaiter[];
  /** Venue cleaner who sweeps up DJ napkins from the dance floor (napkinCleaner.ts). */
  cleaner: NapkinCleanerState;
  /** Four folding tray stands ("חמורים") next to the banquet tables (kitchenService.ts). */
  trayStands: TrayStand[];
  /** Rare restroom breaks for the DJ (never during dancing/ceremony) and bartenders (venueBreaks.ts). */
  staffBreaks: StaffBreaksState;
  /** Venue event manager ("מנהל אירוע") who patrols the venue and cracks down on bad workstation placement. */
  manager: EventManagerState;
}

/** The magnet workstation and board: movable board + opening camping wagon & station placement. */
export interface StationState {
  board: MagnetBoardState;
  wagon: CampingWagonState;
}

/** Supplies: the car-trunk supply run (supplyRun.ts). Paper/toner/jam (`SupplyState`) still in IsoArenaCanvas.tsx. */
export type SuppliesState = SupplyRunState;

export interface GameState {
  evening: EveningState & { log: EveningLog };
  photographer: PhotographerState;
  guests: GuestsState;
  station: StationState;
  supplies: SuppliesState;
}

/** A fresh board with the values the game starts with. */
export function createGameState(): GameState {
  return {
    evening: { phase: 'arrival', phaseIntroTimer: 0, phaseTime: 0, phaseTimeLeft: 65, vipEvent: null, vipEventSeq: 0, nextVipCooldown: 2.5, missions: createMandatoryMissions(), log: createEveningLog() },
    photographer: {},
    guests: { actors: [], crowdJoy: 90, crowdMoveCooldown: 0, barVisitTimer: 4, restroomBreakTimer: 14, airBreakTimer: 18, waiters: [], cleaner: createNapkinCleaner(), trayStands: createTrayStands(), staffBreaks: createStaffBreaks(), manager: createEventManager() },
    station: { board: createMagnetBoardState(), wagon: createCampingWagon(false) },
    supplies: createSupplyRun(),
  };
}
