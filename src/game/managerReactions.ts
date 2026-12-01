/**
 * How the evening reacts to the event manager and to the waiters (moved out of IsoArenaCanvas.tsx,
 * REFACTOR_MAP "manager reactions"): applying the manager's step (penalties, unplug, pranks), the
 * photographer bumping into waiters, and reconnecting the power he pulled. The game passes a small host
 * for the things that live outside the state board (score, supplies, sound, particles, feedback text).
 */

import type { GameState } from './gameState.ts';
import { raiseManagerAnger, type ManagerStepResult } from './eventManager.ts';
import { applyManagerPrank, type PrankHost } from './managerPranks.ts';
import { logHit } from './eveningLog.ts';
import { dropWaiterTrayOnBump, trayBump, trayBumpMessage } from './drinkWaiters.ts';
import { dropWaiterSpill } from './napkinCleaner.ts';
import { reconnectStationPower } from './campingWagon.ts';

/** The photographer fields these reactions read and write. */
export interface ReactionPlayer {
  x: number;
  y: number;
  isSeatedAtStation: boolean;
  partyJoy: number;
  bumpFlashTimer: number;
  stationFeedbackText: string | null;
  stationFeedbackTimer: number;
}

export interface ReactionHost {
  player: ReactionPlayer;
  /** Add (or, with a negative delta, take away) score; never below 0. */
  addScore(delta: number): void;
  /** The printer jams (no-op if it is already jammed). */
  jamPrinter(): void;
  /** The thud sound of a bump or a penalty. */
  thud(): void;
  /** Something the HUD shows changed. */
  hudChanged(): void;
  /** The click sound of plugging the power back in. */
  plugInSound(): void;
  /** Screen shake + particles where the photographer hit a waiter. */
  bumpFx(x: number, y: number): void;
  prankHost(): PrankHost;
}

const say = (p: ReactionPlayer, text: string, sec: number) => {
  p.stationFeedbackText = text;
  p.stationFeedbackTimer = sec;
};

/** Apply what the event manager did this frame (stepEventManager's result). */
export function applyManagerStep(state: GameState, step: ManagerStepResult, host: ReactionHost): void {
  const p = host.player;
  if (step.scorePenalty > 0 || step.powerUnplugged) {
    logHit(state.evening.log, step.powerUnplugged ? 'unplug' : 'harass', step.scorePenalty);
    host.addScore(-step.scorePenalty);
    p.partyJoy = Math.max(0, p.partyJoy - step.joyPenalty);
    host.thud();
    if (step.damagedPrinter) host.jamPrinter();
  }
  if (step.feedbackHe) say(p, step.feedbackHe, 4.2);
}

/** Apply a prank he just played (anger ladder, managerPranks.ts). */
export function applyManagerStepPrank(state: GameState, step: ManagerStepResult, host: ReactionHost): void {
  if (!step.prank) return;
  logHit(state.evening.log, 'prank');
  say(host.player, applyManagerPrank(step.prank, host.prankHost()), 4.5);
  host.thud();
  host.hudChanged();
}

/** The photographer walks into waiters: knocks a carried tray down and angers the manager. */
export function stepWaiterBumps(state: GameState, host: ReactionHost): void {
  const p = host.player;
  for (const wActor of state.guests.waiters) {
    const bump = trayBump(wActor, p);
    if (!bump) continue;
    p.bumpFlashTimer = 0.35;
    host.bumpFx(wActor.x, wActor.y);
    host.thud();
    const dropped = dropWaiterTrayOnBump(wActor);
    if (dropped.dropped) {
      dropWaiterSpill(state.guests.cleaner, wActor.x, wActor.y, wActor.trayItem);
      host.addScore(-dropped.scorePenalty);
    }
    logHit(state.evening.log, 'waiter', dropped.scorePenalty);
    p.x += bump.nx * 18;
    p.y += bump.ny * 18;
    say(p, trayBumpMessage(wActor.trayItem, dropped.scorePenalty), 2.2);
    raiseManagerAnger(state.guests.manager, 'waiter');
  }
}

/** [E] near the outlet or the station after the manager pulled the plug. */
export function reconnectPower(state: GameState, host: ReactionHost): void {
  const rc = reconnectStationPower(state.station.wagon, host.player);
  if (rc.feedbackHe) say(host.player, rc.feedbackHe, 3.2);
  if (rc.ok) {
    host.plugInSound();
    host.hudChanged();
    raiseManagerAnger(state.guests.manager, 'reconnect');
  }
}
