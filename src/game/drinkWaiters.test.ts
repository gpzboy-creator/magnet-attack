import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createDrinkWaiters,
  drinkWaitersSystem,
  trayBump,
  trayBumpMessage,
  updateDrinkWaiter,
  type DrinkGuest,
  type DrinkWaiter,
} from './drinkWaiters.ts';
import { BAR_PICKUP_SPOTS } from './hallBar.ts';
import { createGameState } from './gameState.ts';

const guest = (id: number, over: Partial<DrinkGuest> = {}): DrinkGuest => ({
  id, x: 100, y: 100, guestActivity: 'dancing', speechBubbleText: null, wantsPhotoTimer: 0, ...over,
});
const waiter = (over: Partial<DrinkWaiter> = {}): DrinkWaiter => ({ ...createDrinkWaiters(1)[0], ...over });

test('createDrinkWaiters: six waiters loading at the bar, faster every wave', () => {
  const ws = createDrinkWaiters(2);
  assert.equal(ws.length, 6);
  assert.deepEqual(ws.map((w) => w.mode), ['loading', 'loading', 'loading', 'loading', 'loading', 'loading']);
  assert.deepEqual(ws.map((w) => w.speed), [68, 72, 76, 68, 72, 76]);
  assert.equal(ws[0].x, BAR_PICKUP_SPOTS[0].x);
});

test('loading: picks a guest without a drink that no other waiter is serving', () => {
  const other = waiter({ id: 2, targetGuestId: 1, mode: 'to_guest' });
  const w = waiter({ timer: 0.1 });
  const guests = [
    guest(1),
    guest(2, { drinkTimer: 5 }),
    guest(3, { seekingMagnet: true }),
    guest(4, { isEnteringFloor: true }),
    guest(5, { guestActivity: 'recruiting' }),
    guest(6, { guestActivity: 'seated' }),
  ];
  updateDrinkWaiter(w, [w, other], guests, 0.2);
  assert.equal(w.mode, 'to_guest');
  assert.equal(w.targetGuestId, 6);
  assert.equal(w.carrying, true);
});

test('loading: nobody to serve → wait 1.2 s and look again', () => {
  const w = waiter({ timer: 0.1 });
  updateDrinkWaiter(w, [w], [guest(1, { drinkTimer: 3 })], 0.2);
  assert.equal(w.mode, 'loading');
  assert.equal(w.timer, 1.2);
});

test('to_guest: reaching the guest serves a drink, then back to the bar after 0.6 s', () => {
  const g = guest(1);
  const w = waiter({ mode: 'to_guest', targetGuestId: 1, carrying: true, x: g.x + 10, y: g.y + 6 });
  updateDrinkWaiter(w, [w], [g], 0.016);
  assert.ok((g.drinkTimer ?? 0) >= 14 && (g.drinkTimer ?? 0) <= 24);
  assert.equal(w.mode, 'serving');
  assert.equal(w.carrying, false);
  updateDrinkWaiter(w, [w], [g], 0.7);
  assert.equal(w.mode, 'to_bar');
  assert.equal(w.targetGuestId, null);
});

test('to_guest: the guest went to the bar → the waiter turns back', () => {
  const w = waiter({ mode: 'to_guest', targetGuestId: 1, carrying: true });
  updateDrinkWaiter(w, [w], [guest(1, { guestActivity: 'bar' })], 0.016);
  assert.equal(w.mode, 'to_bar');
});

