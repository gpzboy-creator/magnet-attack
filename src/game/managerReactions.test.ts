import test from 'node:test';
import assert from 'node:assert/strict';
import { createGameState } from './gameState.ts';
import { createDrinkWaiters } from './drinkWaiters.ts';
import { applyManagerStep, reconnectPower, stepWaiterBumps, type ReactionHost } from './managerReactions.ts';
import { POWER_OUTLETS } from './campingWagon.ts';

function makeHost() {
  const calls = { score: 0, jams: 0, thuds: 0, plugs: 0, fx: 0 };
  const player = { x: 0, y: 0, isSeatedAtStation: false, partyJoy: 80, bumpFlashTimer: 0, stationFeedbackText: null as string | null, stationFeedbackTimer: 0 };
  const host: ReactionHost = {
    player,
    addScore: (d) => { calls.score += d; },
    jamPrinter: () => { calls.jams++; },
    thud: () => { calls.thuds++; },
    plugInSound: () => { calls.plugs++; },
    hudChanged: () => {},
    bumpFx: () => { calls.fx++; },
    prankHost: () => { throw new Error('not used'); },
  };
  return { host, calls, player };
}

test('applyManagerStep: an unplug that damages the printer costs score, jams the printer and is logged', () => {
  const state = createGameState();
  const { host, calls, player } = makeHost();
  applyManagerStep(state, { scorePenalty: 40, joyPenalty: 0, powerUnplugged: true, damagedPrinter: true, feedbackHe: 'x' }, host);
  assert.equal(calls.score, -40);
  assert.equal(calls.jams, 1);
  assert.equal(state.evening.log.hits.unplug.count, 1);
  assert.equal(player.stationFeedbackText, 'x');
});

test('stepWaiterBumps: walking into a waiter pushes the photographer back and is logged', () => {
  const state = createGameState();
  state.guests.waiters = createDrinkWaiters(1);
  const w = state.guests.waiters[0];
  const { host, calls, player } = makeHost();
  player.x = w.x + 5;
  player.y = w.y;
  stepWaiterBumps(state, host);
  assert.equal(state.evening.log.hits.waiter.count, 1);
  assert.equal(calls.fx, 1);
  assert.ok(player.x > w.x + 5, 'pushed away from the waiter');
});

test('reconnectPower: plugging back in near the station restores power and boots the printer', () => {
  const state = createGameState();
  const wagon = state.station.wagon;
  const o = POWER_OUTLETS[0];
  Object.assign(wagon, { stationPlaced: true, stage: 'parked', outletId: o.id, stationPos: { ...o.stationPos }, powerDisconnected: true });
  const { host, calls, player } = makeHost();
  player.x = o.stationPos.x;
  player.y = o.stationPos.y;
  reconnectPower(state, host);
  assert.equal(wagon.powerDisconnected, false);
  assert.ok(wagon.printerBootLeft > 0);
  assert.equal(calls.plugs, 1);
});
