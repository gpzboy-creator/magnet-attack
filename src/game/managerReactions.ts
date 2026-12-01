/**
 * How the evening reacts to the event manager and to the waiters (moved out of IsoArenaCanvas.tsx,
 * REFACTOR_MAP "manager reactions"): applying the manager's step (penalties, unplug, pranks), the
 * photographer bumping into waiters, reconnecting the power he pulled, and calming him with a magnet. The game passes a small host
 * for the things that live outside the state board (score, supplies, sound, particles, feedback text).
 */

import type { GameState } from './gameState.ts';
import { appeaseManager, canAppeaseManager, onPowerReconnected, raiseManagerAnger, type ManagerStepResult } from './eventManager.ts';
import { applyManagerPrank, type PrankHost } from './managerPranks.ts';
import { logHit } from './eveningLog.ts';
import { dropWaiterTrayOnBump, trayBump, trayBumpMessage } from './drinkWaiters.ts';
import { dropWaiterSpill } from './napkinCleaner.ts';
import { reconnectStationPower } from './campingWagon.ts';

/** The photographer fields these reactions read and write. */
export interface ReactionPlayer {
  x: number;
  y: number;
  vx: number;
  vy: number;
  isSeatedAtStation: boolean;
  /** Cut magnets in the photographer's hand (one can go to the manager). */
  cutMagnetsInHand: number;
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

/** Below this speed the photographer is standing still: a waiter who walks into him is not his fault. */
export const STILL_SPEED = 25;

/** The photographer walks into waiters: knocks a carried tray down, and a dropped tray angers the manager. */
export function stepWaiterBumps(state: GameState, host: ReactionHost): void {
  const p = host.player;
  if (Math.hypot(p.vx, p.vy) < STILL_SPEED) return; // balance 1.2: standing still never knocks a tray down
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
    if (dropped.dropped) raiseManagerAnger(state.guests.manager, 'waiter');
  }
}

/** [E] near the outlet or the station after the manager pulled the plug. */
export function reconnectPower(state: GameState, host: ReactionHost): void {
  const rc = reconnectStationPower(state.station.wagon, host.player);
  if (rc.feedbackHe) say(host.player, rc.feedbackHe, 3.2);
  if (rc.ok) {
    host.plugInSound();
    host.hudChanged();
    const anger = onPowerReconnected(state.guests.manager);
    if (anger.feedbackHe) say(host.player, anger.feedbackHe, 3.6);
  }
}

/**
 * [E] next to the angry manager with a cut magnet in hand, after photographing him: he gets his own
 * magnet and calms down (eventManager.ts appeaseManager). Returns true when it used the key press.
 */
export function tryAppeaseManager(state: GameState, host: ReactionHost, pressedE: boolean): boolean {
  const mgr = state.guests.manager;
  if (!pressedE || !canAppeaseManager(mgr, host.player, host.player.cutMagnetsInHand)) return false;
  host.player.cutMagnetsInHand -= 1;
  say(host.player, appeaseManager(mgr, state.station.wagon).feedbackHe, 4);
  host.plugInSound();
  host.hudChanged();
  return true;
}