test('the system gathers all 6 waiters for briefing in couple_shoot, sends 3 to Sushi/Grill/Bao in arrival, then disperses to serve', async () => {
  const { FOOD_STATION_STAFF_SPOTS } = await import('./venueOutside.ts');
  const state = createGameState();
  state.evening.phase = 'couple_shoot';
  state.guests.waiters = createDrinkWaiters(1).map((w) => ({ ...w, bumpCooldown: 1 }));
  drinkWaitersSystem.update(state, 0.25);
  assert.equal(state.guests.waiters.length, 6);
  assert.deepEqual(state.guests.waiters.map((w) => w.bumpCooldown), [0.75, 0.75, 0.75, 0.75, 0.75, 0.75]);
  assert.ok(state.guests.waiters.every((w) => w.mode === 'briefing'));

  // During arrival (reception), 3 briefed waiters walk out to staff Sushi, Grill, and Bao
  state.evening.phase = 'arrival';
  for (let i = 0; i < 160; i++) drinkWaitersSystem.update(state, 0.25);
  assert.equal(FOOD_STATION_STAFF_SPOTS.length, 3);
  for (let s = 0; s < 3; s++) {
    const w = state.guests.waiters[s];
    assert.equal(w.mode, 'at_food_station');
    assert.ok(Math.hypot(w.x - FOOD_STATION_STAFF_SPOTS[s].x, w.y - FOOD_STATION_STAFF_SPOTS[s].y) < 12);
  }
  assert.ok(state.guests.waiters.slice(3).every((w) => w.mode === 'briefing'));

  // Once dancing begins, waiters leave briefing & food stations and head back to serve in the hall
  state.evening.phase = 'dancing';
  drinkWaitersSystem.update(state, 0.25);
  assert.ok(state.guests.waiters.every((w) => w.mode !== 'briefing' && w.mode !== 'at_food_station'));
});

test('trayBump: close photographer is pushed away once, then a 1.6 s cooldown', () => {
  const w = waiter({ x: 0, y: 0 });
  const player = { x: 10, y: 0, isSeatedAtStation: false };
  assert.deepEqual(trayBump(w, player), { nx: 1, ny: 0 });
  assert.equal(w.bumpCooldown, 1.6);
  assert.equal(trayBump(w, player), null);
  assert.equal(trayBump(waiter({ x: 0, y: 0 }), { x: 30, y: 0, isSeatedAtStation: false }), null);
  assert.equal(trayBump(waiter({ x: 0, y: 0 }), { ...player, isSeatedAtStation: true }), null);
  assert.match(trayBumpMessage('steak'), /המנות/);
});

test('staff restroom break: one waiter at a time goes to the restrooms when cooldown expires and returns to bar', () => {
  const w1 = waiter({ id: 1, mode: 'loading', restroomCooldown: 0 });
  const w2 = waiter({ id: 2, mode: 'loading', restroomCooldown: 0 });
  updateDrinkWaiter(w1, [w1, w2], [], 0.1);
  assert.equal(w1.mode, 'to_restroom');
  // Second waiter stays loading while w1 is on restroom break
  updateDrinkWaiter(w2, [w1, w2], [], 0.1);
  assert.equal(w2.mode, 'loading');

  // Step w1 until it finishes the restroom visit and heads back to the bar
  for (let i = 0; i < 400 && (w1.mode as string) !== 'to_bar'; i++) {
    updateDrinkWaiter(w1, [w1, w2], [], 0.1);
  }
  assert.equal(w1.mode, 'to_bar');
  assert.ok(w1.restroomCooldown >= 45);
});

test('dinner service: waiter goes to kitchen doors, carries 3-4 plates to a stand, and drops tray with penalty on bump', async () => {
  const { dropWaiterTrayOnBump } = await import('./drinkWaiters.ts');
  const { createTrayStands } = await import('./kitchenService.ts');
  const stands = createTrayStands();
  const w = waiter({ mode: 'loading', timer: 0.05 });

  updateDrinkWaiter(w, [w], [], 0.1, true, stands);
  assert.equal(w.mode, 'to_kitchen');

  // Walk to kitchen doors and pick up 3–4 full plates
  for (let i = 0; i < 400 && (w.mode as string) === 'to_kitchen'; i++) {
    updateDrinkWaiter(w, [w], [], 0.1, true, stands);
  }
  assert.equal(w.mode, 'to_stand');
  assert.equal(w.carrying, true);
  assert.ok((w.trayPlates?.length ?? 0) >= 3 && (w.trayPlates?.length ?? 0) <= 4);

  // Bumping a carrying waiter drops the tray and returns 150-point penalty
  const dropped = dropWaiterTrayOnBump(w);
  assert.deepEqual(dropped, { dropped: true, scorePenalty: 150 });
  assert.equal(w.carrying, false);
  assert.equal(w.trayPlates?.length, 0);
});
